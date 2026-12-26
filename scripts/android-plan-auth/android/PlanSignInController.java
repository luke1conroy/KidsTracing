package mandarin.auth;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Native lifecycle foundation. Not exposed to JavaScript; no inference or persistent tokens. */
final class PlanSignInController implements AutoCloseable {
    interface Observer { void changed(String status); }
    private final Context context;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private PlanCallbackListener listener;
    private PlanTokenValidation.Session session;
    private long generation;
    private boolean closed;
    private boolean failed;
    private boolean discovering;
    interface ModelsObserver { void complete(java.util.Set<String> models); void failed(); }
    private final String hostId;
    PlanSignInController(Context context){
        this.context=context.getApplicationContext();
        android.content.SharedPreferences prefs=this.context.getSharedPreferences("mandarin-plan-installation",Context.MODE_PRIVATE);
        String id=prefs.getString("host-id",null);
        if(id==null||!id.matches("urn:uuid:[0-9a-f-]{36}")){
            id="urn:uuid:"+UUID.randomUUID();
            if(!prefs.edit().putString("host-id",id).commit())throw new IllegalStateException("Installation identity unavailable");
        }
        hostId=id;
    }
    synchronized void begin(Observer observer)throws IOException{
        if(closed||listener!=null||session!=null)throw new IOException("Sign-in unavailable");
        // Stable installation identity; issued client binding remains a separate gate.
        failed=false;
        PlanCallbackListener attempt=new PlanCallbackListener(hostId,null);
        long ticket=++generation;
        listener=attempt;
        try{
            Intent intent=new Intent(Intent.ACTION_VIEW,Uri.parse(attempt.authorizationUrl()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            worker.execute(()->{
                try{
                    PlanAuthorization.Exchange exchange=attempt.awaitCallback();
                    synchronized(this){if(closed||ticket!=generation)return;}
                    PlanTokenValidation.Session verified=new PlanTokenClient().complete(exchange,null);
                    synchronized(this){
                        if(closed||ticket!=generation)return;
                        session=verified;listener=null;
                        observer.changed("verified");
                    }
                }catch(Exception e){
                    synchronized(this){
                        if(!closed&&ticket==generation){listener=null;failed=true;observer.changed("failed");}
                    }
                }finally{try{attempt.close();}catch(IOException ignored){}}
            });
        }catch(RuntimeException e){
            listener=null;failed=true;generation++;attempt.close();throw new IOException("Browser unavailable");
        }
    }
    synchronized String status(){
        if(session!=null&&session.expiresAt<=java.time.Instant.now().getEpochSecond()){session=null;failed=true;}
        return session!=null?"verified":listener!=null?"pending":failed?"failed":"disconnected";
    }
    synchronized void discover(ModelsObserver observer)throws IOException{
        if(closed||discovering||!"verified".equals(status()))throw new IOException("Sign in first");
        final long ticket=generation;
        final PlanTokenValidation.Session current=session;
        discovering=true;
        worker.execute(()->{
            java.util.Set<String> result=null;
            try{result=new PlanInferenceHttp(url->(javax.net.ssl.HttpsURLConnection)url.openConnection()).models(current,true);}catch(Exception ignored){}
            synchronized(this){
                discovering=false;
                if(closed||ticket!=generation||current!=session||!"verified".equals(status())||result==null)observer.failed();
                else observer.complete(result);
            }
        });
    }
    synchronized void cancel(){
        generation++;session=null;failed=false;
        if(listener!=null){try{listener.close();}catch(IOException ignored){}listener=null;}
    }
    @Override public synchronized void close(){closed=true;cancel();worker.shutdownNow();}
}
