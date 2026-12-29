package __PACKAGE__;

import android.os.Bundle;
import android.content.Intent;
import android.provider.Settings;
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
@CapacitorPlugin(name = "LocalMandarinVoice")
public class LocalMandarinVoicePlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextToSpeech engine;
    private boolean ready;
    private boolean destroyed;
    private PluginCall pending;
    private String utterance;
    private String pendingText;
    private boolean slow;
    private boolean pendingCheck;
    private String pendingLanguage = "zh";
    private final Runnable timeout = () -> {
        if (engine != null) engine.stop();
        fail("Device voice timed out. Try again.");
        if (!ready && engine != null) { engine.shutdown(); engine = null; }
    };
    private int generation;

    private void fail(String message) {
        main.removeCallbacks(timeout);
        PluginCall call = pending;
        pending = null; utterance = null; pendingText = null; pendingCheck = false;
        if (call != null) call.reject(message);
    }

    private boolean isLocalVoice(Voice v) {
        if (v == null || v.isNetworkConnectionRequired()) return false;
        String language = v.getLocale().getLanguage();
        String region = v.getLocale().getCountry();
        String script = v.getLocale().getScript();
        Set<String> features = v.getFeatures();
        boolean languageMatch = "en".equals(pendingLanguage) ? "en".equals(language)
            : (("zh".equals(language) || "cmn".equals(language)) && ("CN".equals(region) || ("Hans".equals(script) && region.isEmpty())));
        return languageMatch && (features == null || !features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED));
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
                        if (id.equals(utterance)) fail("Offline device speech failed. Check installed speech data.");
                    });
                }
            });
            startPending();
        }));
    }

    private void finishCheck(boolean available) {
        main.removeCallbacks(timeout);
        PluginCall call = pending;
        pending = null; pendingCheck = false; pendingText = null; utterance = null;
        if (call != null) {
            JSObject result = new JSObject(); result.put("available", available); call.resolve(result);
        }
    }

    private void startPending() {
        if (!ready || pending == null || engine == null) return;
        try {
            Set<Voice> voices = engine.getVoices();
            Voice selected = null;
            if (voices != null) for (Voice v : voices) {
                if (isLocalVoice(v) && (selected == null || v.getQuality() > selected.getQuality()
                    || (v.getQuality() == selected.getQuality() && v.getName().compareTo(selected.getName()) < 0))) selected = v;
            }
            if (selected == null || engine.setVoice(selected) != TextToSpeech.SUCCESS
                    || !isLocalVoice(engine.getVoice()) || !selected.getName().equals(engine.getVoice().getName())) {
                if (pendingCheck) finishCheck(false);
                else fail("en".equals(pendingLanguage) ? "No installed offline English voice. Install English speech data in Android text-to-speech settings." : "No installed offline Mandarin (China) voice. Install Chinese speech data in Android text-to-speech settings.");
                return;
            }
            if (pendingCheck) { finishCheck(true); return; }
            engine.setSpeechRate(slow ? 0.72f : 0.90f);
            utterance = UUID.randomUUID().toString();
            if (engine.speak(pendingText, TextToSpeech.QUEUE_FLUSH, new Bundle(), utterance) != TextToSpeech.SUCCESS)
                fail("Could not start offline device voice.");
        } catch (Exception ex) { fail("Offline device voice unavailable."); }
    }

    @PluginMethod public void checkVoice(PluginCall call) {
        String language = call.getString("language", "zh");
        if (!"zh".equals(language) && !"en".equals(language)) { call.reject("Unsupported speech language."); return; }
        main.post(() -> {
            if (destroyed || pending != null) { call.reject("Voice is busy or unavailable."); return; }
            // Refresh the engine's voice catalogue after a user installs data.
            if (engine != null) { engine.shutdown(); engine = null; }
            ready = false;
            pendingLanguage = language; pending = call; pendingCheck = true;
            main.postDelayed(timeout, 15000);
            try { initialize(); }
            catch (Exception ex) { fail("Android speech engine unavailable."); }
        });
    }

    @PluginMethod public void installVoiceData(PluginCall call) {
        main.post(() -> {
            if (destroyed || pending != null) { call.reject("Voice is busy or unavailable."); return; }
            try {
                Intent install = new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA);
                String selected = engine == null ? null : engine.getDefaultEngine();
                if (selected != null) install.setPackage(selected);
                try { getActivity().startActivity(install); }
                catch (Exception unavailable) {
                    getActivity().startActivity(new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA));
                }
                JSObject result = new JSObject(); result.put("installer", true); call.resolve(result);
            } catch (Exception unavailable) {
                try {
                    getActivity().startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
                    JSObject result = new JSObject(); result.put("installer", false); call.resolve(result);
                } catch (Exception ex) { call.reject("Open Android Settings and search for text-to-speech to install Chinese (China)."); }
            }
        });
    }

    @PluginMethod public void speak(PluginCall call) {
        String text = call.getString("text", "");
        String language = call.getString("language", "zh");
        if (!"zh".equals(language) && !"en".equals(language)) { call.reject("Unsupported speech language."); return; }
        if (text.trim().isEmpty() || text.length() > 200) { call.reject("Use a phrase of 1–200 characters."); return; }
        main.post(() -> {
            if (destroyed) { call.reject("Voice unavailable."); return; }
            if (engine != null) engine.stop();
            fail("Playback replaced.");
            pendingLanguage = language; pending = call; pendingText = text; slow = Boolean.TRUE.equals(call.getBoolean("slow", false));
            main.postDelayed(timeout, 60000);
            try {
                if (engine == null) initialize(); else if (ready) startPending();
            } catch (Exception ex) { fail("Android speech engine unavailable."); }
        });
    }

    @PluginMethod public void stop(PluginCall call) {
        main.post(() -> { if (engine != null) engine.stop(); fail("Playback stopped."); call.resolve(); });
    }

    @Override protected void handleOnPause() {
        main.post(() -> { if (engine != null) engine.stop(); fail("Playback paused."); });
    }

    @Override protected void handleOnDestroy() {
        main.post(() -> {
            destroyed = true; ++generation; ready = false;
            if (engine != null) { engine.stop(); engine.shutdown(); engine = null; }
            fail("Playback stopped.");
        });
    }
}
