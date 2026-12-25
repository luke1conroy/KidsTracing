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
        return request(TOKEN, exchange.claimBody());
    }
    String keys() throws IOException { return request(JWKS, null); }

    private String request(String address, String body) throws IOException {
        long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(25);
        HttpsURLConnection c = connector.open(new URL(address));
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
            if (status != 200) throw new IOException("ChatGPT authorization HTTP "+status);
            String contentType=c.getContentType();
            if (contentType==null || !contentType.split(";",2)[0].trim().toLowerCase(Locale.ROOT).equals("application/json"))
                throw new IOException("Unexpected authorization response type");
            String encoding=c.getContentEncoding();
            if(encoding!=null&&!encoding.equalsIgnoreCase("identity"))
                throw new IOException("Unexpected authorization response encoding");
            if (c.getContentLengthLong()>MAX_BYTES) throw new IOException("Authorization response too large");
            try (InputStream in=c.getInputStream(); ByteArrayOutputStream out=new ByteArrayOutputStream()) {
                byte[] b=new byte[4096];
                for(int n;(n=in.read(b))!=-1;) {
                    if (System.nanoTime()>deadline || out.size()+n>MAX_BYTES)
                        throw new IOException("Authorization response exceeded limits");
                    out.write(b,0,n);
                }
                if(System.nanoTime()>deadline)throw new IOException("Authorization response expired");
                return new String(out.toByteArray(),StandardCharsets.UTF_8);
            }
        } catch(IOException e) {
            // Do not propagate provider error bodies or arbitrary exception messages containing credentials.
            if(e.getMessage()!=null && e.getMessage().matches("ChatGPT authorization HTTP [0-9]{3}"))
                throw new IOException(e.getMessage());
            throw new IOException("ChatGPT authorization connection failed");
        } finally { c.disconnect(); }
    }
}
