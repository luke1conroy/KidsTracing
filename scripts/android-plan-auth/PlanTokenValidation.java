package mandarin.auth;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.*;
import java.io.IOException;
import java.math.BigInteger;
import java.security.KeyFactory;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Instant;
import java.util.*;

/** Strict OIDC verification and authenticated-token renewal; never expose tokens to JS. */
final class PlanTokenValidation {
    static final String ISSUER="https://auth.openai.com";
    private static final ObjectMapper JSON=new ObjectMapper()
        .enable(JsonParser.Feature.STRICT_DUPLICATE_DETECTION)
        .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    static final Set<String> REQUIRED=new HashSet<>(Arrays.asList("openid","offline_access","resource.invoke","chatgpt.tokens.use.direct"));

    static final class Session {
        final String subject, email, clientId, accessToken, refreshToken, idToken, nonce;
        final Set<String> scopes;
        final long expiresAt, earliestRefreshAt;
        Session(String subject,String email,String clientId,String access,String refresh,String identity,String nonce,Set<String> scopes,long expiresAt,long earliestRefreshAt){
            this.subject=subject;this.email=email;this.clientId=clientId;
            this.accessToken=access;this.refreshToken=refresh;this.idToken=identity;this.nonce=nonce;
            this.scopes=Collections.unmodifiableSet(new HashSet<>(scopes));this.expiresAt=expiresAt;this.earliestRefreshAt=earliestRefreshAt;
        }
    }
    static String string(JsonNode n,String key,int max){
        JsonNode v=n.get(key);
        if(v==null||!v.isTextual()||v.textValue().trim().isEmpty()||v.textValue().length()>max)
            throw new IllegalArgumentException("Invalid field");
        return v.textValue();
    }
    static String token(JsonNode n,String key){
        String value=string(n,key,65536);
        if(!value.matches("[!-~]+"))throw new IllegalArgumentException("Invalid token");
        return value;
    }
    static JsonNode object(String raw)throws IOException{
        JsonNode n=JSON.readTree(raw);
        if(n==null||!n.isObject())throw new IllegalArgumentException("Expected object");
        return n;
    }
    private static BigInteger unsigned(JsonNode node,String name){
        String b=string(node,name,2048);
        if(!b.matches("[A-Za-z0-9_-]+"))throw new IllegalArgumentException("Invalid key");
        return new BigInteger(1,Base64.getUrlDecoder().decode(b));
    }
    private static RSAPublicKey key(JsonNode jwks,String kid)throws Exception{
        JsonNode keys=jwks.get("keys");
        if(keys==null||!keys.isArray()||keys.size()>100)throw new IllegalArgumentException("Invalid keys");
        JsonNode match=null;
        for(JsonNode k:keys)if(k.isObject()&&k.path("kid").isTextual()&&kid.equals(k.path("kid").textValue())){
            if(match!=null)throw new IllegalArgumentException("Ambiguous key");
            match=k;
        }
        if(match==null||!"RSA".equals(match.path("kty").asText())||
           (match.has("alg")&&!"RS256".equals(match.path("alg").asText()))||
           (match.has("use")&&!"sig".equals(match.path("use").asText())))
            throw new IllegalArgumentException("Unexpected signing key");
        if(match.has("key_ops")){
            JsonNode ops=match.get("key_ops");boolean verify=false;
            if(ops.isArray())for(JsonNode op:ops)if(op.isTextual()&&"verify".equals(op.textValue()))verify=true;
            if(!verify)throw new IllegalArgumentException("Unexpected key operation");
        }
        BigInteger n=unsigned(match,"n"),e=unsigned(match,"e");
        if(n.bitLength()<2048||n.bitLength()>8192||e.bitLength()>32||e.compareTo(BigInteger.valueOf(3))<0||!e.testBit(0))
            throw new IllegalArgumentException("Unsupported RSA key");
        return (RSAPublicKey)KeyFactory.getInstance("RSA").generatePublic(new RSAPublicKeySpec(n,e));
    }
    static Session validate(String response,String jwks,String clientId,String nonce,String expectedSubject)throws IOException{
        String stage="TOKEN_FIELDS";
        try{
            JsonNode r=object(response);
            if(!"Bearer".equalsIgnoreCase(string(r,"token_type",32)))throw new IllegalArgumentException("Unexpected token type");
            String access=token(r,"access_token"),refresh=token(r,"refresh_token"),identity=token(r,"id_token");
            stage="TOKEN_SCOPE";
            Set<String> scopes=new HashSet<>(Arrays.asList(string(r,"scope",4096).trim().split(" +")));
            if(!scopes.containsAll(REQUIRED))throw new IllegalArgumentException("Plan permission missing");
            stage="TOKEN_LIFETIME";
            JsonNode lifetime=r.get("expires_in");
            if(lifetime==null||!lifetime.isIntegralNumber()||!lifetime.canConvertToLong()||
               lifetime.longValue()<=0||lifetime.longValue()>3600)throw new IllegalArgumentException("Invalid lifetime");
            stage="TOKEN_TRANSACTION";
            if(clientId==null||!clientId.matches("oaiapp_[A-Za-z0-9_-]{1,200}")||nonce==null||nonce.isEmpty())
                throw new IllegalArgumentException("Invalid transaction");
            // Only use the untrusted header to select a key from the fixed OpenAI JWKS.
            stage="IDENTITY_HEADER";
            String[] parts=identity.split("\\.",-1);
            if(parts.length!=3)throw new IllegalArgumentException("Invalid identity token");
            for(String part:parts)if(!part.matches("[A-Za-z0-9_-]+"))throw new IllegalArgumentException("Invalid identity token");
            JsonNode header=object(new String(Base64.getUrlDecoder().decode(parts[0]),java.nio.charset.StandardCharsets.UTF_8));
            if(!"RS256".equals(string(header,"alg",20))||header.has("crit")||header.has("jku")||header.has("jwk")||header.has("x5u"))
                throw new IllegalArgumentException("Unexpected signing algorithm or header");
            stage="IDENTITY_KEY";
            RSAPublicKey publicKey=key(object(jwks),string(header,"kid",256));
            stage="IDENTITY_SIGNATURE_OR_CLAIMS";
            DecodedJWT verified=JWT.require(Algorithm.RSA256(publicKey,null))
                .withIssuer(ISSUER).withAudience(clientId).withClaim("nonce",nonce).build().verify(identity);
            // Strict JSON types and duplicate-field checks, after the library verifies the signature.
            stage="IDENTITY_CLAIMS";
            JsonNode claims=object(new String(Base64.getUrlDecoder().decode(parts[1]),java.nio.charset.StandardCharsets.UTF_8));
            if(!ISSUER.equals(string(claims,"iss",256))||!nonce.equals(string(claims,"nonce",256)))
                throw new IllegalArgumentException("Invalid identity claims");
            List<String> aud=verified.getAudience();
            if(aud==null||!aud.contains(clientId)||(aud.size()>1&&!clientId.equals(string(claims,"azp",256)))||
               (claims.has("azp")&&!clientId.equals(string(claims,"azp",256))))
                throw new IllegalArgumentException("Invalid audience");
            JsonNode exp=claims.get("exp");
            long now=Instant.now().getEpochSecond();
            if(exp==null||!exp.isIntegralNumber()||!exp.canConvertToLong()||exp.longValue()<=now)
                throw new IllegalArgumentException("Expired identity");
            String sub=string(claims,"sub",512);
            stage="IDENTITY_ACCOUNT";
            if(expectedSubject!=null&&!expectedSubject.equals(sub))throw new IllegalArgumentException("Different account");
            // Email is optional profile metadata; only verified subject identifies the account.
            JsonNode address=claims.get("email");
            String email=address!=null&&address.isTextual()&&!address.textValue().trim().isEmpty()&&address.textValue().length()<=512?address.textValue():null;
            return new Session(sub,email,clientId,access,refresh,identity,nonce,scopes,now+lifetime.longValue(),earliest(r,now,now+lifetime.longValue()));
        }catch(Exception e){
            // Library exceptions may include untrusted token/claim content.
            throw new PlanAuthFailure(stage);
        }
    }

    private static long earliest(JsonNode response,long now,long expires){
        // Optional provider gate. Honour a numeric UTC epoch (seconds or milliseconds).
        JsonNode value=response.get("earliest_refresh_at");
        if(value==null||value.isNull())return now;
        long at;
        if(value.isIntegralNumber()&&value.canConvertToLong()){
            at=value.longValue();
            if(at>100000000000L)at/=1000L;
        }else if(value.isTextual()){
            try{at=Instant.parse(value.textValue()).getEpochSecond();}
            catch(Exception ignored){return expires;}
        }else return expires;
        return at>now?at:now;
    }
    static boolean renewalDue(Session s,long now){
        return s!=null&&s.expiresAt<=now+180&&s.earliestRefreshAt<=now;
    }
    /** Verify a refreshed ID token (if supplied), otherwise a signed resource token.
     * OIDC permits the refreshed ID token to omit the initial nonce. If included, it must match.
     * The old verified subject and issued client are never replaced during refresh. */
    private static JsonNode verifyRenewalJwt(String raw,String jwks,String audience,String subject)throws Exception{
        String[] parts=raw.split("\\.",-1);
        if(parts.length!=3)throw new IllegalArgumentException("Invalid refreshed token");
        for(String part:parts)if(!part.matches("[A-Za-z0-9_-]+"))throw new IllegalArgumentException("Invalid refreshed token");
        JsonNode header=object(new String(Base64.getUrlDecoder().decode(parts[0]),java.nio.charset.StandardCharsets.UTF_8));
        if(!"RS256".equals(string(header,"alg",20))||header.has("crit")||header.has("jku")||header.has("jwk")||header.has("x5u"))
            throw new IllegalArgumentException("Unexpected signing header");
        RSAPublicKey publicKey=key(object(jwks),string(header,"kid",256));
        JWT.require(Algorithm.RSA256(publicKey,null)).withIssuer(ISSUER).withAudience(audience).withSubject(subject).build().verify(raw);
        JsonNode claims=object(new String(Base64.getUrlDecoder().decode(parts[1]),java.nio.charset.StandardCharsets.UTF_8));
        JsonNode exp=claims.get("exp");
        if(exp==null||!exp.isIntegralNumber()||!exp.canConvertToLong()||exp.longValue()<=Instant.now().getEpochSecond())
            throw new IllegalArgumentException("Expired identity");
        return claims;
    }
    static Session refresh(String response,String jwks,Session prior)throws IOException{
        String stage="REFRESH_FIELDS";
        try{
            if(prior==null)throw new IllegalArgumentException("Missing session");
            JsonNode r=object(response);
            if(!"Bearer".equalsIgnoreCase(string(r,"token_type",32)))throw new IllegalArgumentException("Unexpected token type");
            String access=token(r,"access_token"),refresh=token(r,"refresh_token");
            if(refresh.equals(prior.refreshToken))throw new IllegalArgumentException("Rotating token not replaced");
            stage="REFRESH_SCOPE";
            Set<String> scopes=r.has("scope")?new HashSet<>(Arrays.asList(string(r,"scope",4096).trim().split(" +"))):prior.scopes;
            if(!scopes.containsAll(REQUIRED)||!prior.scopes.containsAll(scopes))throw new IllegalArgumentException("Plan permission missing or expanded");
            stage="REFRESH_LIFETIME";
            JsonNode lifetime=r.get("expires_in");
            if(lifetime==null||!lifetime.isIntegralNumber()||!lifetime.canConvertToLong()||lifetime.longValue()<=0||lifetime.longValue()>3600)
                throw new IllegalArgumentException("Invalid lifetime");
            long now=Instant.now().getEpochSecond(),expires=now+lifetime.longValue();
            stage="REFRESH_IDENTITY";
            String identity=prior.idToken;
            if(r.hasNonNull("id_token")){
                identity=token(r,"id_token");
                JsonNode claims=verifyRenewalJwt(identity,jwks,prior.clientId,prior.subject);
                if(claims.has("nonce")&&!prior.nonce.equals(string(claims,"nonce",256)))throw new IllegalArgumentException("Invalid renewal nonce");
                List<String> aud=JWT.decode(identity).getAudience();
                if(aud==null||aud.size()>1&&!prior.clientId.equals(string(claims,"azp",256))||
                   claims.has("azp")&&!prior.clientId.equals(string(claims,"azp",256)))throw new IllegalArgumentException("Invalid renewal audience");
            }else{
                JsonNode claims=verifyRenewalJwt(access,jwks,"https://api.openai.com/v1",prior.subject);
                if(!prior.clientId.equals(string(claims,"client_id",256)))throw new IllegalArgumentException("Invalid resource client");
                Set<String> signedScopes=new HashSet<>(Arrays.asList(string(claims,"scope",4096).trim().split(" +")));
                if(!signedScopes.equals(scopes))throw new IllegalArgumentException("Invalid resource scopes");
                expires=Math.min(expires,claims.get("exp").longValue());
            }
            return new Session(prior.subject,prior.email,prior.clientId,access,refresh,identity,prior.nonce,scopes,expires,earliest(r,now,expires));
        }catch(Exception e){throw new PlanAuthFailure(stage);}
    }
}
