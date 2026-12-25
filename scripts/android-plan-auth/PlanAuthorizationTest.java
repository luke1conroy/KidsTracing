package mandarin.auth;
import java.net.*;
import java.util.*;
import java.security.*;
import java.nio.charset.StandardCharsets;
public final class PlanAuthorizationTest {
    static final String HOST="urn:uuid:12345678-1234-1234-1234-123456789abc";
    static void check(boolean b){if(!b)throw new AssertionError("OAuth test failed");}
    static Map<String,String> query(String q)throws Exception{
        Map<String,String> m=new HashMap<>();
        for(String p:q.split("&")){String[] a=p.split("=",2);m.put(a[0],URLDecoder.decode(a[1],"UTF-8"));}
        return m;
    }
    static void reject(Runnable r){try{r.run();throw new AssertionError("Invalid callback accepted");}catch(IllegalArgumentException|IllegalStateException expected){}}
    public static void main(String[] args)throws Exception{
        PlanAuthorization a=new PlanAuthorization(HOST,null,12345);
        Map<String,String> q=query(URI.create(a.authorizationUrl()).getRawQuery());
        String r=q.get("redirect_uri"),s=q.get("state"),good="?state="+s+"&code=fake&client_id=oaiapp_test";
        check(q.get("client_id").equals("dynamic_agent_client"));
        check(q.get("scope").contains("chatgpt.tokens.use.direct"));
        reject(()->a.accept(r+"?state=wrong&code=fake&client_id=oaiapp_test"));
        reject(()->a.accept(r+good+"&state="+s));
        reject(()->a.accept(r.replace("127.0.0.1","localhost")+good));
        reject(()->a.accept(r.replace("12345","12346")+good));
        PlanAuthorization.Exchange e=a.accept(r+good);
        Map<String,String> body=query(e.claimBody());
        reject(e::claimBody);
        check(e.clientId.equals("oaiapp_test")&&e.nonce.equals(q.get("nonce")));
        check(body.get("redirect_uri").equals(r)&&body.get("client_id").equals(e.clientId));
        String digest=Base64.getUrlEncoder().withoutPadding().encodeToString(MessageDigest.getInstance("SHA-256").digest(body.get("code_verifier").getBytes(StandardCharsets.US_ASCII)));
        check(digest.equals(q.get("code_challenge")));
        reject(()->a.accept(r+good));
        PlanAuthorization b=new PlanAuthorization(HOST,"oaiapp_existing",12345);
        Map<String,String> qb=query(URI.create(b.authorizationUrl()).getRawQuery());
        reject(()->b.accept(r+"?state="+qb.get("state")+"&code=fake&client_id=oaiapp_other"));
        PlanAuthorization c=new PlanAuthorization(HOST,"oaiapp_existing",12345);
        Map<String,String> qc=query(URI.create(c.authorizationUrl()).getRawQuery());
        reject(()->c.accept(r+"?state="+qc.get("state")+"&error=access_denied"));
        reject(()->c.accept(r+"?state="+qc.get("state")+"&code=fake"));
        PlanAuthorization d=new PlanAuthorization(HOST,"oaiapp_existing",12345);
        Map<String,String> qd=query(URI.create(d.authorizationUrl()).getRawQuery());
        check(d.accept(r+"?state="+qd.get("state")+"&code=fake").clientId.equals("oaiapp_existing"));
        System.out.println("OAuth parameter and callback tests passed; no network calls.");
    }
}
