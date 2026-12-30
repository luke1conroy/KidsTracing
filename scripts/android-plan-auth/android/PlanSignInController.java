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
    private PlanAuthorization.Exchange pendingExchange;
    private boolean exchanging,probing;
    private long generation;
    private boolean closed;
    private boolean failed;
    private String detail="IDLE";
    // Retain the issued client for explicit reauthorization of this registration.
    private String retryClientId,expectedSubject;
    private boolean discovering;
    private boolean solAvailable;
    private boolean responding;
    private java.util.Set<String> availableModels=java.util.Set.of();
    interface ReplyObserver { void complete(PlanInferenceHttp.Reply reply); void failed(String code); }
    interface ModelsObserver { void complete(PlanInferenceHttp.Catalogue catalogue); void failed(); }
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
        if(closed||listener!=null||pendingExchange!=null||exchanging||probing||session!=null)throw new IOException("Sign-in unavailable");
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
                    synchronized(this){
                        if(closed||ticket!=generation)return;
                        retryClientId=exchange.clientId;pendingExchange=exchange;listener=null;detail="CALLBACK_RECEIVED";
                        observer.changed("pending");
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
    /** Exchange only when the user explicitly returns to the foreground app. */
    synchronized void finish(Observer observer)throws IOException{
        if(closed||pendingExchange==null||exchanging||!"pending".equals(status()))throw new IOException("No pending callback");
        PlanAuthorization.Exchange exchange=pendingExchange;
        pendingExchange=null;
        long ticket=generation;
        String expected=expectedSubject;
        exchanging=true;detail="EXCHANGING_TOKEN";
        worker.execute(()->{
            try{
                PlanTokenValidation.Session verified=new PlanTokenClient().complete(exchange,expected);
                synchronized(this){
                    if(closed||ticket!=generation)return;
                    exchanging=false;session=verified;expectedSubject=verified.subject;availableModels=java.util.Set.of();solAvailable=false;detail="VERIFIED";
                    observer.changed("verified");
                }
            }catch(Exception e){
                synchronized(this){
                    if(!closed&&ticket==generation){exchanging=false;failed=true;detail=PlanAuthFailure.safeCode(e,"TOKEN_OR_IDENTITY_FAILED");observer.changed("failed");}
                }
            }
        });
    }
    interface ProbeObserver { void complete(String code); }
    synchronized void probe(ProbeObserver observer)throws IOException{
        if(closed||probing||listener!=null||pendingExchange!=null||exchanging||discovering||responding)throw new IOException("Sign-in busy");
        probing=true;
        worker.execute(()->{
            String result="NETWORK_OK";
            try{new PlanTokenHttp().keys();}catch(Exception e){result=PlanAuthFailure.safeCode(e,"NETWORK_UNAVAILABLE");}
            synchronized(this){probing=false;if(!closed)observer.complete(result);}
        });
    }
    synchronized String status(){
        if(pendingExchange!=null&&pendingExchange.expired()){pendingExchange=null;failed=true;detail="TOKEN_CODE_EXPIRED";}
        if(session!=null&&session.expiresAt<=java.time.Instant.now().getEpochSecond()){session=null;availableModels=java.util.Set.of();solAvailable=false;failed=true;detail="SESSION_EXPIRED";}
        return session!=null?"verified":(listener!=null||pendingExchange!=null||exchanging)?"pending":failed?"failed":"disconnected";
    }
    synchronized String detail(){return detail;}
    synchronized boolean hasRegistration(){return retryClientId!=null;}
    synchronized void discover(ModelsObserver observer)throws IOException{
        if(closed||discovering||responding||RadioBackgroundService.running(context)||!"verified".equals(status()))throw new IOException("Sign in first");
        final long ticket=generation;
        final PlanTokenValidation.Session current=session;
        discovering=true;availableModels=java.util.Set.of();solAvailable=false;
        worker.execute(()->{
            PlanInferenceHttp.Catalogue result=null;
            try{result=new PlanInferenceHttp(url->(javax.net.ssl.HttpsURLConnection)url.openConnection()).accountCatalogue(current,true);}catch(Exception ignored){}
            synchronized(this){
                discovering=false;
                if(closed||ticket!=generation||current!=session||!"verified".equals(status())||result==null)observer.failed();
                else {availableModels=result.instant;solAvailable=result.visible.containsKey(PlanInferenceHttp.SOL)&&result.instant.isEmpty();observer.complete(result);}
            }
        });
    }
    synchronized void selectSol(boolean consent)throws IOException{
        if(closed||discovering||responding||RadioBackgroundService.running(context)||!consent||!"verified".equals(status())||!solAvailable||
           (!availableModels.isEmpty()&&!availableModels.equals(java.util.Set.of(PlanInferenceHttp.SOL))))
            throw new IOException("Explicit Sol selection and verified catalogue required");
        availableModels=java.util.Set.of(PlanInferenceHttp.SOL);
    }
    synchronized void respond(String raw, boolean consent, boolean creditsProtected, ReplyObserver observer)throws IOException{respond(raw,consent,creditsProtected,false,observer);}
    synchronized void respond(String raw, boolean consent, boolean creditsProtected,boolean search, ReplyObserver observer)throws IOException{
        if(closed||discovering||responding||RadioBackgroundService.running(context)||!consent||!creditsProtected||!"verified".equals(status())||availableModels.isEmpty())throw new IOException("Verified session, eligible model selection and credit acknowledgement required");
        final long ticket=generation;
        final PlanTokenValidation.Session current=session;
        final java.util.Set<String> models=availableModels;
        responding=true;
        worker.execute(()->{
            PlanInferenceHttp.Reply result=null;String diagnostic="TUTOR_CONNECTION";
            try{PlanInferenceHttp transport=new PlanInferenceHttp(url->(javax.net.ssl.HttpsURLConnection)url.openConnection());result=search?transport.radioSearch(current,true,true,raw,models):transport.respondWithUsage(current,true,raw,models);}catch(Exception e){diagnostic=PlanInferenceHttp.safeCode(e);}
            synchronized(this){
                responding=false;
                if(closed||ticket!=generation||current!=session||!"verified".equals(status()))observer.failed("TUTOR_CONSENT_OR_SESSION");
                else if(result==null)observer.failed(diagnostic);
                else observer.complete(result);
            }
        });
    }
    synchronized String startRadio(String profile,String raw,boolean consent,boolean creditsProtected)throws IOException{
        if(closed||discovering||responding||!consent||!creditsProtected||!"verified".equals(status())||availableModels.isEmpty())throw new IOException("Verified session and explicit credit acknowledgement required");
        return RadioBackgroundService.start(context,profile,raw,session,availableModels);
    }
    synchronized void cancel(){RadioBackgroundService.cancelAll(context);cancelSession();}
    private synchronized void cancelSession(){
        generation++;session=null;pendingExchange=null;exchanging=false;availableModels=java.util.Set.of();solAvailable=false;failed=false;detail="IDLE";
        if(listener!=null){try{listener.close();}catch(IOException ignored){}listener=null;}
    }
    synchronized void clearRegistration(){cancel();retryClientId=null;expectedSubject=null;}
    @Override public synchronized void close(){closed=true;cancelSession();worker.shutdownNow();}
}
