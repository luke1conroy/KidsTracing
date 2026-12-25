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
    PlanSignInController(Context context){this.context=context.getApplicationContext();}
    synchronized void begin(Observer observer)throws IOException{
        if(closed||listener!=null||session!=null)throw new IOException("Sign-in unavailable");
        // Fresh registration per controller until persistent host/client binding is implemented.
        PlanCallbackListener attempt=new PlanCallbackListener("urn:uuid:"+UUID.randomUUID(),null);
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
                        if(!closed&&ticket==generation){listener=null;observer.changed("failed");}
                    }
                }finally{try{attempt.close();}catch(IOException ignored){}}
            });
        }catch(RuntimeException e){
            listener=null;generation++;attempt.close();throw new IOException("Browser unavailable");
        }
    }
    synchronized String status(){return session!=null?"verified":listener!=null?"pending":"disconnected";}
    synchronized void cancel(){
        generation++;session=null;
        if(listener!=null){try{listener.close();}catch(IOException ignored){}listener=null;}
    }
    @Override public synchronized void close(){closed=true;cancel();worker.shutdownNow();}
}
