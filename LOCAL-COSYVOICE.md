# Live Mandarin voice (local, no paid voice API)

The Android Chat screen now offers hands-free turn-taking. After you explicitly start it, the tutor asks a question using your authorised ChatGPT plan, plays the Mandarin, opens the on-device recognizer, and sends the recognised text once the recognizer finishes. Pause stops the microphone and audio, and silence, errors or 20 replies pause the session. No model switching or paid fallback. This is turn-taking, not full-duplex realtime audio.

## Try it without a computer

Choose **Offline Android Mandarin voice**. Use **Install Mandarin voice** to install Chinese (China) speech data in the selected Android TTS engine, then return and Check voice. This voice is **not CosyVoice**. On-device Mandarin recognition also needs an available Android recognition service and language data.

## Dynamic CosyVoice on your own computer (USB prototype)

The existing build uses the public CosyVoice-300M-SFT checkpoint with the built-in Mandarin female speaker. This mode synthesizes arbitrary tutor sentences on your computer using the same model, rather than a paid provider or a prerecorded phrase. It requires the computer to be running and connected to the phone. The model is not embedded in the Android APK. Native Android model deployment, latency and pronunciation quality for dynamic sentences still need physical-device testing.

1. On a supported Linux/WSL environment, you can use the provided setup helper (Python 3.10, git, ffmpeg and sox/libsox-dev prerequisites):

   ```bash
   bash scripts/setup-cosyvoice-local.sh setup
   bash scripts/setup-cosyvoice-local.sh run
   ```

   Or manually install the upstream [CosyVoice](https://github.com/FunAudioLLM/CosyVoice) environment, using the same pinned checkout and local model installation as `.github/workflows/cosyvoice-preview.yml`. Use a Python 3.10 environment on Linux/WSL or another supported upstream setup. Download `FunAudioLLM/CosyVoice-300M-SFT` locally before running the service. No API key is required.
2. If using the manual install instead of the helper, run from the KidsTracing repository inside that environment:

   ```bash
   python scripts/cosyvoice-local-server.py /path/to/CosyVoice /path/to/CosyVoice/pretrained_models/CosyVoice-300M-SFT
   ```

3. With Android platform-tools installed, enable USB debugging only on your own phone, connect it to your trusted computer, approve the computer on the phone and run:

   ```sh
   adb devices
   adb reverse tcp:8765 tcp:8765
   ```

   If the model runs in WSL, confirm port 8765 is reachable on the Windows host's loopback before using adb; Windows-to-WSL localhost forwarding must be enabled.

4. In Chat, select **Local CosyVoice (computer via USB)**, enter the pairing code printed by the local service, and tap **Check voice**. Then start the voice conversation.

The service binds only to 127.0.0.1, generates a fresh pairing code per launch, does not log lesson text or save audio, denies redirects, and accepts only one synthesis at a time. The app forwards only the tutor's Mandarin text, not the ChatGPT token, microphone audio or full conversation. No internet requests are made for voice synthesis after the model is installed. No LAN or Azure service is configured. Computer electricity and download bandwidth still apply. The test service uses fake audio, not the real model.

Stop the local service with Ctrl+C and remove USB forwarding when finished:

```sh
adb reverse --remove tcp:8765
```
