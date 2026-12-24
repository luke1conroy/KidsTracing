"""Install the preview-only native plugin after Capacitor generates Android."""
from pathlib import Path
import re

root = Path("android/app/src/main")
activities = list((root / "java").rglob("MainActivity.java"))
if len(activities) != 1:
    raise SystemExit("Expected one generated MainActivity")
activity = activities[0]
original = activity.read_text()
package = re.search(r"^package\s+([\w.]+);", original, re.M)
if not package:
    raise SystemExit("Missing Java package")
template = Path("scripts/android-local-tts/LocalMandarinVoicePlugin.java").read_text()
activity.with_name("LocalMandarinVoicePlugin.java").write_text(template.replace("__PACKAGE__", package.group(1)))
if "registerPlugin(LocalMandarinVoicePlugin.class)" not in original:
    pattern = r"public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{\s*\}"
    replacement = """public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(LocalMandarinVoicePlugin.class);
        super.onCreate(savedInstanceState);
    }
}"""
    updated, count = re.subn(pattern, replacement, original)
    if count != 1:
        raise SystemExit("Generated MainActivity changed; inspect before modifying")
    activity.write_text(updated)
manifest = root / "AndroidManifest.xml"
xml = manifest.read_text()
if "android.intent.action.TTS_SERVICE" not in xml:
    query = '<intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>'
    if "</queries>" in xml:
        xml = xml.replace("</queries>", query + "\n</queries>", 1)
    else:
        xml = xml.replace("</manifest>", "    <queries>" + query + "</queries>\n</manifest>", 1)
    manifest.write_text(xml)
