# LG Service Remote (MKJ39170828)

Tactile replica of the **LG MKJ39170828 Factory Service Remote** built with React, Tailwind CSS, and a native Android **Kotlin `ConsumerIrManager`** bridge so you can compile an installable `.apk` directly via GitHub Actions or Android Studio.

## Features

- **Full MKJ39170828 Handset Layout**: `IN-START`, `ADJ` (`EZ-ADJUST`), safety-guarded `IN-STOP` and `P-ONLY`, one-tap `PIN 0413`, navigation D-pad, volume/channel rockers, numeric pad, teletext color keys, and discrete inputs (`HDMI 1–4`, `PWR ON/OFF`, `PIP`, `FREEZE`).
- **Native Android IR Blaster (`ConsumerIrManager`)**: Automatically detected inside the compiled APK on IR-equipped Android phones (Xiaomi, Poco, Redmi, OnePlus, Huawei, Honor, LG) to emit exact 38 kHz NEC frames (`Address 0x04`).
- **Fallback Transports**: 38 kHz antiphase **Audio-IR** (for passive 3.5mm/USB-C IR dongles), **WebOS LAN** pairing, and one-click **Pronto Hex / ESPHome / Arduino / Flipper Zero `.ir`** exports.

## Build the APK on GitHub (No Android Studio Needed)

1. Push this repository to GitHub (or use AI Studio's **Export to GitHub** button).
2. Open the **Actions** tab in your GitHub repository.
3. Wait ~90 seconds for the **Build Android APK** workflow to finish (or click **Run workflow**).
4. Download **`LG-Service-Remote-MKJ39170828-apk`** from the workflow run's **Artifacts** section, unzip it, and install `app-debug.apk` on your Android phone.

## Build Locally with Android Studio

```bash
npm install
npm run build
mkdir -p android/app/src/main/assets
cp -r dist/* android/app/src/main/assets/
```

Then open the `android/` folder in **Android Studio** and run **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
