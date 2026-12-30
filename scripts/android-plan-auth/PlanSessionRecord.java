package mandarin.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;

/** Versioned native-only payload, valid only after authenticating the Android vault envelope.
 * Registration-only records retain no bearer, refresh or identity-token material.
 */
final class PlanSessionRecord {
    private static final ObjectMapper JSON=new ObjectMapper();
    final String hostId,clientId,subject;
    final PlanTokenValidation.Session session;
    PlanSessionRecord(String host,String client,String sub,PlanTokenValidation.Session session){
        if(!validHost(host)||client==null||!client.matches("oaiapp_[A-Za-z0-9_-]{1,200}")||
           (sub!=null&&(sub.trim().isEmpty()||sub.length()>512))||
           (session!=null&&(!client.equals(session.clientId)||!session.subject.equals(sub))))
            throw new IllegalArgumentException("Invalid registration record");
        this.hostId=host;this.clientId=client;this.subject=sub;this.session=session;
    }
    private static boolean validHost(String host){return host!=null&&host.matches("urn:uuid:[0-9a-f-]{36}");}
    byte[] encode(){
        ObjectNode n=JSON.createObjectNode().put("version",1).put("issuer",PlanTokenValidation.ISSUER).put("host_id",hostId).put("client_id",clientId);
        if(subject!=null)n.put("subject",subject);
        if(session!=null){
            ObjectNode s=n.putObject("session");
            s.put("access_token",session.accessToken).put("refresh_token",session.refreshToken).put("id_token",session.idToken)
             .put("nonce",session.nonce).put("expires_at",session.expiresAt).put("earliest_refresh_at",session.earliestRefreshAt);
            if(session.email!=null)s.put("email",session.email);
            s.put("scope",String.join(" ",new TreeSet<>(session.scopes)));
        }
        return n.toString().getBytes(StandardCharsets.UTF_8);
    }
    static PlanSessionRecord decodeAuthenticated(byte[] bytes,String host)throws IOException{
        try{
            if(bytes==null||bytes.length==0||bytes.length>262144)throw new IllegalArgumentException();
            JsonNode n=PlanTokenValidation.object(new String(bytes,StandardCharsets.UTF_8));
            if(!n.path("version").isIntegralNumber()||n.path("version").intValue()!=1||
               !PlanTokenValidation.ISSUER.equals(PlanTokenValidation.string(n,"issuer",256))||
               !host.equals(PlanTokenValidation.string(n,"host_id",64)))throw new IllegalArgumentException();
            String client=PlanTokenValidation.string(n,"client_id",256),sub=n.has("subject")?PlanTokenValidation.string(n,"subject",512):null;
            PlanTokenValidation.Session session=null;
            JsonNode s=n.get("session");
            if(s!=null){
                if(!s.isObject()||sub==null)throw new IllegalArgumentException();
                String access=PlanTokenValidation.token(s,"access_token"),refresh=PlanTokenValidation.token(s,"refresh_token"),
                    id=PlanTokenValidation.token(s,"id_token"),nonce=PlanTokenValidation.string(s,"nonce",256);
                Set<String> scopes=new HashSet<>(Arrays.asList(PlanTokenValidation.string(s,"scope",4096).trim().split(" +")));
                if(!scopes.containsAll(PlanTokenValidation.REQUIRED))throw new IllegalArgumentException();
                long exp=integer(s,"expires_at"),earliest=integer(s,"earliest_refresh_at");
                // Expired access tokens may be renewed. Reject future expiry beyond the
                // documented lifetime (allow five minutes for normal device clock drift).
                if(exp<=0||earliest<=0||exp>Instant.now().getEpochSecond()+3900)throw new IllegalArgumentException();
                session=new PlanTokenValidation.Session(sub,s.has("email")?PlanTokenValidation.string(s,"email",512):null,
                    client,access,refresh,id,nonce,scopes,exp,earliest);
            }
            return new PlanSessionRecord(host,client,sub,session);
        }catch(Exception e){throw new PlanAuthFailure("SESSION_STORAGE_INVALID");}
    }
    private static long integer(JsonNode n,String key){
        JsonNode v=n.get(key);
        if(v==null||!v.isIntegralNumber()||!v.canConvertToLong())throw new IllegalArgumentException();
        return v.longValue();
    }
}
