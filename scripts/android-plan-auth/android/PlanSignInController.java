package mandarin.auth;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Native lifecycle for explicitly authorized plan requests; no persistent tokens. */
final class PlanSignInController implements AutoCloseable {
    interface Observer { void changed(String status); }
    private final Context context;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private PlanCallbackListener listener;
    private PlanTokenValidation.Session session;
    private long generation;
    private boolean closed;
    private boolean failed;
    private String detail="IDLE";
    // Retain the issued client for explicit reauthorization of this registration.
    private String retryClientId,expectedSubject;
    private boolean discovering;
    private boolean responding;
    private java.util.Set<String> availableModels=java.util.Set.of();
    interface ReplyObserver { void complete(String text); void failed(); }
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
        failed=false;detail="WAITING_CALLBACK";
        PlanCallbackListener attempt=new PlanCallbackListener(hostId,retryClientId);
        long ticket=++generation;
        listener=attempt;
        try{
            Intent intent=new Intent(Intent.ACTION_VIEW,Uri.parse(attempt.authorizationUrl()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            worker.execute(()->{
                try{
                    PlanAuthorization.Exchange exchange=attempt.awaitCallback();
                    String expected;
                    synchronized(this){if(closed||ticket!=generation)return;retryClientId=exchange.clientId;expected=expectedSubject;detail="EXCHANGING_TOKEN";}
                    PlanTokenValidation.Session verified=new PlanTokenClient().complete(exchange,expected);
                    synchronized(this){
                        if(closed||ticket!=generation)return;
                        session=verified;expectedSubject=verified.subject;availableModels=java.util.Set.of();listener=null;detail="VERIFIED";
                        observer.changed("verified");
                    }
                }catch(Exception e){
                    synchronized(this){
                        if(!closed&&ticket==generation){listener=null;failed=true;detail=PlanAuthFailure.safeCode(e, "WAITING_CALLBACK".equals(detail)?"CALLBACK_FAILED_OR_EXPIRED":"TOKEN_OR_IDENTITY_FAILED");observer.changed("failed");}
                    }
                }finally{try{attempt.close();}catch(IOException ignored){}}
            });
        }catch(RuntimeException e){
            listener=null;failed=true;detail="BROWSER_UNAVAILABLE";generation++;attempt.close();throw new IOException("Browser unavailable");
        }
    }
    synchronized String status(){
        if(session!=null&&session.expiresAt<=java.time.Instant.now().getEpochSecond()){session=null;availableModels=java.util.Set.of();failed=true;detail="SESSION_EXPIRED";}
        return session!=null?"verified":listener!=null?"pending":failed?"failed":"disconnected";
    }
    synchronized String detail(){return detail;}
    synchronized boolean hasRegistration(){return retryClientId!=null;}
    synchronized void discover(ModelsObserver observer)throws IOException{
        if(closed||discovering||responding||!"verified".equals(status()))throw new IOException("Sign in first");
        final long ticket=generation;
        final PlanTokenValidation.Session current=session;
        discovering=true;availableModels=java.util.Set.of();
        worker.execute(()->{
            java.util.Set<String> result=null;
            try{result=new PlanInferenceHttp(url->(javax.net.ssl.HttpsURLConnection)url.openConnection()).models(current,true);}catch(Exception ignored){}
            synchronized(this){
                discovering=false;
                if(closed||ticket!=generation||current!=session||!"verified".equals(status())||result==null)observer.failed();
                else {availableModels=java.util.Set.copyOf(result);observer.complete(availableModels);}
            }
        });
    }
    synchronized void respond(String raw, boolean consent, boolean creditsProtected, ReplyObserver observer)throws IOException{
        if(closed||discovering||responding||!consent||!creditsProtected||!"verified".equals(status())||availableModels.isEmpty())throw new IOException("Verified session, Instant discovery and credit acknowledgement required");
        final long ticket=generation;
        final PlanTokenValidation.Session current=session;
        final java.util.Set<String> models=availableModels;
        responding=true;
        worker.execute(()->{
            String result=null;
            try{result=new PlanInferenceHttp(url->(javax.net.ssl.HttpsURLConnection)url.openConnection()).respond(current,true,raw,models);}catch(Exception ignored){}
            synchronized(this){
                responding=false;
                if(closed||ticket!=generation||current!=session||!"verified".equals(status())||result==null)observer.failed();
                else observer.complete(result);
            }
        });
    }
    synchronized void cancel(){
        generation++;session=null;availableModels=java.util.Set.of();failed=false;detail="IDLE";
        if(listener!=null){try{listener.close();}catch(IOException ignored){}listener=null;}
    }
    synchronized void clearRegistration(){cancel();retryClientId=null;expectedSubject=null;}
    @Override public synchronized void close(){closed=true;cancel();worker.shutdownNow();}
}
