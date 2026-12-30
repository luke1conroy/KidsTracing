package __PACKAGE__;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.charset.CodingErrorAction;

/** User-selected document URI only. No broad file permissions and no networking. */
@CapacitorPlugin(name = "LocalProgressFiles")
public class LocalProgressFilesPlugin extends Plugin {
    private static final int LIMIT = 5 * 1024 * 1024;

    @PluginMethod
    public void save(PluginCall call) {
        String content = call.getString("content");
        String name = call.getString("name");
        if (content == null || content.getBytes(StandardCharsets.UTF_8).length > LIMIT ||
            name == null || !name.matches("Mandarin-Lab-progress-[0-9]{4}-[0-9]{2}-[0-9]{2}\\.json")) {
            call.reject("Invalid progress backup.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, name);
        try { startActivityForResult(call, intent, "savedDocument"); }
        catch (Exception e) { call.reject("Could not open Android document picker."); }
    }

    @PluginMethod
    public void open(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*"); // Some Android providers label JSON as text/plain.
        try { startActivityForResult(call, intent, "openedDocument"); }
        catch (Exception e) { call.reject("Could not open Android document picker."); }
    }

    private Uri selected(PluginCall call, ActivityResult result) {
        if (result.getResultCode() != Activity.RESULT_OK) {
            JSObject response = new JSObject();
            response.put("cancelled", true);
            call.resolve(response);
            return null;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (uri == null || !"content".equals(uri.getScheme())) {
            call.reject("No valid document was selected.");
            return null;
        }
        return uri;
    }

    @ActivityCallback
    private void savedDocument(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = selected(call, result);
        if (uri == null) return;
        new Thread(() -> {
            try {
                byte[] bytes = call.getString("content", "").getBytes(StandardCharsets.UTF_8);
                if (bytes.length == 0 || bytes.length > LIMIT) throw new IllegalArgumentException();
                try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IllegalStateException();
                    out.write(bytes);
                    out.flush();
                }
                JSObject response = new JSObject();
                response.put("saved", true);
                call.resolve(response);
            } catch (Exception e) { call.reject("Backup could not be saved. Check free space and the chosen folder."); }
        }, "progress-export").start();
    }

    @ActivityCallback
    private void openedDocument(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = selected(call, result);
        if (uri == null) return;
        new Thread(() -> {
            try (InputStream in = getContext().getContentResolver().openInputStream(uri);
                 ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                if (in == null) throw new IllegalStateException();
                byte[] buffer = new byte[8192];
                int n;
                while ((n = in.read(buffer)) != -1) {
                    if (bytes.size() + n > LIMIT) { call.reject("Backup exceeds 5 MB."); return; }
                    bytes.write(buffer, 0, n);
                }
                String content = StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes.toByteArray())).toString();
                JSObject response = new JSObject();
                response.put("content", content);
                call.resolve(response);
            } catch (Exception e) { call.reject("Could not read the selected UTF-8 backup file."); }
        }, "progress-import").start();
    }
}
