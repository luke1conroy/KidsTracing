# KidsTracing

An offline tracing app for young children. Practise **uppercase letters A–Z**, **numbers 1–100**, **eight shapes**, and **100 beginner Mandarin lessons** with tone-marked Pinyin and English.

## Download APK

**[Download the KidsTracing Android test APK (v0.8.0)](https://raw.githubusercontent.com/luke1conroy/KidsTracing/fa6699762bf69571637dc7d03016b1318c26ba96/downloads/KidsTracing-0.8.0-test.apk)**

Open the downloaded `.apk` file on Android and follow the install prompts. You don't need Node.js or Android Studio to use this download. This is a signed test build, not a Play Store release. This v0.8.0 download predates the card navigation and Listen button described below.

## How to play

1. Open **Letters**, **Numbers**, **Chinese** or **Shapes**. Swipe the card row or tap any exercise in **All cards**. In Numbers, tap **25** to jump straight to it.
2. Start at the **green dot** and follow the arrow. For a multi-stroke exercise, lift your finger after each stroke and start again at the next green dot. Use a finger on a phone or tablet, or drag with a mouse.
3. Finish the exercise to earn a gold star. Tap **Next** to move on, or **Trace again** to repeat it. **Back** and **Next** are also available while practising. The score counts each finished card once.\n4. Tap **Listen** to hear a letter, number, Mandarin character or word. The **Sound** toggle mutes the celebration without hiding the star or disabling Listen.

### Chinese: Characters and Words

- **Characters** gives one large character its own board. Start with **一** or try the four-stroke **木**.
- **Words** shows the full word with Pinyin and English. Trace one character at a time in stroke order. For **你好**, you trace **你** and then **好** before the star appears.

Finished cards stay marked on the same device, in the same browser or app installation, while local app data is kept. There are no accounts, ads, analytics or cloud progress sync. The Android app’s exercises work offline.

## Run locally

Install **Node.js 24** and **npm**, then run:

```sh
git clone https://github.com/luke1conroy/KidsTracing.git
cd KidsTracing
npm ci
npm run dev
```

Open the local address printed by Vite. Run `npm test` to check the tracing logic, or `npm run build` to create the production files in `dist/`. Use `npm run preview` to serve that production build locally.

## Run on Android

Install Android Studio and the SDK/JDK required by the project's Capacitor version. Follow the [Capacitor Android guide](https://capacitorjs.com/docs/android) for emulator or device setup.

```sh
# First time only: build the web files and generate the Android project.
npm run build
npx cap add android

# After web changes, rebuild and copy the updated files into Android.
npm run android:sync

# Open the project, select a device or emulator, and press Run.
npx cap open android
```

Listen uses [bundled synthetic pronunciation](PRONUNCIATION.md) and does not use a microphone or network connection.\n\n## Mandarin stroke data

The stroke guides are adapted from Make Me a Hanzi and bundled with the app. See [source and licensing notes](MANDARIN-DATA.md) for attribution and licence details.
