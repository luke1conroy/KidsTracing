package mandarin.auth;

import javax.net.ssl.HttpsURLConnection;
import java.net.URL;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

/** Native-only OAuth transport. Fixed OpenAI destinations; no redirects or automatic retries. */
final class PlanTokenHttp {
    static final String TOKEN = "https://auth.openai.com/api/accounts/oauth/token";
    static final String JWKS = "https://auth.openai.com/.well-known/jwks.json";
    private static final int MAX_BYTES = 256 * 1024;
    interface Connector { HttpsURLConnection open(URL url) throws IOException; }
    private final Connector connector;

    PlanTokenHttp() { this(url -> (HttpsURLConnection) url.openConnection()); }
    PlanTokenHttp(Connector connector) { this.connector = connector; }

    String exchange(PlanAuthorization.Exchange exchange) throws IOException {
        try { return request(TOKEN, exchange.claimBody(), "TOKEN"); }
        catch(IllegalStateException e){throw new PlanAuthFailure("TOKEN_CODE_EXPIRED");}
    }
    String keys() throws IOException { return request(JWKS, null, "KEYS"); }

    private String request(String address, String body, String phase) throws IOException {
        long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(25);
        HttpsURLConnection c;
        try { c=connector.open(new URL(address)); }
        catch(IOException e){throw new PlanAuthFailure(phase+"_CONNECTION");}
        try {
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(8000);
            c.setReadTimeout(8000);
            c.setUseCaches(false);
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("Accept-Encoding", "identity");
            c.setRequestProperty("Cache-Control", "no-store");
            if (body != null) {
                byte[] form = body.getBytes(StandardCharsets.UTF_8);
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type","application/x-www-form-urlencoded");
                c.setFixedLengthStreamingMode(form.length);
                try (OutputStream out = c.getOutputStream()) { out.write(form); }
            } else c.setRequestMethod("GET");
            int status = c.getResponseCode();
            if (status != 200) throw new PlanAuthFailure(phase+"_HTTP_"+status);
            String contentType=c.getContentType();
            if (contentType==null || !contentType.split(";",2)[0].trim().toLowerCase(Locale.ROOT).equals("application/json"))
                throw new PlanAuthFailure(phase+"_CONTENT_TYPE");
            String encoding=c.getContentEncoding();
            if(encoding!=null&&!encoding.equalsIgnoreCase("identity"))
                throw new PlanAuthFailure(phase+"_ENCODING");
            if (c.getContentLengthLong()>MAX_BYTES) throw new PlanAuthFailure(phase+"_SIZE");
            try (InputStream in=c.getInputStream(); ByteArrayOutputStream out=new ByteArrayOutputStream()) {
                byte[] b=new byte[4096];
                for(int n;(n=in.read(b))!=-1;) {
                    if (System.nanoTime()>deadline || out.size()+n>MAX_BYTES)
                        throw new PlanAuthFailure(phase+"_SIZE_OR_TIMEOUT");
                    out.write(b,0,n);
                }
                if(System.nanoTime()>deadline)throw new PlanAuthFailure(phase+"_TIMEOUT");
                return new String(out.toByteArray(),StandardCharsets.UTF_8);
            }
        } catch(IOException e) {
            // Do not propagate provider error bodies or arbitrary exception messages containing credentials.
            if(e instanceof PlanAuthFailure)throw e;
            throw new PlanAuthFailure(phase+"_CONNECTION");
        } finally { c.disconnect(); }
    }
}
