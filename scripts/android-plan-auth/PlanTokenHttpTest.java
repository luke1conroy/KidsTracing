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
        Fake(URL url){super(url);}
        public void connect(){}
        public void disconnect(){disconnected=true;}
        public boolean usingProxy(){return false;}
        public String getCipherSuite(){return "test";}
        public Certificate[] getLocalCertificates(){return null;}
        public Certificate[] getServerCertificates(){return null;}
        public int getResponseCode(){return status;}
        public String getContentType(){return type;}
        public String getContentEncoding(){return null;}
        public long getContentLengthLong(){return -1;}
        public OutputStream getOutputStream(){return sent;}
        public InputStream getInputStream(){return new ByteArrayInputStream(response);}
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
        PlanAuthorizationTest.reject(()->{try{http.exchange(e);}catch(IOException ex){throw new AssertionError(ex);}});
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
            catch(IOException expected){check(captured[0].disconnected&&!expected.getMessage().contains("fake-code"));}
        }
        System.out.println("Token transport tests passed; simulated HTTPS only.");
    }
}
