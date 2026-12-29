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
        check(PlanInferenceHttp.instantModels("{\"models\":[{\"slug\":\"chat-latest\",\"display_name\":\"Chat Latest\",\"visibility\":\"hidden\"}]}").isEmpty());
        String delta="data: {\"type\":\"response.output_text.delta\",\"delta\":\"你好\"}\n\n";
        String done="data: {\"type\":\"response.completed\"}\n\n";
        check(PlanInferenceHttp.completedText(delta+done).equals("你好"));
        check(PlanInferenceHttp.completedText(delta+done+"data: [DONE]\n\n").equals("你好"));
        rejects(delta+"data: [DONE]\n\n");
        rejects(delta);rejects(delta+done+delta);
        rejects(delta+"data: {\"type\":\"response.failed\",\"response\":{\"error\":{\"code\":\"subscription_sharing_usage_limit_exceeded\"}}}\n\n");
        PlanInferenceHttp http=new PlanInferenceHttp(url->{throw new AssertionError("Network not allowed");});
        try{http.models(null,true);throw new AssertionError();}catch(IOException expected){}
        System.out.println("Inference protocol tests passed without network.");
    }
}
