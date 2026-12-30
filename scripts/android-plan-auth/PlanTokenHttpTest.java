package mandarin.auth;

import javax.net.ssl.HttpsURLConnection;
import java.net.*;
import java.io.*;
import java.security.cert.Certificate;
import java.nio.charset.StandardCharsets;
import java.util.Map;

public final class PlanTokenHttpTest {
    private static void check(boolean b){if(!b)throw new AssertionError("Token HTTP test failed");}
    private static PlanAuthorization.Exchange attempt() throws Exception {
        PlanAuthorization a=new PlanAuthorization(PlanAuthorizationTest.HOST,null,12345);
        Map<String,String> q=PlanAuthorizationTest.query(URI.create(a.authorizationUrl()).getRawQuery());
        return a.accept(q.get("redirect_uri")+"?state="+q.get("state")+"&code=fake-code&client_id=oaiapp_test");
    }
    private static class Fake extends HttpsURLConnection {
        final ByteArrayOutputStream sent=new ByteArrayOutputStream();
        int status=200;
        String type="application/json; charset=utf-8";
        byte[] response="{\"example\":true}".getBytes(StandardCharsets.UTF_8);
        boolean disconnected;
        IOException sendFailure,responseFailure;
        Fake(URL url){super(url);}
        public void connect(){}
        public void disconnect(){disconnected=true;}
        public boolean usingProxy(){return false;}
        public String getCipherSuite(){return "test";}
        public Certificate[] getLocalCertificates(){return null;}
        public Certificate[] getServerCertificates(){return null;}
        public int getResponseCode()throws IOException{if(responseFailure!=null)throw responseFailure;return status;}
        public String getContentType(){return type;}
        public String getContentEncoding(){return null;}
        public long getContentLengthLong(){return -1;}
        public OutputStream getOutputStream()throws IOException{if(sendFailure!=null)throw sendFailure;return sent;}
        public InputStream getInputStream(){return new ByteArrayInputStream(response);}
        public InputStream getErrorStream(){return new ByteArrayInputStream(response);}
    }
    public static void main(String[] args)throws Exception{
        Fake[] captured=new Fake[1];
        PlanTokenHttp http=new PlanTokenHttp(url->captured[0]=new Fake(url));
        PlanAuthorization.Exchange e=attempt();
        check(http.exchange(e).contains("example"));
        Fake f=captured[0];
        check(f.getURL().toString().equals(PlanTokenHttp.TOKEN)&&f.getRequestMethod().equals("POST"));
        check(!f.getInstanceFollowRedirects()&&!f.getUseCaches()&&f.disconnected);
        check(f.sent.toString("UTF-8").contains("code=fake-code"));
        try{http.exchange(e);throw new AssertionError("Replayed token code");}
        catch(PlanAuthFailure expected){check(expected.code.equals("TOKEN_CODE_EXPIRED"));}
        check(http.keys().contains("example"));
        check(captured[0].getURL().toString().equals(PlanTokenHttp.JWKS)&&captured[0].getRequestMethod().equals("GET"));
        for(int mode=0;mode<4;mode++){
            final int m=mode;
            PlanTokenHttp bad=new PlanTokenHttp(url->{
                Fake x=new Fake(url);
                if(m==0)x.status=302;
                if(m==1)x.status=400;
                if(m==2)x.type="text/html";
                if(m==3)x.response=new byte[262145];
                return captured[0]=x;
            });
            try{bad.exchange(attempt());throw new AssertionError("Invalid response accepted");}
            catch(PlanAuthFailure expected){check(captured[0].disconnected&&!expected.getMessage().contains("fake-code"));check(expected.code.equals(new String[]{"TOKEN_HTTP_302","TOKEN_HTTP_400","TOKEN_CONTENT_TYPE","TOKEN_SIZE_OR_TIMEOUT"}[m]));}
        }
        PlanTokenHttp failedKeys=new PlanTokenHttp(url->{Fake x=new Fake(url);x.status=503;return x;});
        try{failedKeys.keys();throw new AssertionError("Invalid key HTTP response");}
        catch(PlanAuthFailure expected){check(expected.code.equals("KEYS_HTTP_503"));}
        IOException[] failures={new UnknownHostException("private-code"),new javax.net.ssl.SSLHandshakeException("private-code"),new SocketTimeoutException("private-code"),new SocketException("private-code"),new HttpRetryException("private-code",401)};
        String[] codes={"TOKEN_DNS","TOKEN_TLS","TOKEN_SEND_TIMEOUT","TOKEN_SEND_SOCKET","TOKEN_HTTP_401"};
        for(int i=0;i<failures.length;i++){
            int index=i;
            PlanTokenHttp broken=new PlanTokenHttp(url->{Fake x=new Fake(url);x.sendFailure=failures[index];return captured[0]=x;});
            try{broken.exchange(attempt());throw new AssertionError("Network error accepted");}
            catch(PlanAuthFailure expected){check(expected.code.equals(codes[i])&&!expected.getMessage().contains("private-code")&&captured[0].disconnected);}
        }
        PlanTokenHttp interrupted=new PlanTokenHttp(url->{Fake x=new Fake(url);x.responseFailure=new EOFException("private-code");return x;});
        try{interrupted.exchange(attempt());throw new AssertionError("Missing response accepted");}
        catch(PlanAuthFailure expected){check(expected.code.equals("TOKEN_RESPONSE_EOF"));}
        PlanTokenValidation.Session saved=new PlanTokenValidation.Session("test-subject",null,"oaiapp_test","fake-access","fake-refresh","fake-id","fake-nonce",java.util.Set.of("openid","offline_access","resource.invoke","chatgpt.tokens.use.direct"),123,123);
        check(http.refresh(saved).contains("example"));
        check(captured[0].getURL().toString().equals(PlanTokenHttp.TOKEN)&&captured[0].disconnected);
        String refreshForm=captured[0].sent.toString("UTF-8");
        check(refreshForm.contains("grant_type=refresh_token")&&refreshForm.contains("client_id=oaiapp_test")&&refreshForm.contains("refresh_token=fake-refresh")&&!refreshForm.contains("scope=")&&refreshForm.contains("resource=https%3A%2F%2Fapi.openai.com%2Fv1"));
        http.revoke(saved);
        check(captured[0].getURL().toString().equals(PlanTokenHttp.REVOKE)&&captured[0].disconnected&&captured[0].sent.toString("UTF-8").equals("token=fake-refresh&token_type_hint=refresh_token&client_id=oaiapp_test"));
        PlanTokenHttp expired=new PlanTokenHttp(url->{Fake x=new Fake(url);x.status=400;x.response="{\"error\":\"invalid_grant\",\"error_description\":\"fake-refresh\"}".getBytes(StandardCharsets.UTF_8);return x;});
        try{expired.refresh(saved);throw new AssertionError("Expired refresh accepted");}
        catch(PlanAuthFailure failure){check(failure.code.equals("REFRESH_HTTP_400_invalid_grant")&&PlanTokenHttp.terminalRefresh(failure.code)&&!failure.getMessage().contains("fake-refresh"));}
        check(!PlanTokenHttp.terminalRefresh("REFRESH_HTTP_503"));
        System.out.println("Token transport tests passed; simulated HTTPS only.");
    }
}
