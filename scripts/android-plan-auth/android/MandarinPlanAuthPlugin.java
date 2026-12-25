package mandarin.auth;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Experimental sign-in only. No tokens or inference exposed to JavaScript. */
@CapacitorPlugin(name="MandarinPlanAuth")
public final class MandarinPlanAuthPlugin extends Plugin {
    private PlanSignInController controller;
    @Override public void load(){controller=new PlanSignInController(getContext());}
    private JSObject state(){
        JSObject result=new JSObject();
        result.put("status",controller==null?"disconnected":controller.status());
        return result;
    }
    @PluginMethod public void status(PluginCall call){call.resolve(state());}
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
    @PluginMethod public void cancel(PluginCall call){
        if(controller!=null)controller.cancel();
        call.resolve(state());
    }
    @Override protected void handleOnDestroy(){if(controller!=null){controller.close();controller=null;}super.handleOnDestroy();}
}
