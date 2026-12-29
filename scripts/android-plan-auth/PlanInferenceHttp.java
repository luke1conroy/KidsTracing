package mandarin.auth;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.HttpsURLConnection;

/** Native transport; credentials stay native and requests are explicit. */
final class PlanInferenceHttp {
    static final String SOL="gpt-6.2-sol";
    static final String MODELS="https://api.openai.com/v1/models";
    static final String RESPONSES="https://api.openai.com/v1/responses";
    private static final ObjectMapper JSON=new ObjectMapper()
      .enable(JsonParser.Feature.STRICT_DUPLICATE_DETECTION)
      .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    private final PlanTokenHttp.Connector connector;
    PlanInferenceHttp(PlanTokenHttp.Connector connector){this.connector=connector;}
    static final class Catalogue {
        final Map<String,String> visible;
        final Set<String> instant;
        Catalogue(Map<String,String> visible,Set<String> instant){
            this.visible=Collections.unmodifiableMap(new LinkedHashMap<>(visible));
            this.instant=Collections.unmodifiableSet(new LinkedHashSet<>(instant));
        }
    }
    static Catalogue catalogue(String raw)throws IOException{
        JsonNode models=JSON.readTree(raw).path("models");
        if(!models.isArray()||models.size()>1000)throw new IOException("Invalid catalogue");
        Map<String,String> visible=new LinkedHashMap<>();
        Set<String> result=new LinkedHashSet<>();
        for(JsonNode model:models){
            String slug=model.path("slug").asText(""),name=model.path("display_name").asText("");
            if(!"list".equals(model.path("visibility").asText())||!slug.matches("[A-Za-z0-9._-]{1,100}")||name.isBlank()||name.length()>150)continue;
            if(visible.putIfAbsent(slug,name)!=null)throw new IOException("Ambiguous catalogue entry");
            // chat-latest is documented as the current ChatGPT Instant alias. Never guess from a generic family name.
            String label=name+" "+slug.replaceAll("[-_.]"," ");
            boolean instant="chat-latest".equals(slug)||label.matches("(?i).*\\bInstant\\b.*");
            boolean reasoning=label.matches("(?i).*\\b(Pro|Thinking|High|Medium|Astra|Reasoning)\\b.*");
            if(instant&&!reasoning&&!SOL.equals(slug))result.add(slug);
        }
        return new Catalogue(visible,result);
    }
    static Set<String> instantModels(String raw)throws IOException{return catalogue(raw).instant;}
    Set<String> models(PlanTokenValidation.Session session,boolean consent)throws IOException{
        return accountCatalogue(session,consent).instant;
    }
    Catalogue accountCatalogue(PlanTokenValidation.Session session,boolean consent)throws IOException{
        return catalogue(request(MODELS,credential(session,consent),null));
    }
    String respond(PlanTokenValidation.Session session,boolean consent,String raw,Set<String> available)throws IOException{
        String token=credential(session,consent);
        String body;
        try{body=JSON.writeValueAsString(requestBody(raw,available));}catch(IOException e){throw new PlanAuthFailure("TUTOR_INVALID_REQUEST");}
        return completedText(request(RESPONSES,token,body));
    }
    static ObjectNode requestBody(String raw,Set<String> available)throws IOException{
        if(raw==null||raw.length()>64000)throw new IOException("Invalid tutor request");
        JsonNode input=JSON.readTree(raw);
        if(input==null||!input.isObject()||!input.path("model").isTextual()||!available.contains(input.path("model").asText())||
           !input.path("input").isArray()||input.path("input").size()<1||input.path("input").size()>25||
           !input.path("instructions").isTextual()||input.path("instructions").asText().length()>5000)
            throw new IOException("Invalid tutor request");
        ObjectNode body=JSON.createObjectNode();
        body.put("model",input.path("model").asText());body.put("store",false);body.put("stream",true);
        // ChatGPT plan-sharing preview explicitly rejects max_output_tokens. Keep short tutor instructions instead.
        // https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations
        if(SOL.equals(input.path("model").asText()))body.putObject("reasoning").put("effort","low");
        body.put("instructions",input.path("instructions").asText());
        var messages=body.putArray("input");
        for(JsonNode m:input.path("input")){
            String role=m.path("role").asText("");
            if(!("user".equals(role)||"assistant".equals(role))||!m.path("content").isTextual()||m.path("content").asText().length()>12000)
                throw new IOException("Invalid message");
            messages.addObject().put("role",role).put("content",m.path("content").asText());
        }
        return body;
    }
    private static String credential(PlanTokenValidation.Session s,boolean consent)throws IOException{
        if(!consent||s==null||s.expiresAt<=java.time.Instant.now().getEpochSecond()||
           !s.scopes.contains("chatgpt.tokens.use.direct")||!s.scopes.contains("resource.invoke"))
            throw new PlanAuthFailure("TUTOR_CONSENT_OR_SESSION");
        return s.accessToken;
    }
    // Only documented machine-readable codes and parameter names are exposed; never provider text.
    private static final Set<String> ERROR_CODES=Set.of("subscription_sharing_user_not_eligible","subscription_sharing_usage_limit_exceeded","subscription_sharing_usage_unavailable","subscription_sharing_unsupported_capability","subscription_sharing_route_not_supported","subscription_sharing_invalid_user","chatpass_v2_scope_not_authorized","chatpass_v2_invalid_authorization_context","subscription_sharing_user_unavailable","unsupported_parameter","invalid_request_error","invalid_value","model_not_found","rate_limit_exceeded","server_error");
    private static final Set<String> ERROR_PARAMS=Set.of("model","reasoning","reasoning.effort","max_output_tokens","input","instructions","stream","store","service_tier");
    static String errorCode(String phase,JsonNode error){
        String code=error.path("code").asText(""),param=error.path("param").asText("");
        return phase+(ERROR_CODES.contains(code)?"_"+code:"")+(ERROR_PARAMS.contains(param)?"_param_"+param.replace('.','_'):"");
    }
    static String httpDiagnostic(int status,String raw,String requestId){
        String prefix="TUTOR_HTTP_"+status,diagnostic=prefix;
        try{
            JsonNode n=JSON.readTree(raw);
            if(n!=null&&n.path("error").isObject())diagnostic=errorCode(prefix+"_ERROR",n.path("error"));
            else if(n!=null&&n.has("detail"))diagnostic=prefix+"_DETAIL";
        }catch(Exception ignored){}
        if(requestId!=null&&requestId.matches("req_[a-fA-F0-9]{16,64}"))diagnostic+="_"+requestId;
        return diagnostic;
    }
    static String safeCode(Exception e){
        if(e instanceof PlanAuthFailure)return ((PlanAuthFailure)e).code;
        if(e instanceof java.net.SocketTimeoutException)return "TUTOR_TIMEOUT";
        if(e instanceof java.net.UnknownHostException)return "TUTOR_DNS";
        if(e instanceof javax.net.ssl.SSLException)return "TUTOR_TLS";
        if(e instanceof com.fasterxml.jackson.core.JsonProcessingException)return "TUTOR_INVALID_STREAM";
        return "TUTOR_CONNECTION";
    }
    static String completedText(String raw)throws IOException{
        StringBuilder text=new StringBuilder();boolean done=false;
        for(String event:raw.replace("\r\n","\n").split("\n\n")){
            StringBuilder data=new StringBuilder();
            for(String line:event.split("\n"))if(line.startsWith("data:")){
                if(data.length()>0)data.append('\n');
                data.append(line.substring(5).stripLeading());
            }
            if(data.length()==0)continue;
            if("[DONE]".equals(data.toString())){if(!done)throw new PlanAuthFailure("TUTOR_STREAM_INTERRUPTED");continue;}
            if(done)throw new PlanAuthFailure("TUTOR_INVALID_STREAM");
            JsonNode n=JSON.readTree(data.toString());String type=n.path("type").asText();
            if("response.failed".equals(type)||"response.incomplete".equals(type)||"error".equals(type)){
                if("response.incomplete".equals(type)){
                    String reason=n.path("response").path("incomplete_details").path("reason").asText("");
                    throw new PlanAuthFailure("TUTOR_STREAM_INCOMPLETE"+("max_output_tokens".equals(reason)?"_max_output_tokens":""));
                }
                JsonNode error=n.path("response").path("error");
                if(!error.isObject())error=n;
                throw new PlanAuthFailure(errorCode("TUTOR_STREAM_FAILED",error));
            }
            if("response.output_text.delta".equals(type)){
                if(!n.path("delta").isTextual())throw new PlanAuthFailure("TUTOR_INVALID_STREAM");
                text.append(n.path("delta").asText());if(text.length()>12000)throw new PlanAuthFailure("TUTOR_OUTPUT_LIMIT");
            }
            if("response.completed".equals(type))done=true;
        }
        if(!done)throw new PlanAuthFailure("TUTOR_STREAM_INTERRUPTED");
        if(text.length()==0)throw new PlanAuthFailure("TUTOR_EMPTY_REPLY");
        return text.toString();
    }
    private String request(String address,String token,String body)throws IOException{
        HttpsURLConnection c=connector.open(new URL(address));
        long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(120);
        try{
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setConnectTimeout(8000);c.setReadTimeout(body==null?15000:60000);
            c.setRequestProperty("Authorization","Bearer "+token);
            c.setRequestProperty("Accept",body==null?"application/json":"text/event-stream");
            c.setRequestProperty("Accept-Encoding","identity");
            c.setRequestProperty("Cache-Control","no-store");
            if(body==null)c.setRequestMethod("GET");
            else{
                byte[] bytes=body.getBytes(StandardCharsets.UTF_8);
                c.setRequestMethod("POST");c.setDoOutput(true);c.setFixedLengthStreamingMode(bytes.length);
                c.setRequestProperty("Content-Type","application/json");
                try(OutputStream out=c.getOutputStream()){out.write(bytes);}
            }
            int status=c.getResponseCode();
            if(status!=200){
                String errorBody="";
                try(InputStream error=c.getErrorStream()){
                    if(error!=null){ByteArrayOutputStream bytes=new ByteArrayOutputStream();byte[] buf=new byte[2048];int n;
                        while(bytes.size()<16384&&System.nanoTime()<deadline&&(n=error.read(buf,0,Math.min(buf.length,16384-bytes.size())))!=-1)bytes.write(buf,0,n);
                        errorBody=bytes.toString("UTF-8");
                    }
                }catch(IOException ignored){}
                throw new PlanAuthFailure(httpDiagnostic(status,errorBody,c.getHeaderField("x-request-id")));
            }
            String type=c.getContentType(),expected=body==null?"application/json":"text/event-stream";
            if(type==null||!expected.equalsIgnoreCase(type.split(";",2)[0].trim()))throw new PlanAuthFailure("TUTOR_CONTENT_TYPE");
            String encoding=c.getContentEncoding();
            if(encoding!=null&&!encoding.equalsIgnoreCase("identity"))throw new PlanAuthFailure("TUTOR_CONTENT_ENCODING");
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[4096];int n;
                while((n=in.read(buf))!=-1){
                    if(System.nanoTime()>deadline||out.size()+n>1048576)throw new PlanAuthFailure("TUTOR_RESPONSE_LIMIT");
                    out.write(buf,0,n);
                }
                if(System.nanoTime()>deadline)throw new PlanAuthFailure("TUTOR_TIMEOUT");
                return out.toString("UTF-8");
            }
        }catch(IOException e){throw new PlanAuthFailure(safeCode(e));}
        finally{c.disconnect();}
    }
}
