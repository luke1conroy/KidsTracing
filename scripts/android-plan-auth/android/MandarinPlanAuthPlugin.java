package mandarin.auth;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Experimental account and bounded Instant tutor bridge. No tokens exposed to JavaScript. */
@CapacitorPlugin(name="MandarinPlanAuth")
public final class MandarinPlanAuthPlugin extends Plugin {
    private PlanSignInController controller;
    @Override public void load(){controller=PlanSignInController.get(getContext());}
    private JSObject state(){
        JSObject result=new JSObject();
        result.put("status",controller==null?"disconnected":controller.status());
        result.put("detail",controller==null?"IDLE":controller.detail());
        result.put("hasRegistration",controller!=null&&controller.hasRegistration());
        result.put("hasSavedSession",controller!=null&&controller.hasSavedSession());
        return result;
    }
    @PluginMethod public void status(PluginCall call){
        // Authentication renewal is allowed only in active UI, never while Radio
        // is fetching in the background. No model request is triggered here.
        if(getActivity()==null){call.resolve(state());return;}
        getActivity().runOnUiThread(()->{
            if(controller!=null&&getActivity()!=null&&getActivity().hasWindowFocus())controller.refreshIfDue();
            call.resolve(state());
        });
    }
    @PluginMethod public void retrySession(PluginCall call){
        try{
            if(controller==null)throw new IllegalStateException();
            controller.retrySession();call.resolve(state());
        }catch(Exception e){call.reject("Saved session renewal unavailable");}
    }
    @PluginMethod public void begin(PluginCall call){
        if(!Boolean.TRUE.equals(call.getBoolean("consent"))){call.reject("Explicit sign-in consent required");return;}
        getActivity().runOnUiThread(()->{
            try{
                if(controller==null)throw new IllegalStateException();
                controller.begin(status->{
                    JSObject event=new JSObject();event.put("status",status);
                    notifyListeners("signInStatus",event);
                });
                call.resolve(state());
            }catch(Exception e){call.reject("Could not start sign-in");}
        });
    }
    @PluginMethod public void finishSignIn(PluginCall call){
        if(!Boolean.TRUE.equals(call.getBoolean("consent"))){call.reject("Explicit sign-in consent required");return;}
        try{
            if(controller==null)throw new IllegalStateException();
            controller.finish(status->{JSObject event=new JSObject();event.put("status",status);notifyListeners("signInStatus",event);});
            call.resolve(state());
        }catch(Exception e){call.reject("No valid pending sign-in. Please retry.");}
    }
    @PluginMethod public void probeNetwork(PluginCall call){
        try{
            if(controller==null)throw new IllegalStateException();
            controller.probe(code->{JSObject result=new JSObject();result.put("code",code);call.resolve(result);});
        }catch(Exception e){call.reject("Network check unavailable while sign-in is busy.");}
    }
    @PluginMethod public void discoverModels(PluginCall call){
        if(!Boolean.TRUE.equals(call.getBoolean("consent"))){call.reject("Explicit model discovery consent required");return;}
        try{
            if(controller==null)throw new IllegalStateException();
            controller.discover(new PlanSignInController.ModelsObserver(){
                public void complete(PlanInferenceHttp.Catalogue catalogue){
                    JSObject value=new JSObject();
                    value.put("models",new com.getcapacitor.JSArray(new java.util.ArrayList<>(catalogue.instant)));
                    com.getcapacitor.JSArray visible=new com.getcapacitor.JSArray();
                    catalogue.visible.forEach((slug,name)->{JSObject item=new JSObject();item.put("slug",slug);item.put("name",name);visible.put(item);});
                    value.put("catalogue",visible);value.put("solAvailable",catalogue.instant.isEmpty()&&catalogue.visible.containsKey(PlanInferenceHttp.SOL));call.resolve(value);
                }
                public void failed(){call.reject("Model discovery failed. Sign in again or use offline lessons.");}
            });
        }catch(Exception e){call.reject("Verified session required or discovery already running");}
    }
    @PluginMethod public void selectSol(PluginCall call){
        try{
            if(controller==null)throw new IllegalStateException();
            controller.selectSol(Boolean.TRUE.equals(call.getBoolean("consent")));
            JSObject value=new JSObject();value.put("models",new com.getcapacitor.JSArray(java.util.Collections.singletonList(PlanInferenceHttp.SOL)));call.resolve(value);
        }catch(Exception e){call.reject("Sol selection unavailable. Refresh verified model list.");}
    }
    @PluginMethod public void respond(PluginCall call){respondInternal(call,false);}
    @PluginMethod public void searchRadio(PluginCall call){respondInternal(call,true);}
    private void respondInternal(PluginCall call,boolean search){
        if(!Boolean.TRUE.equals(call.getBoolean("consent"))||!Boolean.TRUE.equals(call.getBoolean("creditsProtected"))){call.reject("Explicit reply consent and credit settings acknowledgement required");return;}
        try{
            if(controller==null)throw new IllegalStateException();
            String raw=call.getString("request");
            controller.respond(raw,true,true,search,new PlanSignInController.ReplyObserver(){
                public void complete(PlanInferenceHttp.Reply reply){JSObject value=new JSObject();value.put("text",reply.text);if(search){com.getcapacitor.JSArray sources=new com.getcapacitor.JSArray();for(PlanInferenceHttp.Citation citation:reply.citations){JSObject item=new JSObject();item.put("url",citation.url);item.put("title",citation.title);sources.put(item);}value.put("citations",sources);}if(reply.usage!=null){JSObject u=new JSObject();u.put("inputTokens",reply.usage.inputTokens);u.put("outputTokens",reply.usage.outputTokens);u.put("totalTokens",reply.usage.totalTokens);value.put("usage",u);}call.resolve(value);}
                public void failed(String code){call.reject("Tutor reply unavailable; no paid fallback or automatic retry.",code);}
            });
        }catch(Exception e){call.reject("Verified connection and eligible tutor model required","TUTOR_CONSENT_OR_SESSION");}
    }
    @PluginMethod public void startRadioJob(PluginCall call){
        if(!Boolean.TRUE.equals(call.getBoolean("consent"))||!Boolean.TRUE.equals(call.getBoolean("creditsProtected"))){call.reject("Explicit reply consent and credit acknowledgement required","TUTOR_CONSENT_OR_SESSION");return;}
        getActivity().runOnUiThread(()->{
            try{
                if(controller==null||!getActivity().hasWindowFocus())throw new IllegalStateException();
                String id=controller.startRadio(call.getString("profile"),call.getString("request"),true,true);
                JSObject result=new JSObject();result.put("id",id);call.resolve(result);
            }catch(Exception e){call.reject("Could not start background Radio. Return to the app and check for a pending bulletin.","TUTOR_RADIO_START_BLOCKED");}
        });
    }
    @PluginMethod public void radioJob(PluginCall call){
        try{call.resolve(new JSObject(RadioBackgroundService.status(getContext(),call.getString("profile")).toString()));}
        catch(Exception e){call.reject("Radio status unavailable","TUTOR_RADIO_STORE");}
    }
    @PluginMethod public void ackRadioJob(PluginCall call){
        try{RadioBackgroundService.ack(getContext(),call.getString("profile"),call.getString("id"));call.resolve();}
        catch(Exception e){call.reject("Could not acknowledge saved Radio result","TUTOR_RADIO_STORE");}
    }
    @PluginMethod public void cancelRadioJob(PluginCall call){
        try{RadioBackgroundService.cancel(getContext(),call.getString("profile"),call.getString("id"));call.resolve();}
        catch(Exception e){call.reject("Could not cancel this Radio job","TUTOR_RADIO_STORE");}
    }
    @PluginMethod public void cancel(PluginCall call){
        if(controller!=null)controller.cancel(ignored->call.resolve(state()));
        else call.resolve(state());
    }
    @PluginMethod public void clearRegistration(PluginCall call){
        if(controller!=null)controller.clearRegistration(ignored->call.resolve(state()));
        else call.resolve(state());
    }
    @Override protected void handleOnDestroy(){
        // Activity recreation is not sign-out. The process-owned controller
        // serializes rotating-token refresh and survives UI recreation.
        controller=null;super.handleOnDestroy();
    }
}
