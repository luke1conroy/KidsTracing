"""Install local speech plugins after Capacitor generates Android."""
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
    # Capacitor 9 generates an onCreate override with EdgeToEdge setup.
    # Register before super.onCreate because BridgeActivity creates the bridge there.
    existing = r"(?m)^([ \t]*)super\.onCreate\(\s*(\w+)\s*\);[ \t]*$"
    if re.search(r"\bonCreate\s*\(", original):
        updated, count = re.subn(existing,
            lambda m: m.group(1) + "registerPlugin(LocalMandarinVoicePlugin.class);\n" + m.group(0),
            original)
    else:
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
# The preceding voice registration guarantees a recognised activity shape.
speech = Path("scripts/android-local-tts/LocalMandarinSpeechPlugin.java").read_text()
activity.with_name("LocalMandarinSpeechPlugin.java").write_text(speech.replace("__PACKAGE__", package.group(1)))
registered = activity.read_text()
if "registerPlugin(LocalMandarinSpeechPlugin.class)" not in registered:
    registered = registered.replace("registerPlugin(LocalMandarinVoicePlugin.class);",
        "registerPlugin(LocalMandarinVoicePlugin.class);\n        registerPlugin(LocalMandarinSpeechPlugin.class);", 1)
    activity.write_text(registered)
manifest = root / "AndroidManifest.xml"
xml = manifest.read_text()
if "android.intent.action.TTS_SERVICE" not in xml:
    query = '<intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>'
    if "</queries>" in xml:
        xml = xml.replace("</queries>", query + "\n</queries>", 1)
    else:
        xml = xml.replace("</manifest>", "    <queries>" + query + "</queries>\n</manifest>", 1)
    manifest.write_text(xml)

xml = manifest.read_text()
if "android.speech.RecognitionService" not in xml:
    query = '<intent><action android:name="android.speech.RecognitionService" /></intent>'
    xml = xml.replace("</queries>", query + "\n</queries>", 1)
if "android.permission.RECORD_AUDIO" not in xml:
    xml = xml.replace("</manifest>", '    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n</manifest>', 1)
manifest.write_text(xml)

# Local CosyVoice uses only an explicit USB/loopback connection. Do not enable global cleartext.
cosy = Path("scripts/android-local-tts/LocalCosyVoicePlugin.java").read_text()
activity.with_name("LocalCosyVoicePlugin.java").write_text(cosy.replace("__PACKAGE__", package.group(1)))
registered = activity.read_text()
if "registerPlugin(LocalCosyVoicePlugin.class)" not in registered:
    activity.write_text(registered.replace("registerPlugin(LocalMandarinVoicePlugin.class);",
        "registerPlugin(LocalMandarinVoicePlugin.class);\n        registerPlugin(LocalCosyVoicePlugin.class);", 1))
xml = manifest.read_text()
if "android:networkSecurityConfig=" in xml and 'android:networkSecurityConfig="@xml/mandarin_loopback_security"' not in xml:
    raise SystemExit("Existing network security config requires manual merge")
if "android:networkSecurityConfig=" not in xml:
    xml = xml.replace("<application", '<application android:networkSecurityConfig="@xml/mandarin_loopback_security"', 1)
    manifest.write_text(xml)
security = root / "res/xml/mandarin_loopback_security.xml"
security.parent.mkdir(parents=True, exist_ok=True)
security.write_text('<network-security-config><base-config cleartextTrafficPermitted="false"/><domain-config cleartextTrafficPermitted="true"><domain includeSubdomains="false">127.0.0.1</domain></domain-config></network-security-config>\n')

# Progress backups use the Android Storage Access Framework, no storage permission.
backup = Path("scripts/android-local-tts/LocalProgressFilesPlugin.java").read_text()
activity.with_name("LocalProgressFilesPlugin.java").write_text(backup.replace("__PACKAGE__", package.group(1)))
registered = activity.read_text()
if "registerPlugin(LocalProgressFilesPlugin.class)" not in registered:
    activity.write_text(registered.replace("registerPlugin(LocalMandarinVoicePlugin.class);",
        "registerPlugin(LocalMandarinVoicePlugin.class);\n        registerPlugin(LocalProgressFilesPlugin.class);", 1))
