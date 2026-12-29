package mandarin.auth;
import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.*;
public final class PlanCallbackListenerTest {
    static void check(boolean b){if(!b)throw new AssertionError("Callback check failed");}
    static String request(String redirect,String target,String host)throws Exception{
        URI uri=URI.create(redirect);
        try(Socket s=new Socket()){
            s.connect(new InetSocketAddress(uri.getHost(),uri.getPort()),2000);
            s.setSoTimeout(3000);
            s.getOutputStream().write(("GET "+target+" HTTP/1.1\r\nHost: "+host+"\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            return new String(s.getInputStream().readAllBytes(),StandardCharsets.UTF_8);
        }
    }
    public static void main(String[] args)throws Exception{
        ExecutorService worker=Executors.newSingleThreadExecutor();
        try{
            try(PlanCallbackListener l=new PlanCallbackListener(PlanAuthorizationTest.HOST,null)){
                Map<String,String> q=PlanAuthorizationTest.query(URI.create(l.authorizationUrl()).getRawQuery());
                String redirect=q.get("redirect_uri"),host=URI.create(redirect).getAuthority();
                String target="/auth/callback?state="+q.get("state")+"&code=test-code&client_id=oaiapp_test";
                check(URI.create(redirect).getHost().equals("127.0.0.1"));
                Future<PlanAuthorization.Exchange> f=worker.submit(l::awaitCallback);
                check(request(redirect,target,"evil.invalid").startsWith("HTTP/1.1 400"));
                check(request(redirect,"/other?state="+q.get("state"),host).startsWith("HTTP/1.1 400"));
                check(request(redirect,target.replace(q.get("state"),"wrong"),host).startsWith("HTTP/1.1 400"));
                check(!f.isDone());
                String reply=request(redirect,target,host);
                check(reply.startsWith("HTTP/1.1 200")&&reply.contains("Cache-Control: no-store"));
                check(!reply.contains("test-code")&&reply.contains("Finish sign-in"));
                check("oaiapp_test".equals(f.get(3,TimeUnit.SECONDS).clientId));
            }
            try(PlanCallbackListener l=new PlanCallbackListener(PlanAuthorizationTest.HOST,"oaiapp_test")){
                Future<PlanAuthorization.Exchange> f=worker.submit(l::awaitCallback);
                l.close();
                try{f.get(3,TimeUnit.SECONDS);throw new AssertionError("Cancellation accepted");}catch(ExecutionException expected){}
            }
            System.out.println("Local loopback listener tests passed; no provider calls.");
        }finally{worker.shutdownNow();}
    }
}
