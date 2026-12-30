package mandarin.auth;

import javax.net.ssl.HttpsURLConnection;
import java.net.*;
import javax.net.ssl.SSLException;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

/** Native-only OAuth transport. Fixed OpenAI destinations; no redirects or automatic retries. */
final class PlanTokenHttp {
    static final String TOKEN = "https://auth.openai.com/api/accounts/oauth/token";
    static final String JWKS = "https://auth.openai.com/.well-known/jwks.json";
    // Fixed endpoint verified against OpenAI's published OIDC discovery metadata.
    static final String REVOKE="https://auth.openai.com/api/accounts/oauth/revoke";
    private static final String RESOURCE="https://api.openai.com/v1";
    private static final java.util.Set<String> TERMINAL_REFRESH=java.util.Set.of("invalid_grant","invalid_refresh_token","token_expired","refresh_token_expired","refresh_token_invalidated","refresh_token_reused","invalid_client");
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
    private static String encode(String v){try{return URLEncoder.encode(v,"UTF-8");}catch(java.io.UnsupportedEncodingException e){throw new AssertionError(e);}}
    String refresh(PlanTokenValidation.Session prior)throws IOException{
        if(prior==null||!prior.clientId.matches("oaiapp_[A-Za-z0-9_-]{1,200}"))throw new PlanAuthFailure("REFRESH_FIELDS");
        return request(TOKEN,"grant_type=refresh_token&client_id="+encode(prior.clientId)+"&refresh_token="+encode(prior.refreshToken)+"&resource="+encode(RESOURCE),"REFRESH");
    }
    void revoke(PlanTokenValidation.Session prior)throws IOException{
        if(prior==null)return;
        if(!prior.clientId.matches("oaiapp_[A-Za-z0-9_-]{1,200}"))throw new PlanAuthFailure("REVOKE_FIELDS");
        request(REVOKE,"token="+encode(prior.refreshToken)+"&token_type_hint=refresh_token&client_id="+encode(prior.clientId),"REVOKE");
    }
    static boolean terminalRefresh(String code){
        return code!=null&&(code.startsWith("REFRESH_HTTP_")&&TERMINAL_REFRESH.stream().anyMatch(x->code.endsWith("_"+x))||
            java.util.Set.of("REFRESH_FIELDS","REFRESH_SCOPE","REFRESH_LIFETIME","REFRESH_IDENTITY").contains(code));
    }
    private static String refreshError(HttpsURLConnection c,long deadline){
        // Never propagate provider data, only named OAuth error codes from a bounded response.
        try(InputStream in=c.getErrorStream()){
            if(in==null)return "";
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            byte[] b=new byte[512];
            for(int n;(n=in.read(b))!=-1;){if(System.nanoTime()>deadline||out.size()+n>4096)return "";out.write(b,0,n);}
            String value=PlanTokenValidation.object(out.toString("UTF-8")).path("error").asText("");
            return TERMINAL_REFRESH.contains(value)?"_"+value:"";
        }catch(Exception ignored){return "";}
    }

    // Classify only known exception types, never messages or URLs from the provider.
    private static PlanAuthFailure networkFailure(String phase,String step,IOException error) {
        if(error instanceof PlanAuthFailure)return (PlanAuthFailure)error;
        Throwable cause=error;
        for(int depth=0;cause!=null&&depth<10;depth++,cause=cause.getCause()){
            if(cause instanceof UnknownHostException)return new PlanAuthFailure(phase+"_DNS");
            if(cause instanceof SSLException)return new PlanAuthFailure(phase+"_TLS");
            if(cause instanceof SocketTimeoutException)return new PlanAuthFailure(phase+"_"+step+"_TIMEOUT");
            if(cause instanceof HttpRetryException){
                int code=((HttpRetryException)cause).responseCode();
                if(code>=100&&code<=599)return new PlanAuthFailure(phase+"_HTTP_"+code);
            }
            if(cause instanceof ConnectException||cause instanceof NoRouteToHostException)return new PlanAuthFailure(phase+"_UNREACHABLE");
            if(cause instanceof SocketException)return new PlanAuthFailure(phase+"_"+step+"_SOCKET");
            if(cause instanceof EOFException)return new PlanAuthFailure(phase+"_"+step+"_EOF");
            if(cause instanceof ProtocolException)return new PlanAuthFailure(phase+"_"+step+"_PROTOCOL");
        }
        return new PlanAuthFailure(phase+"_"+step+"_IO");
    }

    private String request(String address, String body, String phase) throws IOException {
        long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(45);
        HttpsURLConnection c;
        try { c=connector.open(new URL(address)); }
        catch(IOException e){throw networkFailure(phase,"OPEN",e);}
        String step="OPEN";
        try {
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            c.setUseCaches(false);
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("Accept-Encoding", "identity");
            c.setRequestProperty("Cache-Control", "no-store");
            c.setRequestProperty("User-Agent","Mandarin-Lab/1.0");
            c.setRequestProperty("Connection","close");
            if (body != null) {
                byte[] form = body.getBytes(StandardCharsets.UTF_8);
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type","application/x-www-form-urlencoded");
                c.setFixedLengthStreamingMode(form.length);
                step="SEND";
                try (OutputStream out = c.getOutputStream()) { out.write(form); }
            } else c.setRequestMethod("GET");
            step="RESPONSE";
            int status = c.getResponseCode();
            if (status != 200) throw new PlanAuthFailure(phase+"_HTTP_"+status+("REFRESH".equals(phase)?refreshError(c,deadline):""));
            // RFC 7009 revocation succeeds with HTTP 200 and an empty body.
            if("REVOKE".equals(phase))return "";
            String contentType=c.getContentType();
            if (contentType==null || !contentType.split(";",2)[0].trim().toLowerCase(Locale.ROOT).equals("application/json"))
                throw new PlanAuthFailure(phase+"_CONTENT_TYPE");
            String encoding=c.getContentEncoding();
            if(encoding!=null&&!encoding.equalsIgnoreCase("identity"))
                throw new PlanAuthFailure(phase+"_ENCODING");
            if (c.getContentLengthLong()>MAX_BYTES) throw new PlanAuthFailure(phase+"_SIZE");
            step="BODY";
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
            throw networkFailure(phase,step,e);
        } finally { c.disconnect(); }
    }
}
