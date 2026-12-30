"""Install native plan auth in generated Android app; no provider calls."""
from pathlib import Path
import shutil
root = Path("android/app/src/main/java")
activity, = root.rglob("MainActivity.java")
target = root / "mandarin/auth"
target.mkdir(parents=True, exist_ok=True)
source = Path("scripts/android-plan-auth")
for item in list(source.glob("*.java")) + list((source / "android").glob("*.java")):
    if not item.name.endswith("Test.java"):
        shutil.copyfile(item, target / item.name)
marker = "registerPlugin(LocalMandarinVoicePlugin.class);"
registration = "registerPlugin(mandarin.auth.MandarinPlanAuthPlugin.class);"
s = activity.read_text()
if s.count(marker) != 1:
    raise SystemExit("Install local voice plugin first")
if registration not in s:
    activity.write_text(s.replace(marker, marker + "\n        " + registration))
gradle = Path("android/app/build.gradle")
s = gradle.read_text()
block = """
// Mandarin plan authentication dependencies
dependencies {
    implementation platform('com.fasterxml.jackson:jackson-bom:2.20.1')
    implementation 'com.fasterxml.jackson.core:jackson-databind'
    implementation 'com.auth0:java-jwt:4.5.0'
}
"""
if "// Mandarin plan authentication dependencies" not in s:
    gradle.write_text(s + block)

# Bounded, user-initiated network fetch; never registered for boot/restart.
manifest = Path("android/app/src/main/AndroidManifest.xml")
s = manifest.read_text()
permissions = ["android.permission.FOREGROUND_SERVICE", "android.permission.FOREGROUND_SERVICE_DATA_SYNC", "android.permission.WAKE_LOCK", "android.permission.POST_NOTIFICATIONS"]
for permission in permissions:
    if permission not in s:
        s = s.replace("<application", f'<uses-permission android:name="{permission}" />\n    <application', 1)
service = '<service android:name="mandarin.auth.RadioBackgroundService" android:exported="false" android:foregroundServiceType="dataSync" android:stopWithTask="false" />'
if "mandarin.auth.RadioBackgroundService" not in s:
    s = s.replace("</application>", service + "\n    </application>", 1)
manifest.write_text(s)
