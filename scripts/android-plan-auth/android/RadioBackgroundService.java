package mandarin.auth;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.*;
import org.json.*;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;

/** One user-started, bounded Radio request. Session/request exist only in process memory;
 * a private result envelope survives activity recreation and is acknowledged after JS saves queue. */
public final class RadioBackgroundService extends Service {
    private static final String STORE="mandarin-radio-pending-v1", KEY="job", CHANNEL="radio-generation";
    private static final String START="mandarin.radio.START", CANCEL="mandarin.radio.CANCEL";
    private static final int NOTICE=8131;
    private static final long LIMIT_MS=140000;
    private static Job active;
    private static boolean serviceAlive;
    private final Handler main=new Handler(Looper.getMainLooper());
    private ExecutorService worker;
    private Job owned;
    private PowerManager.WakeLock wake;
    private Runnable deadline;
    private static final class Job {
        final String id,profile,raw;
        final PlanTokenValidation.Session session;
        final Set<String> models;
        final PlanInferenceHttp transport=new PlanInferenceHttp(url->(javax.net.ssl.HttpsURLConnection)url.openConnection());
        boolean launched;
        Job(String id,String profile,String raw,PlanTokenValidation.Session session,Set<String> models){this.id=id;this.profile=profile;this.raw=raw;this.session=session;this.models=Set.copyOf(models);}
    }
    private static boolean profileOk(String p){return p!=null&&p.matches("default|p-[a-z0-9-]{1,70}");}
    private static SharedPreferences prefs(Context c){return c.getApplicationContext().getSharedPreferences(STORE,Context.MODE_PRIVATE);}
    private static JSONObject read(Context c)throws JSONException{String raw=prefs(c).getString(KEY,null);return raw==null?new JSONObject():new JSONObject(raw);}
    private static void write(Context c,JSONObject item)throws IOException{if(!prefs(c).edit().putString(KEY,item.toString()).commit())throw new IOException("Radio storage unavailable");}
    private static JSONObject envelope(Job job,String phase)throws JSONException{return new JSONObject().put("id",job.id).put("profile",job.profile).put("phase",phase).put("storyFormat","aligned-v1");}
    private static String safeCode(Exception e){String code=PlanInferenceHttp.safeCode(e);return code!=null&&code.matches("TUTOR_[A-Za-z0-9_]{1,220}")?code:"TUTOR_RADIO_FAILED";}
    static synchronized boolean running(Context c){return active!=null;}
    static synchronized String start(Context c,String profile,String raw,PlanTokenValidation.Session session,Set<String> models)throws IOException{
        if(!profileOk(profile)||active!=null||serviceAlive)throw new IOException("Radio busy");
        // Validate exact existing guarded request shape before allocating any service; no arbitrary tools.
        PlanInferenceHttp.radioSearchBody(raw,models);
        try{
            JSONObject old=read(c);
            if(old.has("id"))throw new IOException("Previous Radio job awaits acknowledgement");
            Job job=new Job(UUID.randomUUID().toString(),profile,raw,session,models);
            write(c,envelope(job,"running"));active=job;
            Intent i=new Intent(c,RadioBackgroundService.class).setAction(START).putExtra("id",job.id);
            try{if(Build.VERSION.SDK_INT>=26)c.startForegroundService(i);else c.startService(i);}
            catch(RuntimeException e){active=null;prefs(c).edit().remove(KEY).commit();throw new IOException("Foreground Radio unavailable");}
            return job.id;
        }catch(JSONException e){throw new IOException("Radio storage invalid");}
    }
    static synchronized JSONObject status(Context c,String profile)throws Exception{
        if(!profileOk(profile))throw new IOException("Invalid learner");
        JSONObject record=read(c);
        if(!record.has("id"))return new JSONObject().put("phase","idle");
        if("running".equals(record.optString("phase"))&&active==null){
            record.put("phase","failed").put("code","TUTOR_RADIO_INTERRUPTED");write(c,record);
        }
        if(!profile.equals(record.optString("profile")))return new JSONObject().put("phase","other");
        record.remove("profile");return record;
    }
    static synchronized void ack(Context c,String profile,String id)throws Exception{
        JSONObject r=read(c);if(!profileOk(profile)||!profile.equals(r.optString("profile"))||id==null||!id.equals(r.optString("id"))||"running".equals(r.optString("phase")))throw new IOException("No matching completed Radio job");
        if(!prefs(c).edit().remove(KEY).commit())throw new IOException("Radio acknowledgement failed");
    }
    static synchronized boolean cancel(Context c,String profile,String id)throws Exception{
        if(!profileOk(profile)||active==null||!profile.equals(active.profile)||id==null||!id.equals(active.id))return false;
        Job job=active;job.transport.cancel();complete(c,job,null,"TUTOR_RADIO_CANCELLED");
        c.stopService(new Intent(c,RadioBackgroundService.class));return true;
    }
    static synchronized void cancelAll(Context c){
        if(active!=null){active.transport.cancel();active=null;}
        prefs(c).edit().remove(KEY).commit();c.stopService(new Intent(c,RadioBackgroundService.class));
    }
    private static synchronized void complete(Context c,Job job,PlanInferenceHttp.Reply reply,String code){
        if(active!=job)return;
        try{
            JSONObject state=envelope(job,reply!=null?"completed":"failed");
            if(reply!=null){
                JSONArray sources=new JSONArray();for(PlanInferenceHttp.Citation citation:reply.citations)sources.put(new JSONObject().put("url",citation.url).put("title",citation.title));
                JSONObject value=new JSONObject().put("text",reply.text).put("citations",sources);
                if(reply.usage!=null)value.put("usage",new JSONObject().put("inputTokens",reply.usage.inputTokens).put("outputTokens",reply.usage.outputTokens).put("totalTokens",reply.usage.totalTokens));
                state.put("reply",value);
            }else state.put("code",code);
            write(c,state);
        }catch(Exception e){try{write(c,envelope(job,"failed").put("code","TUTOR_RADIO_STORE"));}catch(Exception ignored){}}
        finally{active=null;}
    }
    private Notification notification(Job job){
        NotificationManager manager=getSystemService(NotificationManager.class);
        if(Build.VERSION.SDK_INT>=26)manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Radio bulletin generation",NotificationManager.IMPORTANCE_LOW));
        Intent cancel=new Intent(this,RadioBackgroundService.class).setAction(CANCEL).putExtra("id",job.id).putExtra("profile",job.profile);
        PendingIntent stop=PendingIntent.getService(this,NOTICE,cancel,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Intent open=getPackageManager().getLaunchIntentForPackage(getPackageName());
        Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        builder.setSmallIcon(android.R.drawable.stat_sys_download).setContentTitle("Mandarin Radio").setContentText("Preparing your requested stories").setOngoing(true).setOnlyAlertOnce(true).setVisibility(Notification.VISIBILITY_SECRET).setPriority(Notification.PRIORITY_LOW).addAction(new Notification.Action.Builder(null,"Cancel",stop).build());
        if(open!=null)builder.setContentIntent(PendingIntent.getActivity(this,NOTICE+1,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
        return builder.build();
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        if(intent==null){stopSelf(startId);return START_NOT_STICKY;}
        if(CANCEL.equals(intent.getAction())){try{if(cancel(this,intent.getStringExtra("profile"),intent.getStringExtra("id")))stopSelf(startId);}catch(Exception ignored){}return START_NOT_STICKY;}
        Job current;
        synchronized(RadioBackgroundService.class){current=active;if(current==null||!START.equals(intent.getAction())||!current.id.equals(intent.getStringExtra("id"))){stopSelf(startId);return START_NOT_STICKY;}if(current.launched)return START_NOT_STICKY;current.launched=true;serviceAlive=true;}
        owned=current;
        try{
            Notification n=notification(current);
            if(Build.VERSION.SDK_INT>=29)startForeground(NOTICE,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);else startForeground(NOTICE,n);
            PowerManager pm=getSystemService(PowerManager.class);wake=pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"MandarinLab:RadioGeneration");wake.setReferenceCounted(false);wake.acquire(LIMIT_MS);
        }catch(RuntimeException e){complete(this,current,null,"TUTOR_RADIO_FOREGROUND_UNAVAILABLE");finishOwned(startId);return START_NOT_STICKY;}
        deadline=()->{current.transport.cancel();complete(this,current,null,"TUTOR_RADIO_TIMEOUT");finishOwned(startId);};
        main.postDelayed(deadline,LIMIT_MS);
        worker=Executors.newSingleThreadExecutor();
        worker.execute(()->{
            PlanInferenceHttp.Reply reply=null;String code="TUTOR_RADIO_FAILED";
            try{reply=current.transport.radioSearch(current.session,true,true,current.raw,current.models);}catch(Exception e){code=safeCode(e);}
            complete(this,current,reply,code);
            main.post(()->finishOwned(startId));
        });
        return START_NOT_STICKY;
    }
    private void finishOwned(int startId){
        if(deadline!=null){main.removeCallbacks(deadline);deadline=null;}
        if(wake!=null){if(wake.isHeld())wake.release();wake=null;}
        stopForeground(STOP_FOREGROUND_REMOVE);stopSelfResult(startId);
    }
    @Override public void onDestroy(){
        if(owned!=null){owned.transport.cancel();complete(this,owned,null,"TUTOR_RADIO_INTERRUPTED");}
        if(deadline!=null)main.removeCallbacks(deadline);
        if(wake!=null&&wake.isHeld())wake.release();
        if(worker!=null)worker.shutdownNow();
        synchronized(RadioBackgroundService.class){serviceAlive=false;}
        super.onDestroy();
    }
    @Override public android.os.IBinder onBind(Intent intent){return null;}
}
