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
    static final String MODELS="https://api.openai.com/v1/models";
    static final String RESPONSES="https://api.openai.com/v1/responses";
    private static final ObjectMapper JSON=new ObjectMapper()
      .enable(JsonParser.Feature.STRICT_DUPLICATE_DETECTION)
      .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    private final PlanTokenHttp.Connector connector;
    PlanInferenceHttp(PlanTokenHttp.Connector connector){this.connector=connector;}
    static Set<String> instantModels(String raw)throws IOException{
        JsonNode models=JSON.readTree(raw).path("models");
        if(!models.isArray()||models.size()>1000)throw new IOException("Invalid catalogue");
        Set<String> result=new LinkedHashSet<>();
        for(JsonNode model:models){
            String slug=model.path("slug").asText(""),name=model.path("display_name").asText("");
            if("list".equals(model.path("visibility").asText())&&slug.matches("[A-Za-z0-9._-]{1,100}")&&
               name.matches("(?i).*\\bInstant\\b.*")&&!name.matches("(?i).*\\b(Pro|Thinking|High|Medium)\\b.*"))
                result.add(slug);
        }
        return result;
    }
    Set<String> models(PlanTokenValidation.Session session,boolean consent)throws IOException{
        return instantModels(request(MODELS,credential(session,consent),null));
    }
    String respond(PlanTokenValidation.Session session,boolean consent,String raw,Set<String> available)throws IOException{
        String token=credential(session,consent);
        if(raw==null||raw.length()>64000)throw new IOException("Invalid tutor request");
        JsonNode input=JSON.readTree(raw);
        if(input==null||!input.isObject()||!input.path("model").isTextual()||!available.contains(input.path("model").asText())||
           !input.path("input").isArray()||input.path("input").size()<1||input.path("input").size()>25||
           !input.path("instructions").isTextual()||input.path("instructions").asText().length()>5000)
            throw new IOException("Invalid tutor request");
        ObjectNode body=JSON.createObjectNode();
        body.put("model",input.path("model").asText());body.put("store",false);body.put("stream",true);
        body.put("instructions",input.path("instructions").asText());
        var messages=body.putArray("input");
        for(JsonNode m:input.path("input")){
            String role=m.path("role").asText("");
            if(!("user".equals(role)||"assistant".equals(role))||!m.path("content").isTextual()||m.path("content").asText().length()>12000)
                throw new IOException("Invalid message");
            messages.addObject().put("role",role).put("content",m.path("content").asText());
        }
        return completedText(request(RESPONSES,token,JSON.writeValueAsString(body)));
    }
    private static String credential(PlanTokenValidation.Session s,boolean consent)throws IOException{
        if(!consent||s==null||s.expiresAt<=java.time.Instant.now().getEpochSecond()||
           !s.scopes.contains("chatgpt.tokens.use.direct")||!s.scopes.contains("resource.invoke"))
            throw new IOException("Verified ChatGPT plan consent required");
        return s.accessToken;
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
            if(done)throw new IOException("Unexpected event after completion");
            JsonNode n=JSON.readTree(data.toString());String type=n.path("type").asText();
            if("response.failed".equals(type)||"response.incomplete".equals(type)||"error".equals(type)){
                String reason=n.path("response").path("error").path("code").asText(n.path("code").asText());
                if(reason.startsWith("subscription_sharing_usage_"))throw new IOException("ChatGPT plan usage unavailable; no fallback");
                throw new IOException("Tutor response failed");
            }
            if("response.output_text.delta".equals(type)){
                if(!n.path("delta").isTextual())throw new IOException("Invalid text delta");
                text.append(n.path("delta").asText());if(text.length()>12000)throw new IOException("Tutor output too large");
            }
            if("response.completed".equals(type))done=true;
        }
        if(!done||text.length()==0)throw new IOException("Incomplete tutor response");
        return text.toString();
    }
    private String request(String address,String token,String body)throws IOException{
        HttpsURLConnection c=connector.open(new URL(address));
        long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(90);
        try{
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setConnectTimeout(8000);c.setReadTimeout(15000);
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
            if(c.getResponseCode()!=200)throw new IOException("ChatGPT HTTP error");
            String type=c.getContentType(),expected=body==null?"application/json":"text/event-stream";
            if(type==null||!expected.equalsIgnoreCase(type.split(";",2)[0].trim()))throw new IOException("Unexpected response");
            String encoding=c.getContentEncoding();
            if(encoding!=null&&!encoding.equalsIgnoreCase("identity"))throw new IOException("Unexpected encoding");
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[4096];int n;
                while((n=in.read(buf))!=-1){
                    if(System.nanoTime()>deadline||out.size()+n>1048576)throw new IOException("Response exceeded limits");
                    out.write(buf,0,n);
                }
                if(System.nanoTime()>deadline)throw new IOException("Response expired");
                return out.toString("UTF-8");
            }
        }catch(IOException e){throw new IOException("ChatGPT connection failed; no automatic retry");}
        finally{c.disconnect();}
    }
}
