package __PACKAGE__;

import android.Manifest;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.k2fsa.sherpa.onnx.*;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** In-process bilingual ASR; no speech service, files, network or background microphone. */
@CapacitorPlugin(name = "LocalBilingualSpeech", permissions = {
    @Permission(alias="microphone", strings={Manifest.permission.RECORD_AUDIO})
})
public final class LocalBilingualSpeechPlugin extends Plugin {
    private static final String DIR="bilingual-asr/";
    private static final int RATE=16000, CHUNK=1600, MAX_SECONDS=30;
    private static final String[] ASSETS={"encoder-epoch-99-avg-1.int8.onnx","decoder-epoch-99-avg-1.onnx","joiner-epoch-99-avg-1.int8.onnx","tokens.txt"};
    private final Handler main=new Handler(Looper.getMainLooper());
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private OnlineRecognizer recognizer; // Worker only
    private Session active; // Main thread only
    private boolean destroyed;
    private static final class Session {
        final PluginCall call;
        volatile boolean cancelled, stop;
        Session(PluginCall call){ this.call=call; }
    }

    private boolean assetsPresent(){
        try{
            String[] files=getContext().getAssets().list("bilingual-asr");
            return files!=null && Arrays.asList(files).containsAll(Arrays.asList(ASSETS));
        }catch(Exception e){return false;}
    }
    private OnlineRecognizer ensure(){
        if(recognizer!=null)return recognizer;
        if(!assetsPresent())throw new IllegalStateException("missing local model");
        OnlineTransducerModelConfig transducer=new OnlineTransducerModelConfig();
        transducer.setEncoder(DIR+ASSETS[0]); transducer.setDecoder(DIR+ASSETS[1]); transducer.setJoiner(DIR+ASSETS[2]);
        OnlineModelConfig model=new OnlineModelConfig();
        model.setTransducer(transducer); model.setTokens(DIR+ASSETS[3]); model.setNumThreads(3); model.setModelType("zipformer"); model.setProvider("cpu");model.setDebug(false);
        EndpointConfig endpoints=new EndpointConfig();
        // Wait for a hesitant learner, but finish naturally after speech.
        endpoints.setRule1(new EndpointRule(false,8.0f,0.0f));
        endpoints.setRule2(new EndpointRule(true,1.35f,0.0f));
        endpoints.setRule3(new EndpointRule(false,0.0f,(float)MAX_SECONDS));
        OnlineRecognizerConfig config=new OnlineRecognizerConfig();
        config.setModelConfig(model);config.setEndpointConfig(endpoints);config.setEnableEndpoint(true);config.setDecodingMethod("greedy_search");
        recognizer=new OnlineRecognizer(getContext().getAssets(),config);
        return recognizer;
    }
    @PluginMethod public void available(PluginCall call){
        main.post(()->{JSObject o=new JSObject();o.put("available",!destroyed&&assetsPresent());call.resolve(o);});
    }
    @PluginMethod public void prepare(PluginCall call){
        main.post(()->{
            if(destroyed||active!=null){call.reject("Local speech is busy.");return;}
            Session s=new Session(call);active=s;
            worker.execute(()->{
                try{
                    if(!s.cancelled)ensure();
                    main.post(()->finish(s,"",null));
                }catch(Exception|LinkageError e){main.post(()->finish(s,null,"Bundled Chinese and English recognition could not load."));}
            });
        });
    }
    @PluginMethod public void listen(PluginCall call){
        main.post(()->{
            if(destroyed||active!=null){call.reject("Microphone busy or unavailable.");return;}
            if(getPermissionState("microphone")!=PermissionState.GRANTED){call.reject("Microphone permission is required.");return;}
            Session s=new Session(call);active=s;worker.execute(()->capture(s));
        });
    }

    @SuppressWarnings("MissingPermission")
    private void capture(Session s){
        AudioRecord mic=null;OnlineStream stream=null;
        String text="",error=null;
        try{
            if(s.cancelled)return;
            OnlineRecognizer engine=ensure();
            if(s.cancelled)return;
            stream=engine.createStream("");
            int min=AudioRecord.getMinBufferSize(RATE,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
            if(min<=0)throw new IllegalStateException("Invalid audio buffer");
            mic=new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,RATE,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT,Math.max(min*2,CHUNK*4));
            if(mic.getState()!=AudioRecord.STATE_INITIALIZED)throw new IllegalStateException("microphone unavailable");
            if(s.cancelled)return;
            mic.startRecording();
            if(mic.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)throw new IllegalStateException("microphone not recording");
            short[] pcm=new short[CHUNK]; long started=SystemClock.elapsedRealtime();
            int samples=0;
            while(!s.cancelled&&!s.stop&&samples<RATE*MAX_SECONDS&&SystemClock.elapsedRealtime()-started<(MAX_SECONDS+3)*1000L){
                int n=mic.read(pcm,0,pcm.length);
                if(n<0)throw new IllegalStateException("microphone read failure");
                if(n==0){Thread.sleep(10);continue;}
                samples+=n;
                float[] waveform=new float[n];
                for(int i=0;i<n;i++)waveform[i]=pcm[i]/32768.0f;
                stream.acceptWaveform(waveform,RATE);
                while(!s.cancelled&&engine.isReady(stream))engine.decode(stream);
                if(s.cancelled)break;
                if(engine.isEndpoint(stream))break;
            }
            if(!s.cancelled){
                // Stop mic before final decoding; no recording while tutor speaks.
                mic.stop();
                stream.acceptWaveform(new float[RATE/2],RATE);
                stream.inputFinished();
                while(!s.cancelled&&engine.isReady(stream))engine.decode(stream);
                if(!s.cancelled)text=engine.getResult(stream).getText().trim();
                if(text.length()>2000){text="";error="Speech was too long. Try a shorter sentence.";}
            }
        }catch(Exception|LinkageError e){error="Local speech recognition could not finish. Check microphone permission and try again.";}
        finally{
            if(mic!=null){try{mic.stop();}catch(Exception ignored){}mic.release();}
            if(stream!=null)stream.release();
            final String result=text,problem=error;
            main.post(()->finish(s,result,problem));
        }
    }
    private void finish(Session s,String text,String error){
        if(active!=s)return;
        active=null;
        if(s.cancelled){s.call.reject("Recognition cancelled.");return;}
        if(error!=null){s.call.reject(error);return;}
        JSObject result=new JSObject();result.put("transcript",text);s.call.resolve(result);
    }
    private void cancelActive(){
        Session s=active;
        if(s!=null){s.cancelled=true;active=null;s.call.reject("Recognition cancelled.");}
    }
    @PluginMethod public void stop(PluginCall call){main.post(()->{if(active!=null)active.stop=true;call.resolve();});}
    @PluginMethod public void cancel(PluginCall call){main.post(()->{cancelActive();call.resolve();});}
    @Override protected void handleOnPause(){main.post(this::cancelActive);}
    @Override protected void handleOnDestroy(){main.post(()->{destroyed=true;cancelActive();worker.execute(()->{if(recognizer!=null){recognizer.release();recognizer=null;}});worker.shutdown();});}
}
