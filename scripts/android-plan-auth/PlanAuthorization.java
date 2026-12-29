package mandarin.auth;

import java.net.*;
import java.security.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

/** One OAuth attempt. Keep this object in native memory, not the WebView. */
public final class PlanAuthorization {
    private static final String RESOURCE="https://api.openai.com/v1";
    private static final String SCOPES="openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";
    private static final SecureRandom RANDOM=new SecureRandom();
    private final String state=random(), nonce=random(), verifier=random();
    private final String host, client, redirect;
    private final long deadline=System.nanoTime()+600_000_000_000L;
    private boolean used;

    public PlanAuthorization(String host, String client, int port) {
        if(host==null||!host.matches("urn:uuid:[0-9a-fA-F-]{36}")||port<1||port>65535)
            throw new IllegalArgumentException("Invalid host or callback port");
        if(client!=null&&!validClient(client))throw new IllegalArgumentException("Invalid client");
        this.host=host;this.client=client;
        redirect="http://127.0.0.1:"+port+"/auth/callback";
    }
    private static boolean validClient(String s){return s!=null&&s.matches("oaiapp_[A-Za-z0-9_-]{1,200}");}
    private static String random(){
        byte[] b=new byte[32];RANDOM.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }
    private static String encode(String s){
        try{return URLEncoder.encode(s,"UTF-8");}
        catch(java.io.UnsupportedEncodingException e){throw new AssertionError(e);}
    }
    private static String decode(String s){
        try{return URLDecoder.decode(s,"UTF-8");}
        catch(java.io.UnsupportedEncodingException e){throw new AssertionError(e);}
    }
    private String challenge(){
        try{return Base64.getUrlEncoder().withoutPadding().encodeToString(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));}
        catch(NoSuchAlgorithmException e){throw new AssertionError(e);}
    }
    private static String form(Map<String,String> p){
        StringJoiner j=new StringJoiner("&");
        for(Map.Entry<String,String> e:p.entrySet())j.add(encode(e.getKey())+"="+encode(e.getValue()));
        return j.toString();
    }
    public String authorizationUrl(){
        Map<String,String> p=new LinkedHashMap<>();
        p.put("client_id",client==null?"dynamic_agent_client":client);
        if(client==null)p.put("agent_name_hint","Mandarin Lab");
        p.put("ext_agent_host_id",host);p.put("response_type","code");p.put("redirect_uri",redirect);
        p.put("scope",SCOPES);p.put("resource",RESOURCE);p.put("state",state);p.put("nonce",nonce);
        p.put("code_challenge_method","S256");p.put("code_challenge",challenge());
        return "https://auth.openai.com/api/accounts/authorize?"+form(p);
    }
    public static final class Exchange {
        public final String clientId, nonce;
        private String body;
        private final long deadline;
        private Exchange(String clientId,String nonce,String body,long deadline){this.clientId=clientId;this.nonce=nonce;this.body=body;this.deadline=deadline;}
        synchronized boolean expired(){return body==null||System.nanoTime()>deadline;}
        synchronized String claimBody(){
            String result=body;body=null;
            if(result==null||System.nanoTime()>deadline)throw new IllegalStateException("Exchange expired or already used");
            return result;
        }
    }
    /** Listener must independently validate the HTTP host and bind only to IPv4 loopback. */
    public synchronized Exchange accept(String callback){
        if(used||System.nanoTime()>deadline)throw new IllegalStateException("Attempt expired or already used");
        if(callback==null||callback.length()>8192)throw new IllegalArgumentException("Invalid callback");
        URI uri=URI.create(callback);
        if(!"http".equals(uri.getScheme())||!"127.0.0.1".equals(uri.getHost())||
            uri.getRawUserInfo()!=null||uri.getRawFragment()!=null||uri.getRawQuery()==null||
            !(redirect.substring(0,redirect.indexOf("/auth/callback"))+"/auth/callback").equals(
            uri.getScheme()+"://"+uri.getRawAuthority()+uri.getRawPath()))
            throw new IllegalArgumentException("Unexpected callback URI");
        Map<String,String> q=new HashMap<>();
        for(String pair:uri.getRawQuery().split("&",-1)){
            int i=pair.indexOf('=');
            if(i<=0||q.put(decode(pair.substring(0,i)),decode(pair.substring(i+1)))!=null)
                throw new IllegalArgumentException("Malformed or duplicate callback parameter");
        }
        String returned=q.get("state");
        if(returned==null||!MessageDigest.isEqual(state.getBytes(StandardCharsets.UTF_8),returned.getBytes(StandardCharsets.UTF_8)))
            throw new IllegalArgumentException("Invalid callback state");
        used=true;
        if(q.containsKey("error"))throw new IllegalStateException("Authorization denied");
        String issued=q.get("client_id");if(issued==null)issued=client;
        String code=q.get("code");
        if(!validClient(issued)||(client!=null&&!client.equals(issued))||code==null||code.isEmpty()||code.length()>4096)
            throw new IllegalArgumentException("Invalid registration result");
        Map<String,String> body=new LinkedHashMap<>();
        body.put("grant_type","authorization_code");body.put("client_id",issued);body.put("code",code);
        body.put("code_verifier",verifier);body.put("redirect_uri",redirect);body.put("resource",RESOURCE);
        return new Exchange(issued,nonce,form(body),System.nanoTime()+120_000_000_000L);
    }
}
