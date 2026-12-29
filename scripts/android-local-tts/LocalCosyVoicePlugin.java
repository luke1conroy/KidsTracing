package __PACKAGE__;

import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import org.json.JSONObject;

/** Explicit authenticated USB/loopback only; no cloud, redirects, proxy or fallback. */
@CapacitorPlugin(name="LocalCosyVoice")
public class LocalCosyVoicePlugin extends Plugin {
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private volatile HttpURLConnection connection;
    private PluginCall pending;
    private boolean closed;
    private int generation;
    @PluginMethod public void check(PluginCall call){start(call,true);}
    @PluginMethod public void speak(PluginCall call){start(call,false);}
    private synchronized void start(PluginCall call,boolean check){
        String token=call.getString("token","");
        String text=call.getString("text","");
        if(closed||pending!=null){call.reject("Local CosyVoice is busy.");return;}
        if(!token.matches("[A-Za-z0-9_-]{32,128}")||(!check&&(text.isBlank()||text.length()>200))){
            call.reject("Enter the local CosyVoice pairing code and a short Mandarin phrase.");return;
        }
        pending=call;int ticket=++generation;
        boolean slow=Boolean.TRUE.equals(call.getBoolean("slow",false));
        worker.execute(()->{
            HttpURLConnection c=null;
            try{
                c=(HttpURLConnection)new URL("http://127.0.0.1:8765/"+(check?"check":"speak")).openConnection(Proxy.NO_PROXY);
                synchronized(this){if(ticket!=generation||closed)return;connection=c;}
                c.setInstanceFollowRedirects(false);c.setConnectTimeout(4000);c.setReadTimeout(check?5000:120000);
                c.setRequestMethod("POST");c.setDoOutput(true);c.setUseCaches(false);
                c.setRequestProperty("Authorization","Bearer "+token);c.setRequestProperty("Content-Type","application/json");
                byte[] body=check?new byte[0]:new JSONObject().put("text",text).put("slow",slow).toString().getBytes(StandardCharsets.UTF_8);
                c.setFixedLengthStreamingMode(body.length);
                try(OutputStream out=c.getOutputStream()){out.write(body);}
                if(c.getResponseCode()!=200)throw new IOException("Local service unavailable");
                String mime=c.getHeaderField("Content-Type");
                if(mime==null||!(check?"application/json":"audio/wav").equalsIgnoreCase(mime.split(";",2)[0].trim()))throw new IOException("Unexpected format");
                byte[] data;
                try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    byte[] buf=new byte[4096];int n;long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(120);
                    while((n=in.read(buf))!=-1){if(out.size()+n>(check?1024:3000000)||System.nanoTime()>deadline)throw new IOException("Response too large or slow");out.write(buf,0,n);}
                    data=out.toByteArray();
                }
                JSObject result=new JSObject();
                if(check){
                    JSONObject value=new JSONObject(new String(data,StandardCharsets.UTF_8));
                    if(!"cosyvoice-sft".equals(value.optString("engine"))||!value.optBoolean("ready"))throw new IOException("Engine not ready");
                    result.put("available",true);
                }else{
                    if(data.length<44||!"RIFF".equals(new String(data,0,4,StandardCharsets.US_ASCII))||!"WAVE".equals(new String(data,8,4,StandardCharsets.US_ASCII)))throw new IOException("Invalid WAV");
                    result.put("audio",Base64.encodeToString(data,Base64.NO_WRAP));
                }
                finish(ticket,result);
            }catch(Exception e){finish(ticket,null);}
            finally{if(c!=null)c.disconnect();synchronized(this){if(connection==c)connection=null;}}
        });
    }
    private synchronized void finish(int ticket,JSObject result){
        if(ticket!=generation||pending==null)return;
        PluginCall call=pending;pending=null;
        if(result==null)call.reject("Local CosyVoice unavailable. Check the service, USB connection and pairing code.");
        else call.resolve(result);
    }
    private synchronized void cancel(){
        generation++;
        if(connection!=null)connection.disconnect();
        connection=null;PluginCall call=pending;pending=null;
        if(call!=null)call.reject("Local CosyVoice stopped.");
    }
    @PluginMethod public void stop(PluginCall call){cancel();call.resolve();}
    @Override protected void handleOnPause(){cancel();}
    @Override protected void handleOnDestroy(){synchronized(this){closed=true;cancel();}worker.shutdownNow();}
}
