package __PACKAGE__;

import android.media.MediaPlayer;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.k2fsa.sherpa.onnx.*;
import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/** Experimental in-process offline synthesis. Never sends lesson text over a network. */
@CapacitorPlugin(name = "LocalKokoroVoice")
public class LocalKokoroVoicePlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicInteger generation = new AtomicInteger();
    private OfflineTts tts; // worker thread only
    private PluginCall pending; // main thread only
    private MediaPlayer player;
    private File playingFile;
    private boolean destroyed;
    private final Runnable timeout = () -> cancel("Local Kokoro timed out.");
    private static final String DIR = "kokoro-zh/";

    private OfflineTts ensureModel() {
        if (tts != null) return tts;
        OfflineTtsKokoroModelConfig kokoro = new OfflineTtsKokoroModelConfig();
        kokoro.setModel(DIR + "model.onnx");
        kokoro.setVoices(DIR + "voices.bin");
        kokoro.setTokens(DIR + "tokens.txt");
        kokoro.setLexicon(DIR + "lexicon-us-en.txt," + DIR + "lexicon-zh.txt");
        OfflineTtsModelConfig model = new OfflineTtsModelConfig();
        model.setKokoro(kokoro); model.setNumThreads(3); model.setDebug(false); model.setProvider("cpu");
        OfflineTtsConfig config = new OfflineTtsConfig();
        config.setModel(model); config.setMaxNumSentences(1);
        config.setRuleFsts(DIR + "phone-zh.fst," + DIR + "date-zh.fst," + DIR + "number-zh.fst");
        tts = new OfflineTts(getContext().getAssets(), config);
        if (tts.numSpeakers() < 103 || tts.sampleRate() != 24000) {
            tts.release(); tts = null; throw new IllegalStateException("Unexpected Mandarin model");
        }
        return tts;
    }

    private void clearPlayback() {
        if (player != null) { player.release(); player = null; }
        if (playingFile != null) { playingFile.delete(); playingFile = null; }
    }
    private void cancel(String reason) {
        generation.incrementAndGet(); main.removeCallbacks(timeout); clearPlayback();
        PluginCall old=pending; pending=null;
        if (old!=null) old.reject(reason);
    }
    private boolean current(int ticket) { return !destroyed && generation.get()==ticket && pending!=null; }
    private void resolve(int ticket, JSObject result) {
        if(!current(ticket)) return;
        main.removeCallbacks(timeout); clearPlayback(); PluginCall call=pending; pending=null; call.resolve(result);
    }
    private void reject(int ticket, String reason) { if(current(ticket)) cancel(reason); }
    private boolean begin(PluginCall call) {
        if(destroyed || pending!=null) { call.reject("Local Kokoro is busy or unavailable."); return false; }
        pending=call; main.postDelayed(timeout,90000); return true;
    }

    @PluginMethod public void check(PluginCall call) {
        main.post(() -> {
            if(!begin(call)) return;
            int ticket=generation.incrementAndGet();
            worker.execute(() -> {
                long start=SystemClock.elapsedRealtime();
                try {
                    if(generation.get()!=ticket) return;
                    ensureModel();
                    JSObject data=new JSObject(); data.put("available",true); data.put("loadMs",SystemClock.elapsedRealtime()-start);
                    main.post(() -> resolve(ticket,data));
                } catch(Exception | LinkageError error) { main.post(() -> reject(ticket,"Kokoro model could not initialise on this phone.")); }
            });
        });
    }
    @PluginMethod public void speak(PluginCall call) {
        String text=call.getString("text", "");
        int sid=call.getInt("sid",3);
        String language=call.getString("language","zh");
        boolean slow=Boolean.TRUE.equals(call.getBoolean("slow",false));
        boolean allowedVoice=("zh".equals(language) && sid>=3 && sid<=102) || ("en".equals(language) && sid==2);
        if(text.trim().isEmpty() || text.length()>200 || !allowedVoice) { call.reject("Use 1–200 characters and the selected local language voice."); return; }
        main.post(() -> {
            if(!begin(call)) return;
            int ticket=generation.incrementAndGet();
            worker.execute(() -> {
                File wav=null;
                try {
                    if(generation.get()!=ticket) return;
                    long started=SystemClock.elapsedRealtime();
                    OfflineTts model=ensureModel();
                    GeneratedAudio audio=model.generate(text,sid,slow?0.76f:1.0f);
                    long generated=SystemClock.elapsedRealtime()-started;
                    double seconds=(double)audio.getSamples().length/audio.getSampleRate();
                    if(seconds<0.05 || seconds>60 || audio.getSampleRate()!=24000) throw new IllegalStateException("Invalid speech duration");
                    if(generation.get()!=ticket) return;
                    wav=File.createTempFile("kokoro-", ".wav", getContext().getCacheDir());
                    if(!audio.save(wav.getAbsolutePath())) throw new IllegalStateException("Cannot write audio");
                    final File result=wav; wav=null;
                    main.post(() -> play(ticket,result,generated,seconds,started));
                } catch(Exception | LinkageError error) { main.post(() -> reject(ticket,"Local Kokoro speech failed. Try a shorter sentence.")); }
                finally { if(wav!=null) wav.delete(); }
            });
        });
    }
    private void play(int ticket, File file, long generated, double seconds, long started) {
        if(!current(ticket)) { file.delete(); return; }
        playingFile=file;
        try {
            player=new MediaPlayer();
            player.setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH).build());
            player.setDataSource(file.getAbsolutePath());
            final long[] firstAudio={0};
            player.setOnPreparedListener(p -> { if(current(ticket)) { firstAudio[0]=SystemClock.elapsedRealtime()-started; p.start(); } });
            player.setOnCompletionListener(p -> {
                JSObject data=new JSObject(); data.put("synthesisMs",generated); data.put("audioSeconds",seconds); data.put("playbackStartMs",firstAudio[0]);
                resolve(ticket,data);
            });
            player.setOnErrorListener((p,what,extra) -> { reject(ticket,"Kokoro audio playback failed."); return true; });
            player.prepareAsync();
        } catch(Exception ex) { reject(ticket,"Kokoro audio playback failed."); }
    }
    @PluginMethod public void stop(PluginCall call) { main.post(() -> { cancel("Playback stopped."); call.resolve(); }); }
    @Override protected void handleOnPause() { main.post(() -> cancel("Playback paused.")); }
    @Override protected void handleOnDestroy() {
        main.post(() -> { destroyed=true; cancel("Voice closed."); worker.execute(() -> { if(tts!=null){tts.release();tts=null;} }); worker.shutdown(); });
    }
}
