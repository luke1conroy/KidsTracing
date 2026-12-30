package mandarin.auth;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTCreator;
import com.auth0.jwt.algorithms.Algorithm;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.math.BigInteger;
import java.security.*;
import java.security.interfaces.*;
import java.time.Instant;
import java.util.*;

public final class PlanTokenValidationTest {
    private static final String CLIENT="oaiapp_test",NONCE="example_nonce",SUB="user-test",ISSUER="https://auth.openai.com";
    private static final ObjectMapper JSON=new ObjectMapper();
    private static final String SCOPES="openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";
    private static void check(boolean b){if(!b)throw new AssertionError("Token validation check failed");}
    private static String unsigned(BigInteger n){
        byte[] b=n.toByteArray();
        if(b[0]==0)b=Arrays.copyOfRange(b,1,b.length);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }
    private static String keys(RSAPublicKey key){
        ObjectNode o=JSON.createObjectNode();
        o.putArray("keys").addObject().put("kty","RSA").put("kid","test-key").put("use","sig").put("alg","RS256")
            .put("n",unsigned(key.getModulus())).put("e",unsigned(key.getPublicExponent()));
        return o.toString();
    }
    private static JWTCreator.Builder claims(){
        return JWT.create().withKeyId("test-key").withIssuer(ISSUER).withAudience(CLIENT).withSubject(SUB)
            .withClaim("nonce",NONCE).withClaim("email","test@example.invalid").withExpiresAt(Date.from(Instant.now().plusSeconds(120)));
    }
    private static ObjectNode response(String jwt){
        return JSON.createObjectNode().put("token_type","Bearer").put("access_token","fake-access")
            .put("refresh_token","fake-refresh").put("id_token",jwt).put("scope",SCOPES).put("expires_in",3600);
    }
    private static void reject(ObjectNode r,String keys,String expectedSubject)throws Exception{
        try{PlanTokenValidation.validate(r.toString(),keys,CLIENT,NONCE,expectedSubject);throw new AssertionError("Invalid token accepted");}
        catch(IOException expected){check(!expected.getMessage().contains("fake-access")&&!expected.getMessage().contains("fake-refresh"));}
    }
    public static void main(String[] args)throws Exception{
        KeyPairGenerator generator=KeyPairGenerator.getInstance("RSA");generator.initialize(2048);
        KeyPair pair=generator.generateKeyPair(), other=generator.generateKeyPair();
        RSAPublicKey pub=(RSAPublicKey)pair.getPublic();
        Algorithm signing=Algorithm.RSA256(pub,(RSAPrivateKey)pair.getPrivate());
        Algorithm wrong=Algorithm.RSA256((RSAPublicKey)other.getPublic(),(RSAPrivateKey)other.getPrivate());
        String jwks=keys(pub), token=claims().sign(signing);
        PlanTokenValidation.Session session=PlanTokenValidation.validate(response(token).toString(),jwks,CLIENT,NONCE,SUB);
        check(session.subject.equals(SUB)&&session.clientId.equals(CLIENT)&&session.email.equals("test@example.invalid"));
        check(session.scopes.contains("chatgpt.tokens.use.direct")&&session.expiresAt>Instant.now().getEpochSecond());
        try{PlanTokenValidation.validate(response(token).put("scope","openid profile email offline_access resource.invoke").toString(),jwks,CLIENT,NONCE,null);throw new AssertionError("Missing permission accepted");}
        catch(PlanAuthFailure expected){check(expected.code.equals("TOKEN_SCOPE"));}
        PlanTokenValidation.Session withoutEmail=PlanTokenValidation.validate(response(JWT.create().withKeyId("test-key").withIssuer(ISSUER).withAudience(CLIENT).withSubject(SUB).withClaim("nonce",NONCE).withExpiresAt(Date.from(Instant.now().plusSeconds(120))).sign(signing)).toString(),jwks,CLIENT,NONCE,SUB);
        check(withoutEmail.email==null&&withoutEmail.subject.equals(SUB));
        reject(response(token).put("scope",SCOPES.replace("chatgpt.tokens.use.direct","chatgpt.tokens.use.direct.extra")),jwks,null);
        reject(response(token).put("token_type","Basic"),jwks,null);
        reject(response(token).put("expires_in",999999),jwks,null);
        reject(response(token).put("refresh_token",""),jwks,null);
        reject(response(token),jwks,"different-user");
        reject(response(claims().withClaim("nonce","incorrect").sign(signing)),jwks,null);
        reject(response(claims().withIssuer("https://example.invalid").sign(signing)),jwks,null);
        reject(response(claims().withAudience("oaiapp_someone_else").sign(signing)),jwks,null);
        reject(response(claims().withAudience(CLIENT,"other").sign(signing)),jwks,null);
        reject(response(claims().withExpiresAt(Date.from(Instant.now().minusSeconds(10))).sign(signing)),jwks,null);
        reject(response(claims().withKeyId("unknown").sign(signing)),jwks,null);
        reject(response(claims().sign(wrong)),jwks,null);
        reject(response(claims().sign(Algorithm.HMAC256("not-a-trusted-key"))),jwks,null);
        reject(response(token),"{\"keys\":[]}",null);
        try{
            PlanTokenValidation.validate(response(token).toString().replace("\"scope\":", "\"scope\":\"invalid\",\"scope\":"),jwks,CLIENT,NONCE,null);
            throw new AssertionError("Duplicate JSON field accepted");
        }catch(IOException expected){}
        // Renewable credential continuity: fake provider responses only.
        String renewedId=JWT.create().withKeyId("test-key").withIssuer(ISSUER).withAudience(CLIENT)
            .withSubject(SUB).withExpiresAt(Date.from(Instant.now().plusSeconds(120))).sign(signing);
        ObjectNode rotated=response(renewedId).put("access_token","fake-new-access").put("refresh_token","fake-new-refresh");
        PlanTokenValidation.Session renewed=PlanTokenValidation.refresh(rotated.toString(),jwks,session);
        check(renewed.accessToken.equals("fake-new-access")&&renewed.refreshToken.equals("fake-new-refresh")&&renewed.subject.equals(SUB));
        check(renewed.clientId.equals(CLIENT)&&renewed.nonce.equals(NONCE)&&renewed.idToken.equals(renewedId));
        check(!PlanTokenValidation.renewalDue(renewed,Instant.now().getEpochSecond()));
        check(PlanTokenValidation.renewalDue(renewed,renewed.expiresAt));
        for(ObjectNode bad:List.of(
            rotated.deepCopy().put("refresh_token","fake-refresh"),
            rotated.deepCopy().put("scope","openid offline_access resource.invoke"),
            rotated.deepCopy().put("scope",SCOPES+" extra"),
            rotated.deepCopy().put("id_token",claims().withSubject("other-subject").sign(signing)),
            rotated.deepCopy().put("id_token",claims().withAudience("oaiapp_other").sign(signing)),
            rotated.deepCopy().put("id_token",claims().withClaim("nonce","different").sign(signing)),
            rotated.deepCopy().put("id_token",claims().sign(wrong)),
            rotated.deepCopy().put("expires_in",0))){
            try{PlanTokenValidation.refresh(bad.toString(),jwks,session);throw new AssertionError("Invalid renewal accepted");}
            catch(PlanAuthFailure e){check(!e.getMessage().contains("fake-new-refresh"));}
        }
        // RFC OAuth refresh may omit the ID token and scope. In that case the
        // new resource token itself must carry the signed subject/client/grant.
        String resource=JWT.create().withKeyId("test-key").withIssuer(ISSUER).withAudience("https://api.openai.com/v1")
            .withSubject(SUB).withClaim("client_id",CLIENT).withClaim("scope",SCOPES)
            .withExpiresAt(Date.from(Instant.now().plusSeconds(3600))).sign(signing);
        ObjectNode noId=rotated.deepCopy().put("access_token",resource);
        noId.remove("id_token");noId.remove("scope");
        PlanTokenValidation.Session resourceRenewed=PlanTokenValidation.refresh(noId.toString(),jwks,session);
        check(resourceRenewed.idToken.equals(session.idToken)&&resourceRenewed.scopes.equals(session.scopes));
        try{PlanTokenValidation.refresh(noId.deepCopy().put("access_token","opaque-unbound").toString(),jwks,session);throw new AssertionError("Unbound renewal accepted");}
        catch(PlanAuthFailure expected){check(expected.code.equals("REFRESH_IDENTITY"));}
        // This payload codec is only called on authenticated Keystore plaintext.
        String host=PlanAuthorizationTest.HOST;
        byte[] record=new PlanSessionRecord(host,CLIENT,SUB,renewed).encode();
        PlanSessionRecord loaded=PlanSessionRecord.decodeAuthenticated(record,host);
        check(loaded.session.refreshToken.equals(renewed.refreshToken)&&loaded.session.expiresAt==renewed.expiresAt);
        check(loaded.session.scopes.equals(renewed.scopes)&&loaded.session.subject.equals(SUB));
        try{PlanSessionRecord.decodeAuthenticated(record,"urn:uuid:00000000-0000-0000-0000-000000000000");throw new AssertionError("Wrong host accepted");}
        catch(PlanAuthFailure expected){check(expected.code.equals("SESSION_STORAGE_INVALID"));}
        byte[] registration=new PlanSessionRecord(host,CLIENT,SUB,null).encode();
        check(PlanSessionRecord.decodeAuthenticated(registration,host).session==null&&!new String(registration,java.nio.charset.StandardCharsets.UTF_8).contains("refresh_token"));
        java.util.Arrays.fill(record,(byte)0);java.util.Arrays.fill(registration,(byte)0);
        // A verified, synthetic account token must still be restricted to discovered models.
        PlanInferenceHttp guarded=new PlanInferenceHttp(url->{throw new AssertionError("Network must not be used by rejected requests");});
        String request="{\"model\":\"not-in-catalogue\",\"instructions\":\"lesson\",\"input\":[{\"role\":\"user\",\"content\":\"你好\"}]}";
        try{guarded.respond(session,true,request,Set.of("instant"));throw new AssertionError("Non-Instant model accepted");}catch(IOException expected){}
        try{guarded.respond(session,false,request.replace("not-in-catalogue","instant"),Set.of("instant"));throw new AssertionError("Missing consent accepted");}catch(IOException expected){}
        System.out.println("Signed identity and plan permission checks passed using locally generated keys.");
    }
}
