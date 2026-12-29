package __PACKAGE__;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import java.util.ArrayList;

/** Only the platform on-device recognizer; never fall back to a network recognizer. */
@CapacitorPlugin(name = "LocalMandarinSpeech", permissions = {
    @Permission(alias = "microphone", strings = {Manifest.permission.RECORD_AUDIO})
})
public class LocalMandarinSpeechPlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private PluginCall pending;
    private boolean ready, stopping, stopRequested, destroyed;
    private int generation;
    private final Runnable timeout = () -> finish(null, "No final speech recognised. Try again or type your reply.");
    private final Runnable maximumSpeech = () -> requestStop();

    private boolean supported() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
            && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
    }

    @PluginMethod public void available(PluginCall call) {
        main.post(() -> {
            JSObject result = new JSObject();
            try { result.put("available", !destroyed && supported()); }
            catch (Exception ex) { result.put("available", false); }
            call.resolve(result);
        });
    }

    @PluginMethod public void listen(PluginCall call) {
        main.post(() -> {
            if (destroyed || pending != null) { call.reject("Microphone busy or unavailable."); return; }
            if (getPermissionState("microphone") != PermissionState.GRANTED) { call.reject("Microphone permission is required."); return; }
            try {
                if (!supported()) { call.reject("On-device speech is not available on this Android device."); return; }
                pending = call;
                ready = stopping = stopRequested = false;
                int token = ++generation;
                recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
                recognizer.setRecognitionListener(new RecognitionListener() {
                    private boolean current() { return token == generation && pending != null; }
                    @Override public void onReadyForSpeech(Bundle params) {
                        if (!current()) return;
                        ready = true;
                        if (stopRequested) requestStop();
                    }
                    @Override public void onBeginningOfSpeech() {}
                    @Override public void onRmsChanged(float rmsdB) {}
                    @Override public void onBufferReceived(byte[] buffer) {}
                    @Override public void onEndOfSpeech() {}
                    @Override public void onPartialResults(Bundle partialResults) {}
                    @Override public void onEvent(int eventType, Bundle params) {}
                    @Override public void onError(int error) {
                        if (!current()) return;
                        String message = error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED || error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE
                            ? "Offline Mandarin speech data is not available. Install Chinese speech data in Android settings or type your reply."
                            : error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                            ? "No Mandarin speech recognised. Try again or type your reply."
                            : "On-device speech recognition failed. Try again or type your reply.";
                        finish(null, message);
                    }
                    @Override public void onResults(Bundle results) {
                        if (!current()) return;
                        ArrayList<String> values = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        String text = values == null || values.isEmpty() ? "" : values.get(0);
                        if (text == null || text.trim().isEmpty() || text.length() > 2000) finish(null, "No usable speech recognised.");
                        else finish(text.trim(), null);
                    }
                });
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "zh-CN");
                intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                main.postDelayed(maximumSpeech, 15000);
                main.postDelayed(timeout, 23000);
                recognizer.startListening(intent);
            } catch (Exception ex) {
                if (pending == call) finish(null, "Could not start offline Mandarin recognition.");
                else call.reject("Could not start offline Mandarin recognition.");
            }
        });
    }

    private void requestStop() {
        if (pending == null || stopping) return;
        stopRequested = true;
        if (!ready) return;
        stopping = true;
        try { recognizer.stopListening(); }
        catch (Exception ex) { finish(null, "Could not finish recognition. Try again."); }
    }

    @PluginMethod public void stop(PluginCall call) {
        main.post(() -> { requestStop(); call.resolve(); });
    }

    @PluginMethod public void cancel(PluginCall call) {
        main.post(() -> { finish(null, "Recognition cancelled."); call.resolve(); });
    }

    private void finish(String transcript, String error) {
        ++generation;
        main.removeCallbacks(timeout); main.removeCallbacks(maximumSpeech);
        PluginCall call = pending; pending = null;
        SpeechRecognizer old = recognizer; recognizer = null;
        ready = stopping = stopRequested = false;
        if (old != null) {
            try { old.cancel(); } catch (Exception ignored) {}
            try { old.destroy(); } catch (Exception ignored) {}
        }
        if (call != null) {
            if (error != null) call.reject(error);
            else { JSObject result = new JSObject(); result.put("transcript", transcript); call.resolve(result); }
        }
    }

    @Override protected void handleOnPause() {
        main.post(() -> finish(null, "Recognition paused."));
    }

    @Override protected void handleOnDestroy() {
        main.post(() -> { destroyed = true; finish(null, "Recognition closed."); });
    }
}
