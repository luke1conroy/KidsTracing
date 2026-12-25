package __PACKAGE__;

import android.os.Bundle;
import android.Manifest;
import android.content.Intent;
import android.speech.SpeechRecognizer;
import android.speech.RecognizerIntent;
import android.speech.RecognitionListener;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Set;
import java.util.UUID;

/** Device speech fallback only. Never select a network or uninstalled voice. */
@CapacitorPlugin(name = "LocalMandarinVoice", permissions = {@Permission(alias = "microphone", strings = {Manifest.permission.RECORD_AUDIO})})
public class LocalMandarinVoicePlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextToSpeech engine;
    private boolean ready;
    private boolean destroyed;
    private PluginCall pending;
    private String utterance;
    private String pendingText;
    private boolean slow;
    private final Runnable timeout = () -> {
        if (engine != null) engine.stop();
        fail("Device voice timed out. Try again.");
        if (!ready && engine != null) { engine.shutdown(); engine = null; }
    };
    private int generation;

    private void fail(String message) {
        main.removeCallbacks(timeout);
        PluginCall call = pending;
        pending = null; utterance = null; pendingText = null;
        if (call != null) call.reject(message);
    }

    private boolean isLocalMandarin(Voice v) {
        if (v == null || v.isNetworkConnectionRequired()) return false;
        String language = v.getLocale().getLanguage();
        String region = v.getLocale().getCountry();
        String script = v.getLocale().getScript();
        Set<String> features = v.getFeatures();
        return ("zh".equals(language) || "cmn".equals(language))
            && ("CN".equals(region) || ("Hans".equals(script) && region.isEmpty()))
            && (features == null || !features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED));
    }

    private void initialize() {
        int token = ++generation;
        engine = new TextToSpeech(getContext(), status -> main.post(() -> {
            if (destroyed || generation != token || engine == null) return;
            ready = status == TextToSpeech.SUCCESS;
            if (!ready) {
                engine.shutdown(); engine = null;
                fail("Android speech engine unavailable.");
                return;
            }
            engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) {}
                @Override public void onDone(String id) {
                    main.post(() -> {
                        if (!id.equals(utterance) || pending == null) return;
                        PluginCall call = pending;
                        main.removeCallbacks(timeout);
                        pending = null; utterance = null; pendingText = null;
                        call.resolve(new JSObject());
                    });
                }
                @Override public void onError(String id) {
                    main.post(() -> {
                        if (id.equals(utterance)) fail("Offline device speech failed. Check installed Mandarin voice data.");
                    });
                }
            });
            startPending();
        }));
    }

    private void startPending() {
        if (!ready || pending == null || engine == null) return;
        try {
            Set<Voice> voices = engine.getVoices();
            Voice selected = null;
            if (voices != null) for (Voice v : voices) {
                if (isLocalMandarin(v) && (selected == null || v.getQuality() > selected.getQuality()
                    || (v.getQuality() == selected.getQuality() && v.getName().compareTo(selected.getName()) < 0))) selected = v;
            }
            if (selected == null || engine.setVoice(selected) != TextToSpeech.SUCCESS
                    || !isLocalMandarin(engine.getVoice()) || !selected.getName().equals(engine.getVoice().getName())) {
                fail("No installed offline Mandarin (China) voice. Install Chinese speech data in Android text-to-speech settings.");
                return;
            }
            engine.setSpeechRate(slow ? 0.72f : 0.90f);
            utterance = UUID.randomUUID().toString();
            if (engine.speak(pendingText, TextToSpeech.QUEUE_FLUSH, new Bundle(), utterance) != TextToSpeech.SUCCESS)
                fail("Could not start offline device voice.");
        } catch (Exception ex) { fail("Offline Mandarin voice unavailable."); }
    }

    @PluginMethod public void speak(PluginCall call) {
        String text = call.getString("text", "");
        if (text.trim().isEmpty() || text.length() > 200) { call.reject("Use a phrase of 1–200 characters."); return; }
        main.post(() -> {
            if (destroyed) { call.reject("Voice unavailable."); return; }
            if (engine != null) engine.stop();
            fail("Playback replaced.");
            pending = call; pendingText = text; slow = Boolean.TRUE.equals(call.getBoolean("slow", false));
            main.postDelayed(timeout, 60000);
            try {
                if (engine == null) initialize(); else if (ready) startPending();
            } catch (Exception ex) { fail("Android speech engine unavailable."); }
        });
    }

    @PluginMethod public void stop(PluginCall call) {
        main.post(() -> { if (engine != null) engine.stop(); fail("Playback stopped."); call.resolve(); });
    }


    private SpeechRecognizer recognizer;
    private PluginCall speechCall;
    private final Runnable speechTimeout = () -> endRecognition(null, "No speech result received. Try again.");
    private void endRecognition(String transcript, String error) {
        main.removeCallbacks(speechTimeout);
        PluginCall call = speechCall; speechCall = null;
        SpeechRecognizer old = recognizer; recognizer = null;
        if (old != null) { try { old.cancel(); old.destroy(); } catch (Exception ignored) {} }
        if (call != null) {
            if (error != null) call.reject(error);
            else { JSObject result = new JSObject(); result.put("transcript", transcript); call.resolve(result); }
        }
    }
    @PluginMethod public void recognize(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphonePermission"); return;
        }
        beginRecognition(call);
    }
    @PermissionCallback private void microphonePermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) beginRecognition(call);
        else call.reject("Microphone permission denied. Enable it in Android app settings.");
    }
    private void beginRecognition(PluginCall call) {
        main.post(() -> {
            if (destroyed || speechCall != null) { call.reject("Microphone busy or unavailable."); return; }
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) { call.reject("No Android speech recognition service installed."); return; }
            speechCall = call;
            try {
                final SpeechRecognizer active = SpeechRecognizer.createSpeechRecognizer(getContext());
                recognizer = active;
                active.setRecognitionListener(new RecognitionListener() {
                    public void onReadyForSpeech(Bundle params) {}
                    public void onBeginningOfSpeech() {}
                    public void onRmsChanged(float rmsdB) {}
                    public void onBufferReceived(byte[] buffer) {}
                    public void onEndOfSpeech() {}
                    public void onError(int error) {
                        if (recognizer != active) return;
                        String message = error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                            ? "No Mandarin speech recognised. Try again."
                            : "Android speech recognition error " + error + ". Check the speech service and microphone.";
                        endRecognition(null, message);
                    }
                    public void onResults(Bundle results) {
                        if (recognizer != active) return;
                        ArrayList<String> words = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        endRecognition(words == null || words.isEmpty() ? "" : words.get(0), null);
                    }
                    public void onPartialResults(Bundle partialResults) {}
                    public void onEvent(int eventType, Bundle params) {}
                });
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "zh-CN");
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1800L);
                intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1200L);
                main.postDelayed(speechTimeout, 25000);
                active.startListening(intent);
            } catch (Exception ex) { endRecognition(null, "Could not start Android speech recognition."); }
        });
    }
    @PluginMethod public void stopRecognition(PluginCall call) {
        main.post(() -> {
            if (recognizer != null) {
                try { recognizer.stopListening(); main.removeCallbacks(speechTimeout); main.postDelayed(speechTimeout, 5000); }
                catch (Exception ex) { endRecognition(null, "Could not finish recognition. Try again."); }
            }
            call.resolve();
        });
    }
    @PluginMethod public void cancelRecognition(PluginCall call) {
        main.post(() -> { endRecognition(null, "Recognition cancelled."); call.resolve(); });
    }

    @Override protected void handleOnPause() {
        main.post(() -> { endRecognition(null, "Recognition paused."); if (engine != null) engine.stop(); fail("Playback paused."); });
    }

    @Override protected void handleOnDestroy() {
        main.post(() -> {
            destroyed = true; ++generation; ready = false; endRecognition(null, "Recognition closed.");
            if (engine != null) { engine.stop(); engine.shutdown(); engine = null; }
            fail("Playback stopped.");
        });
    }
}
