"""Regression tests for installing native TTS into generated Capacitor Android."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts/install-android-local-tts.py"
PLUGIN = ROOT / "scripts/android-local-tts/LocalMandarinVoicePlugin.java"
PACKAGE = "com.getcapacitor.myapp"
TEMPLATE = "package com.getcapacitor.myapp;\n\nimport android.os.Bundle;\nimport androidx.activity.EdgeToEdge;\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {\n\n    @Override\n    protected void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n        EdgeToEdge.enable(this);\n    }\n}\n"
MANIFEST = '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application /></manifest>'
ACTION = "android.intent.action.TTS_SERVICE"

class InstallerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.activity = self.root / "android/app/src/main/java/com/getcapacitor/myapp/MainActivity.java"
        self.activity.parent.mkdir(parents=True)
        self.activity.write_text(TEMPLATE)
        self.manifest = self.root / "android/app/src/main/AndroidManifest.xml"
        self.manifest.write_text(MANIFEST)
        plugin = self.root / "scripts/android-local-tts/LocalMandarinVoicePlugin.java"
        plugin.parent.mkdir(parents=True)
        shutil.copyfile(PLUGIN, plugin)
        shutil.copyfile(PLUGIN.with_name('LocalMandarinSpeechPlugin.java'), plugin.with_name('LocalMandarinSpeechPlugin.java'))
        shutil.copyfile(PLUGIN.with_name('LocalCosyVoicePlugin.java'), plugin.with_name('LocalCosyVoicePlugin.java'))
        shutil.copyfile(PLUGIN.with_name('LocalProgressFilesPlugin.java'), plugin.with_name('LocalProgressFilesPlugin.java'))

    def install(self):
        return subprocess.run([sys.executable, str(SCRIPT)], cwd=self.root, capture_output=True, text=True)

    def assert_installed(self):
        text = self.activity.read_text()
        self.assertEqual(text.count("registerPlugin(LocalMandarinVoicePlugin.class)"), 1)
        self.assertLess(text.index("registerPlugin"), text.index("super.onCreate"))
        self.assertEqual(text.count("registerPlugin(LocalMandarinSpeechPlugin.class)"), 1)
        self.assertLess(text.index("registerPlugin(LocalMandarinSpeechPlugin.class)"), text.index("super.onCreate"))
        self.assertEqual(text.count("registerPlugin(LocalCosyVoicePlugin.class)"), 1)
        self.assertLess(text.index("registerPlugin(LocalCosyVoicePlugin.class)"), text.index("super.onCreate"))
        self.assertEqual(text.count("registerPlugin(LocalProgressFilesPlugin.class)"), 1)
        self.assertLess(text.index("registerPlugin(LocalProgressFilesPlugin.class)"), text.index("super.onCreate"))
        backup = self.activity.with_name("LocalProgressFilesPlugin.java").read_text()
        self.assertIn("package " + PACKAGE + ";", backup)
        self.assertIn("ACTION_CREATE_DOCUMENT", backup)
        self.assertIn("ACTION_OPEN_DOCUMENT", backup)
        self.assertNotIn("READ_EXTERNAL_STORAGE", self.manifest.read_text())
        self.assertNotIn("WRITE_EXTERNAL_STORAGE", self.manifest.read_text())
        security = ET.parse(self.root / "android/app/src/main/res/xml/mandarin_loopback_security.xml").getroot()
        self.assertEqual(security.find("base-config").get("cleartextTrafficPermitted"), "false")
        self.assertEqual(security.find("domain-config/domain").text, "127.0.0.1")
        speech = self.activity.with_name("LocalMandarinSpeechPlugin.java").read_text()
        self.assertIn("package " + PACKAGE + ";", speech)
        self.assertIn("createOnDeviceSpeechRecognizer", speech)
        self.assertNotIn("createSpeechRecognizer(", speech)
        plugin = self.activity.with_name("LocalMandarinVoicePlugin.java").read_text()
        self.assertIn("package " + PACKAGE + ";", plugin)
        self.assertNotIn("__PACKAGE__", plugin)
        root = ET.parse(self.manifest).getroot()
        actions = root.findall("./queries/intent/action")
        self.assertEqual(sum(a.get("{http://schemas.android.com/apk/res/android}name") == ACTION for a in actions), 1)
        self.assertEqual(sum(a.get("{http://schemas.android.com/apk/res/android}name") == "android.speech.RecognitionService" for a in actions), 1)
        self.assertEqual(sum(a.get("{http://schemas.android.com/apk/res/android}name") == "android.permission.RECORD_AUDIO" for a in root.findall("uses-permission")), 1)

    def test_capacitor_9_preserves_edge_to_edge_and_is_idempotent(self):
        first = self.install()
        self.assertEqual(first.returncode, 0, first.stderr)
        self.assert_installed()
        self.assertIn("EdgeToEdge.enable(this);", self.activity.read_text())
        previous = (self.activity.read_text(), self.manifest.read_text())
        second = self.install()
        self.assertEqual(second.returncode, 0, second.stderr)
        self.assertEqual(previous, (self.activity.read_text(), self.manifest.read_text()))

    def test_legacy_empty_activity_and_existing_queries(self):
        self.activity.write_text("package " + PACKAGE + ";\npublic class MainActivity extends BridgeActivity {}\n")
        self.manifest.write_text(MANIFEST.replace("<application />", '<queries><package android:name="example.other" /></queries><application />'))
        result = self.install()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assert_installed()
        self.assertIsNotNone(ET.parse(self.manifest).getroot().find("./queries/package"))

    def test_unrecognized_activity_fails_without_overwriting_activity(self):
        previous = "package " + PACKAGE + ";\npublic class MainActivity extends BridgeActivity { void other() {} }\n"
        self.activity.write_text(previous)
        result = self.install()
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(previous, self.activity.read_text())
        self.assertEqual(MANIFEST, self.manifest.read_text())

if __name__ == "__main__":
    unittest.main()
