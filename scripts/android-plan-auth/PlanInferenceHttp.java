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
    private volatile HttpsURLConnection activeConnection;
    private volatile boolean cancelled;
    void cancel(){cancelled=true;HttpsURLConnection c=activeConnection;if(c!=null)try{c.disconnect();}catch(RuntimeException ignored){}}
    private Usage lastUsage;
    private List<Citation> lastCitations=List.of();
    static final class Citation { final String url,title; Citation(String url,String title){this.url=url;this.title=title;} }
    static final class Usage {
        final long inputTokens,outputTokens,totalTokens;
        Usage(long input,long output,long total){inputTokens=input;outputTokens=output;totalTokens=total;}
    }
    static final class Reply {
        final String text; final Usage usage; final List<Citation> citations;
        Reply(String text,Usage usage){this(text,usage,List.of());}
        Reply(String text,Usage usage,List<Citation> citations){this.text=text;this.usage=usage;this.citations=List.copyOf(citations);}
    }
    static Usage validUsage(JsonNode u){
        if(!u.isObject())return null;
        JsonNode i=u.path("input_tokens"),o=u.path("output_tokens"),t=u.path("total_tokens");
        if(!i.isIntegralNumber()||!o.isIntegralNumber()||!t.isIntegralNumber()||!i.canConvertToLong()||!o.canConvertToLong()||!t.canConvertToLong())return null;
        long a=i.longValue(),b=o.longValue(),c=t.longValue();
        return a>=0&&b>=0&&c>=0&&a<=1000000000L&&b<=1000000000L&&c<=1000000000L&&a+b==c?new Usage(a,b,c):null;
    }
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
    Reply respondWithUsage(PlanTokenValidation.Session session,boolean consent,String raw,Set<String> available)throws IOException{
        lastUsage=null;
        return new Reply(respond(session,consent,raw,available),lastUsage);
    }
    Reply radioSearch(PlanTokenValidation.Session session,boolean consent,boolean creditsProtected,String raw,Set<String> available)throws IOException{
        if(!creditsProtected)throw new PlanAuthFailure("TUTOR_CONSENT_OR_SESSION");
        String token=credential(session,consent);
        ObjectNode body=radioSearchBody(raw,available);
        lastUsage=null;lastCitations=List.of();
        String result=request(RESPONSES,token,JSON.writeValueAsString(body),true);
        return new Reply(result,lastUsage,lastCitations);
    }
    static ObjectNode radioSearchBody(String raw,Set<String> available)throws IOException{
        ObjectNode body=requestBody(raw,available);
        if(body.path("input").size()!=1||!"user".equals(body.path("input").get(0).path("role").asText()))throw new PlanAuthFailure("TUTOR_INVALID_REQUEST");
        body.putArray("tools").addObject().put("type","web_search");
        // Sole tool is web_search: required prevents a model-only answer. Sources are provider metadata.
        body.put("tool_choice","required");body.putArray("include").add("web_search_call.action.sources");
        return body;
    }
    String respond(PlanTokenValidation.Session session,boolean consent,String raw,Set<String> available)throws IOException{
        lastUsage=null;
        String token=credential(session,consent);
        String body;
        try{body=JSON.writeValueAsString(requestBody(raw,available));}catch(IOException e){throw new PlanAuthFailure("TUTOR_INVALID_REQUEST");}
        return request(RESPONSES,token,body);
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
    private static final Set<String> ERROR_PARAMS=Set.of("model","reasoning","reasoning.effort","max_output_tokens","input","instructions","stream","store","service_tier","tools","tool_choice","include");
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
    // Classify headers without exposing arbitrary server-controlled strings.
    static String mediaKind(String header){
        if(header==null||header.isBlank())return "MISSING";
        String mime=header.split(";",2)[0].trim().toLowerCase(Locale.ROOT);
        if("text/event-stream".equals(mime))return "SSE";
        if("application/json".equals(mime)||mime.endsWith("+json"))return "JSON";
        if("text/plain".equals(mime))return "PLAIN";
        if("application/octet-stream".equals(mime))return "BINARY";
        if("text/html".equals(mime)||"application/xhtml+xml".equals(mime))return "HTML";
        return "OTHER";
    }
    static String decodeTutorResponse(String header,String raw,String requestId)throws IOException{return decodeTutorReply(header,raw,requestId).text;}
    static Reply decodeTutorReply(String header,String raw,String requestId)throws IOException{return decodeReply(header,raw,requestId,false);}
    static Reply decodeReply(String header,String raw,String requestId,boolean search)throws IOException{
        String kind=mediaKind(header);
        String clean=raw.startsWith("\uFEFF")?raw.substring(1):raw;
        String start=clean.stripLeading();
        if("HTML".equals(kind)||start.startsWith("<"))throw new PlanAuthFailure("TUTOR_CONTENT_HTML");
        if(start.startsWith("{")||start.startsWith("[")){
            // A 200 JSON error is not successful streaming inference. Preserve the error shape, not its text.
            try{
                JsonNode n=JSON.readTree(start);
                if(n!=null&&(n.path("error").isObject()||n.has("detail")))
                    throw new PlanAuthFailure(httpDiagnostic(200,start,requestId));
                if(n!=null&&"error".equals(n.path("type").asText()))
                    throw new PlanAuthFailure(errorCode("TUTOR_HTTP_200_ERROR",n));
                if(n!=null&&"response".equals(n.path("object").asText()))
                    throw new PlanAuthFailure("TUTOR_CONTENT_JSON_RESPONSE_"+("completed".equals(n.path("status").asText())?"COMPLETED":"OTHER"));
            }catch(PlanAuthFailure e){throw e;}catch(IOException ignored){}
            throw new PlanAuthFailure("TUTOR_CONTENT_JSON_UNEXPECTED");
        }
        // Some transports label SSE as plain text/binary or omit the media type. Accept only real SSE frames.
        if(start.startsWith("data:")||start.startsWith("event:")||start.startsWith(":")||start.startsWith("id:")||start.startsWith("retry:"))
            return completedReply(clean,search);
        throw new PlanAuthFailure("TUTOR_CONTENT_TYPE_"+kind);
    }
    static String completedText(String raw)throws IOException{return completedReply(raw).text;}
    static Reply completedReply(String raw)throws IOException{return completedReply(raw,false);}
    static Reply completedReply(String raw,boolean search)throws IOException{
        StringBuilder text=new StringBuilder();boolean done=false;Usage usage=null;List<Citation> citations=List.of();SearchEvidence evidence=search?new SearchEvidence():null;
        for(String event:raw.replace("\r\n","\n").replace("\r","\n").split("\n\n")){
            StringBuilder data=new StringBuilder();
            for(String line:event.split("\n")){
                if(line.startsWith("data:")){
                    if(data.length()>0)data.append('\n');
                    data.append(line.substring(5).stripLeading());
                }else if(!line.isEmpty()&&!line.startsWith(":")&&!line.startsWith("event:")&&!line.startsWith("id:")&&!line.startsWith("retry:")){
                    throw new PlanAuthFailure("TUTOR_INVALID_STREAM");
                }
            }
            if(data.length()==0)continue;
            if("[DONE]".equals(data.toString())){if(!done)throw new PlanAuthFailure("TUTOR_STREAM_INTERRUPTED");continue;}
            if(done)throw new PlanAuthFailure("TUTOR_INVALID_STREAM");
            JsonNode n=JSON.readTree(data.toString());
            if(n==null||!n.isObject()||!n.path("type").isTextual())throw new PlanAuthFailure("TUTOR_INVALID_STREAM");
            String type=n.path("type").asText();
            if(search)evidence.event(type,n);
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
            if("response.completed".equals(type)){
                JsonNode status=n.path("response").path("status");
                if(!status.isMissingNode()&&!"completed".equals(status.asText()))throw new PlanAuthFailure("TUTOR_INVALID_STREAM");
                usage=validUsage(n.path("response").path("usage"));
                if(search)citations=evidence.finish(n.path("response"));
                done=true;
            }
        }
        if(!done)throw new PlanAuthFailure("TUTOR_STREAM_INTERRUPTED");
        if(text.length()==0)throw new PlanAuthFailure("TUTOR_EMPTY_REPLY");
        return new Reply(text.toString(),usage,citations);
    }
    static boolean safeSource(String value){
        if(value.length()>1000||!value.startsWith("https://"))return false;
        try{java.net.URI uri=new java.net.URI(value);String host=uri.getHost();
            return host!=null&&host.contains(".")&&host.matches("[A-Za-z0-9.-]+")&&!host.matches("[0-9.]+")&&!host.matches("(?i).*(\\.local|\\.localhost|\\.internal|\\.test)$")&&uri.getUserInfo()==null&&uri.getPort()==-1;
        }catch(Exception e){return false;}
    }
    /** Evidence comes only from structured provider events, never model text. */
    static final class SearchEvidence{
        private final Set<String> started=new HashSet<>(),completed=new HashSet<>(),messageText=new HashSet<>();
        private final Map<String,Citation> cited=new LinkedHashMap<>(),consulted=new LinkedHashMap<>();
        private final Map<String,List<JsonNode>> pending=new LinkedHashMap<>();
        private int finalItems,doneItems,annotationEvents,sourceRecords;private boolean failed;
        private String id(JsonNode n,int index){String id=n.path("id").asText("");return !id.isBlank()?id:"index-"+index;}
        private String eventId(JsonNode n){String id=n.path("item_id").asText("");return !id.isBlank()?id:"index-"+n.path("output_index").asInt(-1);}
        private void add(Map<String,Citation> map,String url,String title){
            if(!safeSource(url))return;
            if(title.isBlank()||title.length()>300){try{title=new java.net.URI(url).getHost();}catch(Exception e){return;}}
            if(map.size()>=100&&!map.containsKey(url)){failed=true;return;}
            map.putIfAbsent(url,new Citation(url,title));
        }
        private void annotation(JsonNode n){if("url_citation".equals(n.path("type").asText()))add(cited,n.path("url").asText(""),n.path("title").asText(""));}
        private void sources(JsonNode action){
            JsonNode sources=action.path("sources");if(!sources.isArray())return;
            for(JsonNode value:sources){if("url".equals(value.path("type").asText())||value.path("type").isMissingNode()){sourceRecords++;add(consulted,value.path("url").asText(""),value.path("title").asText(""));}}
        }
        private void item(JsonNode item,int index,boolean terminal,boolean itemDone){
            String key=id(item,index),kind=item.path("type").asText(""),status=item.path("status").asText("");
            if("web_search_call".equals(kind)){
                started.add(key);
                if("failed".equals(status)||"incomplete".equals(status)){failed=true;return;}
                if(terminal&&("completed".equals(status)||(status.isBlank()&&(itemDone||completed.contains(key))))){completed.add(key);sources(item.path("action"));}
            }else if(terminal&&"message".equals(kind)&&"assistant".equals(item.path("role").asText())&&("completed".equals(status)||status.isBlank())){
                for(JsonNode part:item.path("content"))if("output_text".equals(part.path("type").asText())&&part.path("text").isTextual()&&!part.path("text").asText().isBlank()){messageText.add(key);for(JsonNode ann:part.path("annotations"))annotation(ann);}
            }
        }
        void event(String type,JsonNode n){
            if(type.equals("response.web_search_call.in_progress")||type.equals("response.web_search_call.searching"))started.add(eventId(n));
            if(type.equals("response.web_search_call.completed")){String id=eventId(n);started.add(id);completed.add(id);}
            if(type.equals("response.web_search_call.failed"))failed=true;
            if(type.equals("response.output_item.added"))item(n.path("item"),n.path("output_index").asInt(-1),false,false);
            if(type.equals("response.output_item.done")){doneItems++;item(n.path("item"),n.path("output_index").asInt(-1),true,true);}
            if(type.equals("response.output_text.delta")||type.equals("response.output_text.done")){messageText.add(eventId(n));}
            if(type.equals("response.output_text.annotation.added")){
                annotationEvents++;String key=eventId(n);if(pending.size()>100||annotationEvents>200)failed=true;
                else pending.computeIfAbsent(key,k->new ArrayList<>()).add(n.path("annotation"));
            }
            if(type.equals("response.content_part.done")){
                JsonNode part=n.path("part");if("output_text".equals(part.path("type").asText())&&part.path("text").isTextual()&&!part.path("text").asText().isBlank()){messageText.add(eventId(n));for(JsonNode ann:part.path("annotations"))annotation(ann);}
            }
        }
        List<Citation> finish(JsonNode response)throws IOException{
            JsonNode output=response.path("output");
            if(output.isArray()){
                if(output.size()>100)failed=true;
                else for(int i=0;i<output.size();i++){finalItems++;item(output.get(i),i,true,false);}
            }
            pending.forEach((key,annotations)->{if(messageText.contains(key))annotations.forEach(this::annotation);});
            // Consulted URLs are server tool output, not model assertions. Prefer citation titles.
            Map<String,Citation> verified=new LinkedHashMap<>(cited);
            consulted.forEach(verified::putIfAbsent);
            String diag="_started"+started.size()+"_completed"+completed.size()+"_annotations"+annotationEvents+"_cited"+cited.size()+"_sources"+sourceRecords+"_done"+doneItems+"_final"+finalItems;
            if(failed)throw new PlanAuthFailure("TUTOR_SEARCH_FAILED"+diag);
            if(completed.isEmpty())throw new PlanAuthFailure("TUTOR_SEARCH_NOT_COMPLETED"+diag);
            if(verified.isEmpty())throw new PlanAuthFailure("TUTOR_SEARCH_NO_EVIDENCE"+diag);
            if(verified.size()>100)throw new PlanAuthFailure("TUTOR_SEARCH_EVIDENCE_LIMIT"+diag);
            return new ArrayList<>(verified.values());
        }
    }
    private String request(String address,String token,String body)throws IOException{return request(address,token,body,false);}
    private String request(String address,String token,String body,boolean search)throws IOException{
        if(cancelled)throw new PlanAuthFailure("TUTOR_CANCELLED");
        HttpsURLConnection c=connector.open(new URL(address));activeConnection=c;
        if(cancelled){c.disconnect();activeConnection=null;throw new PlanAuthFailure("TUTOR_CANCELLED");}
        long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(120);
        try{
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setConnectTimeout(8000);c.setReadTimeout(body==null?15000:60000);
            c.setRequestProperty("Authorization","Bearer "+token);
            c.setRequestProperty("Accept",body==null?"application/json":"text/event-stream, application/json");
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
            String type=c.getHeaderField("Content-Type");
            if(type==null)type=c.getContentType();
            if(body==null&&!"JSON".equals(mediaKind(type)))throw new PlanAuthFailure("TUTOR_CONTENT_TYPE_"+mediaKind(type));
            if(body!=null&&"HTML".equals(mediaKind(type)))throw new PlanAuthFailure("TUTOR_CONTENT_HTML");
            String encoding=c.getContentEncoding();
            if(encoding!=null&&!encoding.equalsIgnoreCase("identity"))throw new PlanAuthFailure("TUTOR_CONTENT_ENCODING");
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[4096];int n;
                while((n=in.read(buf))!=-1){
                    if(System.nanoTime()>deadline||out.size()+n>1048576)throw new PlanAuthFailure("TUTOR_RESPONSE_LIMIT");
                    out.write(buf,0,n);
                }
                if(System.nanoTime()>deadline)throw new PlanAuthFailure("TUTOR_TIMEOUT");
                String raw=out.toString("UTF-8");
                if(body==null)return raw;
                Reply reply=decodeReply(type,raw,c.getHeaderField("x-request-id"),search);
                lastUsage=reply.usage;lastCitations=reply.citations;
                return reply.text;
            }
        }catch(IOException e){throw new PlanAuthFailure(safeCode(e));}
        finally{activeConnection=null;c.disconnect();}
    }
}
