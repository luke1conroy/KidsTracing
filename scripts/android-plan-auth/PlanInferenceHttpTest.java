package mandarin.auth;
import java.io.IOException;
import java.util.Set;
public final class PlanInferenceHttpTest {
    private static void check(boolean b){if(!b)throw new AssertionError();}
    private static void rejects(String stream)throws Exception{
        try{PlanInferenceHttp.completedText(stream);throw new AssertionError("Invalid stream accepted");}catch(IOException expected){}
    }
    public static void main(String[] args)throws Exception{
        check(PlanInferenceHttp.instantModels("{\"models\":[{\"slug\":\"fast\",\"display_name\":\"GPT Instant\",\"visibility\":\"list\"},{\"slug\":\"slow\",\"display_name\":\"GPT Thinking\",\"visibility\":\"list\"},{\"slug\":\"hidden\",\"display_name\":\"GPT Instant\",\"visibility\":\"hidden\"}]}").equals(Set.of("fast")));
        PlanInferenceHttp.Catalogue catalogue=PlanInferenceHttp.catalogue("{\"models\":[{\"slug\":\"chat-latest\",\"display_name\":\"Chat Latest\",\"visibility\":\"list\"},{\"slug\":\"gpt-6.2-sol\",\"display_name\":\"GPT-6.2 Sol\",\"visibility\":\"list\"},{\"slug\":\"gpt-instant\",\"display_name\":\"GPT\",\"visibility\":\"list\"},{\"slug\":\"gpt-instant-pro\",\"display_name\":\"Instant Pro\",\"visibility\":\"list\"}]}");
        check(catalogue.instant.equals(Set.of("chat-latest","gpt-instant")));
        check(catalogue.visible.size()==4&&!catalogue.instant.contains("gpt-6.2-sol"));
        // Account catalogue observed by learner: Astra and Sol, not Instant; never infer alias availability.
        PlanInferenceHttp.Catalogue displayed=PlanInferenceHttp.catalogue("{\"models\":[{\"slug\":\"gpt-6.3-astra\",\"display_name\":\"GPT-6.3-Astra\",\"visibility\":\"list\"},{\"slug\":\"gpt-6.2-astra\",\"display_name\":\"GPT-6.2-Astra\",\"visibility\":\"list\"},{\"slug\":\"gpt-6.2-sol\",\"display_name\":\"GPT-6.2-Sol\",\"visibility\":\"list\"}]}");
        check(displayed.instant.isEmpty()&&displayed.visible.containsKey(PlanInferenceHttp.SOL));
        check(PlanInferenceHttp.instantModels("{\"models\":[{\"slug\":\"chat-latest\",\"display_name\":\"Chat Latest\",\"visibility\":\"hidden\"}]}").isEmpty());
        String solRequest="{\"model\":\"gpt-6.2-sol\",\"instructions\":\"lesson\",\"input\":[{\"role\":\"user\",\"content\":\"hello\"}],\"reasoning\":{\"effort\":\"high\"},\"service_tier\":\"priority\",\"max_output_tokens\":512,\"tools\":[{}]}";
        var body=PlanInferenceHttp.requestBody(solRequest,Set.of(PlanInferenceHttp.SOL));
        check(body.path("reasoning").path("effort").asText().equals("low"));
        check(!body.has("tools")&&!body.has("service_tier")&&!body.path("store").asBoolean()&&!body.has("max_output_tokens"));
        try{PlanInferenceHttp.requestBody(solRequest,Set.of("chat-latest"));throw new AssertionError("Unselected Sol allowed");}catch(IOException expected){}
        var instantBody=PlanInferenceHttp.requestBody(solRequest.replace("gpt-6.2-sol","chat-latest"),Set.of("chat-latest"));
        check(!instantBody.has("reasoning"));
        check(PlanInferenceHttp.httpDiagnostic(400,"{\"error\":{\"code\":\"subscription_sharing_unsupported_capability\",\"param\":\"max_output_tokens\",\"message\":\"secret\"}}",null).equals("TUTOR_HTTP_400_ERROR_subscription_sharing_unsupported_capability_param_max_output_tokens"));
        check(PlanInferenceHttp.httpDiagnostic(403,"{\"detail\":\"private secret\"}","unexpected token").equals("TUTOR_HTTP_403_DETAIL"));
        check(PlanInferenceHttp.httpDiagnostic(400,"{\"error\":{\"code\":\"private_secret\",\"param\":\"private_secret\"}}",null).equals("TUTOR_HTTP_400_ERROR"));
        check(PlanInferenceHttp.safeCode(new java.net.SocketTimeoutException()).equals("TUTOR_TIMEOUT"));
        String delta="data: {\"type\":\"response.output_text.delta\",\"delta\":\"你好\"}\n\n";
        String done="data: {\"type\":\"response.completed\"}\n\n";
        check(PlanInferenceHttp.completedText(delta+done).equals("你好"));
        check(PlanInferenceHttp.completedText(delta+done+"data: [DONE]\n\n").equals("你好"));
        check(PlanInferenceHttp.decodeTutorResponse("Text/Event-Stream; charset=utf-8",delta+done,null).equals("你好"));
        check(PlanInferenceHttp.decodeTutorResponse(null,delta+done,null).equals("你好"));
        check(PlanInferenceHttp.decodeTutorResponse("text/plain",delta+done,null).equals("你好"));
        check(PlanInferenceHttp.decodeTutorResponse("application/json",delta+done,null).equals("你好"));
        check(PlanInferenceHttp.decodeTutorResponse("application/octet-stream",delta+done,null).equals("你好"));
        try{PlanInferenceHttp.decodeTutorResponse("application/json","{\"error\":{\"code\":\"subscription_sharing_usage_limit_exceeded\",\"message\":\"private\"}}",null);throw new AssertionError();}
        catch(PlanAuthFailure e){check(e.code.equals("TUTOR_HTTP_200_ERROR_subscription_sharing_usage_limit_exceeded"));}
        try{PlanInferenceHttp.decodeTutorResponse("application/json","{\"object\":\"response\",\"status\":\"completed\"}",null);throw new AssertionError();}
        catch(PlanAuthFailure e){check(e.code.equals("TUTOR_CONTENT_JSON_RESPONSE_COMPLETED"));}
        try{PlanInferenceHttp.decodeTutorResponse("text/html",delta+done,null);throw new AssertionError();}
        catch(PlanAuthFailure e){check(e.code.equals("TUTOR_CONTENT_HTML"));}
        try{PlanInferenceHttp.decodeTutorResponse("text/plain","not an event",null);throw new AssertionError();}
        catch(PlanAuthFailure e){check(e.code.equals("TUTOR_CONTENT_TYPE_PLAIN"));}
        String usageDone="data: {\"type\":\"response.completed\",\"response\":{\"status\":\"completed\",\"usage\":{\"input_tokens\":20,\"output_tokens\":10,\"total_tokens\":30}}}\n\n";
        PlanInferenceHttp.Reply usageReply=PlanInferenceHttp.completedReply(delta+usageDone);
        check(usageReply.usage!=null&&usageReply.usage.inputTokens==20&&usageReply.usage.outputTokens==10&&usageReply.usage.totalTokens==30);
        check(PlanInferenceHttp.completedReply(delta+done).usage==null);
        check(PlanInferenceHttp.completedReply(delta+usageDone.replace("\"total_tokens\":30","\"total_tokens\":31")).usage==null);
        check(PlanInferenceHttp.completedReply(delta+usageDone.replace("\"input_tokens\":20","\"input_tokens\":\"20\"")).usage==null);
        rejects(delta+"not an SSE field\n\n"+done);
        rejects(delta+"data: [DONE]\n\n");
        rejects(delta);rejects(delta+done+delta);
        rejects(delta+"data: {\"type\":\"response.failed\",\"response\":{\"error\":{\"code\":\"subscription_sharing_usage_limit_exceeded\"}}}\n\n");
        try{PlanInferenceHttp.completedText(delta+"data: {\"type\":\"response.failed\",\"response\":{\"error\":{\"code\":\"subscription_sharing_usage_limit_exceeded\"}}}\n\n");throw new AssertionError();}
        catch(PlanAuthFailure expected){check(expected.code.equals("TUTOR_STREAM_FAILED_subscription_sharing_usage_limit_exceeded"));}
        PlanInferenceHttp http=new PlanInferenceHttp(url->{throw new AssertionError("Network not allowed");});
        try{http.models(null,true);throw new AssertionError();}catch(IOException expected){}
        var searchBody=PlanInferenceHttp.radioSearchBody(solRequest,Set.of(PlanInferenceHttp.SOL));
        check(searchBody.path("tools").size()==1&&searchBody.path("tools").get(0).path("type").asText().equals("web_search"));
        check(searchBody.path("tool_choice").asText().equals("required")&&searchBody.path("include").get(0).asText().equals("web_search_call.action.sources"));
        check(searchBody.path("reasoning").path("effort").asText().equals("low")&&!searchBody.has("max_tool_calls")&&!searchBody.has("max_output_tokens"));
        try{http.radioSearch(null,true,false,solRequest,Set.of(PlanInferenceHttp.SOL));throw new AssertionError();}catch(IOException expected){}
        String cited="data: {\"type\":\"response.completed\",\"response\":{\"status\":\"completed\",\"output\":[{\"type\":\"web_search_call\",\"status\":\"completed\",\"action\":{\"type\":\"search\"}},{\"type\":\"message\",\"status\":\"completed\",\"role\":\"assistant\",\"content\":[{\"type\":\"output_text\",\"text\":\"你好\",\"annotations\":[{\"type\":\"url_citation\",\"url\":\"https://example.org/article\",\"title\":\"Example\"}]}]}]}}\n\n";
        check(PlanInferenceHttp.completedReply(delta+cited,true).citations.get(0).url.equals("https://example.org/article"));
        for(String invalid:new String[]{delta+done,delta+cited.replace("web_search_call","other"),delta+cited.replace("url_citation","other"),delta+cited.replace("https://example.org/article","https://127.0.0.1/x"),delta+cited.replace("\"type\":\"web_search_call\",\"status\":\"completed\"","\"type\":\"web_search_call\",\"status\":\"failed\"")}){
            try{PlanInferenceHttp.completedReply(invalid,true);throw new AssertionError("Ungrounded search accepted");}catch(IOException expected){}
        }
        // Official streaming shapes: completion event has no action or duplicated final output.
        String ws="data: {\"type\":\"response.web_search_call.completed\",\"output_index\":0,\"item_id\":\"ws_123\",\"sequence_number\":2}\n\n";
        String messageDelta="data: {\"type\":\"response.output_text.delta\",\"item_id\":\"msg_123\",\"output_index\":1,\"content_index\":0,\"sequence_number\":3,\"delta\":\"你好\"}\n\n";
        String ann="data: {\"type\":\"response.output_text.annotation.added\",\"item_id\":\"msg_123\",\"output_index\":1,\"content_index\":0,\"annotation_index\":0,\"sequence_number\":4,\"annotation\":{\"type\":\"url_citation\",\"start_index\":0,\"end_index\":2,\"url\":\"https://example.org/article\",\"title\":\"Example\"}}\n\n";
        check(PlanInferenceHttp.completedReply(ws+messageDelta+ann+done,true).citations.get(0).url.equals("https://example.org/article"));
        String searchDone="data: {\"type\":\"response.output_item.done\",\"output_index\":0,\"item\":{\"id\":\"ws_123\",\"type\":\"web_search_call\",\"status\":\"completed\",\"action\":{\"type\":\"search\",\"sources\":[{\"type\":\"url\",\"url\":\"https://example.org/article\"}]}},\"sequence_number\":2}\n\n";
        check(PlanInferenceHttp.completedReply(searchDone+messageDelta+done,true).citations.get(0).url.equals("https://example.org/article"));
        String itemDone="data: {\"type\":\"response.output_item.done\",\"output_index\":1,\"item\":{\"id\":\"msg_123\",\"status\":\"completed\",\"type\":\"message\",\"role\":\"assistant\",\"content\":[{\"type\":\"output_text\",\"text\":\"你好\",\"annotations\":[{\"type\":\"url_citation\",\"url\":\"https://example.org/article\",\"title\":\"Example\"}]}]},\"sequence_number\":4}\n\n";
        check(PlanInferenceHttp.completedReply(ws+messageDelta+itemDone+done,true).citations.size()==1);
        for(String invalid:new String[]{messageDelta+ann+done,ws+messageDelta+done,ws+messageDelta+ann.replace("msg_123","msg_unrelated")+done,ws+messageDelta+ann.replace("url_citation","file_citation")+done,ws+messageDelta+ann.replace("https://example.org/article","https://127.0.0.1/x")+done}){
            try{PlanInferenceHttp.completedReply(invalid,true);throw new AssertionError("Ungrounded stream accepted");}
            catch(PlanAuthFailure e){check(e.code.startsWith("TUTOR_SEARCH_")&&e.code.contains("_completed")&&!e.code.contains("example.org")&&!e.code.contains("你好"));}
        }
        check(PlanInferenceHttp.completedReply(delta+cited.replace("\"text\":\"你好\"","\"text\":\"你好 [citation]\""),true).citations.size()==1);
        System.out.println("Inference protocol tests passed without network.");
    }
}
