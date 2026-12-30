package mandarin.auth;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Process-scoped controller. Session material stays native and encrypted at rest. */
final class PlanSignInController implements AutoCloseable {
    interface Observer { void changed(String status); }
    private final Context context;
    private static PlanSignInController instance;
    static synchronized PlanSignInController get(Context context){
        if(instance==null)instance=new PlanSignInController(context);
        return instance;
    }
    private final PlanCredentialVault vault;
    private boolean refreshing,refreshFailed,signingOut;
    private long lastRefreshAttempt;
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
    private PlanSignInController(Context context){
        this.context=context.getApplicationContext();
        vault=new PlanCredentialVault(this.context);
        String installation=null;
        try{installation=installationId(this.context);}catch(Exception ignored){}
        hostId=installation;
        if(hostId==null){failed=true;detail="SESSION_STORAGE_INVALID";return;}
        byte[] raw=null;
        try{
            raw=vault.load();
            if(raw!=null){
                PlanSessionRecord stored=PlanSessionRecord.decodeAuthenticated(raw,hostId);
                retryClientId=stored.clientId;expectedSubject=stored.subject;session=stored.session;
                if(session!=null)detail="SESSION_RESTORED";
            }
        }catch(Exception e){
            session=null;retryClientId=null;expectedSubject=null;failed=true;detail="SESSION_STORAGE_INVALID";
            try{vault.clear();}catch(IOException ignored){}
        }finally{if(raw!=null)java.util.Arrays.fill(raw,(byte)0);}
    }
    private static String installationId(Context context){
        // The host identity must survive in-place updates but must not be copied
        // to a different device by Android backup or learner-progress export.
        android.util.AtomicFile file=new android.util.AtomicFile(new java.io.File(context.getNoBackupFilesDir(),"mandarin-plan-host.v1"));
        java.io.File base=file.getBaseFile();
        if(base.exists()||new java.io.File(base.getPath()+".bak").exists()){
            try(java.io.InputStream in=file.openRead()){
                byte[] raw=new byte[45];
                int n=0,r;while(n<raw.length&&(r=in.read(raw,n,raw.length-n))!=-1)n+=r;
                String id=new String(raw,0,n,java.nio.charset.StandardCharsets.US_ASCII);
                if(n==45&&in.read()==-1&&id.matches("urn:uuid:[0-9a-f-]{36}"))return id;
                throw new IOException("Invalid host identity");
            }catch(IOException e){throw new IllegalStateException("Installation identity unavailable");}
        }
        String id="urn:uuid:"+UUID.randomUUID();
        java.io.FileOutputStream out=null;
        try{
            out=file.startWrite();out.write(id.getBytes(java.nio.charset.StandardCharsets.US_ASCII));file.finishWrite(out);out=null;
            try(java.io.InputStream in=file.openRead()){
                byte[] recorded=new byte[45];
                int n=0,r;while(n<recorded.length&&(r=in.read(recorded,n,recorded.length-n))!=-1)n+=r;
                if(n!=45||in.read()!=-1||!id.equals(new String(recorded,java.nio.charset.StandardCharsets.US_ASCII)))throw new IOException("Host write unconfirmed");
            }
            return id;
        }catch(IOException e){if(out!=null)file.failWrite(out);throw new IllegalStateException("Installation identity unavailable");}
    }
    private void save(PlanTokenValidation.Session value)throws IOException{
        if(retryClientId==null){vault.clear();return;}
        byte[] raw=new PlanSessionRecord(hostId,retryClientId,expectedSubject,value).encode();
        try{vault.save(raw);}finally{java.util.Arrays.fill(raw,(byte)0);}
    }
    // Fail closed on storage errors. Deleting the Keystore alias makes any
    // residual ciphertext unusable even if Android cannot remove the file.
    private boolean eraseTokens(){
        try{vault.clear();}
        catch(IOException e){return false;}
        // Old ciphertext cannot be decrypted after alias deletion. Retain the
        // registration identity only if a fresh protected record can be written.
        if(retryClientId!=null)try{save(null);}catch(Exception ignored){}
        return true;
    }
    private static void notifyObserver(Observer observer,String value){try{observer.changed(value);}catch(RuntimeException ignored){}}
    synchronized void begin(Observer observer)throws IOException{
        if(closed||hostId==null||"SIGNOUT_STORAGE_FAILED".equals(detail)||listener!=null||pendingExchange!=null||exchanging||probing||refreshing||signingOut||session!=null)throw new IOException("Sign-in unavailable");
        // Stable installation identity; issued client binding remains a separate gate.
        failed=false;refreshFailed=false;detail="WAITING_CALLBACK";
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
                        notifyObserver(observer,"pending");
                    }
                }catch(Exception e){
                    synchronized(this){
                        if(!closed&&ticket==generation){listener=null;failed=true;detail=PlanAuthFailure.safeCode(e, "WAITING_CALLBACK".equals(detail)?"CALLBACK_FAILED_OR_EXPIRED":"TOKEN_OR_IDENTITY_FAILED");notifyObserver(observer,"failed");}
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
                boolean discard=false;
                synchronized(this){
                    if(closed||ticket!=generation)discard=true;
                    else{
                        exchanging=false;expectedSubject=verified.subject;
                        try{
                            save(verified);
                            session=verified;refreshFailed=false;failed=false;availableModels=java.util.Set.of();solAvailable=false;detail="VERIFIED";
                            notifyObserver(observer,"verified");
                        }catch(Exception e){
                            session=null;failed=true;detail="SESSION_STORAGE_FAILED";eraseTokens();discard=true;notifyObserver(observer,"failed");
                        }
                    }
                }
                if(discard)revokeOnce(verified);
            }catch(Exception e){
                synchronized(this){
                    if(!closed&&ticket==generation){exchanging=false;failed=true;detail=PlanAuthFailure.safeCode(e,"TOKEN_OR_IDENTITY_FAILED");notifyObserver(observer,"failed");}
                }
            }
        });
    }
    interface ProbeObserver { void complete(String code); }
    synchronized void probe(ProbeObserver observer)throws IOException{
        if(closed||probing||listener!=null||pendingExchange!=null||exchanging||refreshing||signingOut||discovering||responding)throw new IOException("Sign-in busy");
        probing=true;
        worker.execute(()->{
            String result="NETWORK_OK";
            try{new PlanTokenHttp().keys();}catch(Exception e){result=PlanAuthFailure.safeCode(e,"NETWORK_UNAVAILABLE");}
            synchronized(this){probing=false;if(!closed)observer.complete(result);}
        });
    }
    synchronized String status(){
        if(pendingExchange!=null&&pendingExchange.expired()){pendingExchange=null;failed=true;detail="TOKEN_CODE_EXPIRED";}
        if(refreshing||signingOut||listener!=null||pendingExchange!=null||exchanging)return "pending";
        if(session!=null){
            if(refreshFailed)return "failed";
            if(session.expiresAt<=java.time.Instant.now().getEpochSecond()){
                detail="SESSION_EXPIRED";return "failed";
            }
            return "verified";
        }
        return failed?"failed":"disconnected";
    }
    synchronized boolean hasSavedSession(){return session!=null;}
    /** Called only by foreground UI status polling. At most one renewal per token set;
     * a failed attempt is explicitly retryable. Never retry a model request. */
    synchronized void refreshIfDue(){
        if(session==null||refreshFailed||!PlanTokenValidation.renewalDue(session,java.time.Instant.now().getEpochSecond())||
           System.nanoTime()-lastRefreshAttempt<60_000_000_000L&&lastRefreshAttempt!=0)return;
        if(!closed&&!refreshing&&!signingOut&&!probing&&!discovering&&!responding&&!exchanging&&listener==null&&pendingExchange==null&&!RadioBackgroundService.running(context))
            startRefresh();
    }
    synchronized void retrySession()throws IOException{
        if(closed||session==null||(!refreshFailed&&session.expiresAt>java.time.Instant.now().getEpochSecond())||refreshing||signingOut||probing||discovering||responding||
           exchanging||listener!=null||pendingExchange!=null||RadioBackgroundService.running(context))
            throw new IOException("Saved session renewal unavailable");
        if(java.time.Instant.now().getEpochSecond()<session.earliestRefreshAt)throw new IOException("Renewal not yet available");
        startRefresh();
    }
    private void startRefresh(){
        final PlanTokenValidation.Session prior=session;
        final long ticket=generation;
        refreshing=true;refreshFailed=false;detail="REFRESHING_SESSION";lastRefreshAttempt=System.nanoTime();
        worker.execute(()->{
            PlanTokenValidation.Session next=null;String error="SESSION_REFRESH_UNCONFIRMED";
            try{next=new PlanTokenClient().refresh(prior);}
            catch(Exception e){error=PlanAuthFailure.safeCode(e,error);}
            PlanTokenValidation.Session discard=null;
            synchronized(this){
                if(closed||ticket!=generation||prior!=session){discard=next;}
                else{
                    refreshing=false;
                    if(next!=null){
                        try{save(next);session=next;failed=false;refreshFailed=false;detail="SESSION_RENEWED";}
                        catch(Exception e){discard=next;session=null;availableModels=java.util.Set.of();solAvailable=false;failed=true;detail="SESSION_STORAGE_FAILED";eraseTokens();}
                    }else if(PlanTokenHttp.terminalRefresh(error)){
                        session=null;availableModels=java.util.Set.of();solAvailable=false;failed=true;detail="SESSION_REAUTH_REQUIRED";
                        if(!eraseTokens())detail="SESSION_STORAGE_FAILED";
                    }else{
                        // A temporary network error is not proof of revocation.
                        // Preserve the encrypted record; pause requests until explicit retry.
                        refreshFailed=true;failed=true;detail="SESSION_REFRESH_UNCONFIRMED";
                    }
                }
            }
            if(discard!=null)revokeOnce(discard);
        });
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
    /** Explicit sign-out; never triggered by Android activity recreation or process exit. */
    synchronized void cancel(Observer observer){signOut(false,observer);}
    synchronized void clearRegistration(Observer observer){signOut(true,observer);}
    private void signOut(boolean forget,Observer observer){
        if(signingOut){notifyObserver(observer,status());return;}
        RadioBackgroundService.cancelAll(context);
        final PlanTokenValidation.Session prior=session;
        final boolean pendingRenewalOrCode=refreshing||exchanging;
        resetVolatile();
        if(forget){retryClientId=null;expectedSubject=null;}
        boolean localRemoved=eraseTokens();
        final long ticket=generation;
        if(prior==null){detail=!localRemoved?"SIGNOUT_STORAGE_FAILED":pendingRenewalOrCode?"SIGNOUT_REMOTE_UNCONFIRMED":"IDLE";failed=!localRemoved;notifyObserver(observer,status());return;}
        signingOut=true;detail="SIGNING_OUT";
        worker.execute(()->{
            boolean revoked=revokeOnce(prior);
            synchronized(this){
                if(ticket!=generation)return;
                signingOut=false;failed=!localRemoved;
                detail=!localRemoved?"SIGNOUT_STORAGE_FAILED":revoked&&!pendingRenewalOrCode?"SIGNED_OUT":"SIGNOUT_REMOTE_UNCONFIRMED";
                notifyObserver(observer,status());
            }
        });
    }
    private boolean revokeOnce(PlanTokenValidation.Session prior){
        try{new PlanTokenClient().revoke(prior);return true;}
        catch(Exception e){
            String c=PlanAuthFailure.safeCode(e,"REVOKE_CONNECTION");
            // A single bounded retry of revocation (not inference) on transient
            // network/5xx errors, then local logout remains final.
            if(c.startsWith("REVOKE_HTTP_")&&!c.startsWith("REVOKE_HTTP_5"))return false;
            try{Thread.sleep(1000);new PlanTokenClient().revoke(prior);return true;}
            catch(Exception ignored){return false;}
        }
    }
    private void resetVolatile(){
        generation++;session=null;pendingExchange=null;exchanging=false;refreshing=false;refreshFailed=false;availableModels=java.util.Set.of();solAvailable=false;failed=false;detail="IDLE";
        if(listener!=null){try{listener.close();}catch(IOException ignored){}listener=null;}
    }
    @Override public synchronized void close(){closed=true;resetVolatile();worker.shutdownNow();}
}
