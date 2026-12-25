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
