# Photonarium on desktop and mobile

## Download a build from Windows

For a quick check of the offline package, select **Run Windows validation without native packaging**. Leave it unchecked for the complete matrix. Start a fresh run on main after workflow fixes. Re-running a failed job uses its original commit. On failure, download **validation-diagnostics** and open the relevant trace with `npx playwright show-trace path/to/trace.zip`.

Unsigned Apple builds also target **Simulator.zip**. On a Mac with Xcode, extract the ZIP, boot a single iPhone or iPad simulator, run `xcrun simctl install booted App.app` and then `xcrun simctl launch booted app.photonarium.lab`. Repeat on the other device family. Record simulator checks separately from physical tests in [phase.md](../phase.md).

1. Open [Photonarium packages](https://github.com/isnxnet/Photonarium/actions/workflows/packages.yml). Choose **Run workflow**, branch **main**, signing **none**. Tags matching `v*` also request test builds. Enable Actions and check runner availability and billing first. The workflow uses Windows, Linux and two macOS architectures. There is no publish or store upload step.
2. Open the run and check **validate**. A successful run provides separate downloadable artifact ZIPs at the bottom. Extract the outer ZIP first. Artifacts expire according to your repository settings. Keep an independent copy of approved builds.
3. For the M5 use **mac-arm64**. For Intel use **mac-x64**. Open the DMG, drag Photonarium into Applications, eject the disk and launch from Applications. No development tools are needed on either Mac. The test builds use local ad hoc signatures. Gatekeeper may block unnotarized downloads. Use a Developer ID signed and notarized build for normal installation.
4. **win-x64** contains Setup (per-user installer), Portable (run the EXE directly) and APPX for Partner Center. Unsigned EXEs may show publisher warnings. F11 toggles fullscreen on Windows and Linux. Use the View menu on Mac. **linux-x64** contains DEB and AppImage. Install DEB with your package manager or mark the AppImage executable. FUSE and a working Chromium sandbox are required for AppImage on some distributions.
5. **Android** contains a debug APK for test devices and a release AAB for Play. Keep the signing key consistent for in-place updates. Debug builds from different runners can have different keys. Export projects before uninstalling. **iPadOS-iOS** defaults to an unsigned Xcode archive for build verification only. Use the signed test option below for an installable IPA on registered devices, or arrange TestFlight separately with approval.
6. **Web-and-offline-kit** contains the standalone HTML, teaching kit and static site. The browser version remains independent.

Use **Export → Setup JSON** before switching browser, app, profile or device. Choose **Photonarium menu → Import JSON** in the destination. Each application has its own local storage. Portable refers to launching without installation. It still stores autosaves on the host. There is no cloud synchronization. For touch use one finger to orbit empty space, two to pan and pinch, a finger or stylus to move an optic, and the rotation tool or inspector to turn it. Tap tiles to place or start a horizontal drag from the library. Phone side panels collapse. Use the project dropdown to save. Mobile exports use the system share sheet.

## Build on Windows

Use Node 24 or a compatible recent Node release, npm and Windows SDK tooling. The commands start in the repository root. Each shell has a separate npm lockfile. The existing web frontend, physics code and asset directory remain authoritative.

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd run package
npm.cmd run test:portable
npm.cmd ci --prefix desktop
node desktop/stage.mjs
npm.cmd --prefix desktop run bundle -- --win --x64
node desktop/check.mjs
node desktop/portable-check.mjs packages/desktop/Photonarium-0.1.0-Portable-x64.exe
```

Electron uses the original single-file build unchanged. BrowserWindow keeps sandboxing and context isolation, delegates open and save dialogs to Chromium and blocks remote requests. Only HTTPS citations listed in the manual are handed off to a browser. Electron keeps Chromium consistent across desktop targets. The tradeoff is larger packages than a system WebView. The mobile wrapper uses Capacitor 8 with WKWebView and Android WebView. It reuses the same Vite entry with a mobile stylesheet, gesture adapter and native export adapter. The worker, Three.js and optical engine are shared.

For Android use JDK 21, set JAVA_HOME and ANDROID_HOME, and install SDK platform 36 and build tools 35 and 36. In this workspace the authorized local setup is under ignored `artifacts/jdk21` and `artifacts/sdk`. For clean machines follow [Capacitor setup](https://capacitorjs.com/docs/getting-started/environment-setup). Run the root build first.

```powershell
npm.cmd ci --prefix mobile
node mobile/build.mjs
Push-Location mobile
npx.cmd cap sync android
Pop-Location
.\mobile\android\gradlew.bat -p mobile/android assembleDebug bundleRelease
```

Look under `mobile/android/app/build/outputs`. To test responsive layouts install Playwright WebKit with `npx playwright install webkit` and run `node mobile/check.mjs` with Chrome installed. The Windows developer edits and commits the iOS project here. The Apple runner handles sync, Swift packages, Xcode archive and optional local IPA export. Regenerate icons from the supplied brand mark with `node desktop/icons.mjs` after installing desktop dependencies. Before a version tag, synchronize root, desktop and mobile versions, Android versionName, Xcode MARKETING_VERSION and the release filenames. Increment platform build numbers above previous submissions. Run numbers are defaults and must be checked before a store upload.

## Signing and publication

Use a protected GitHub environment named **signing** with required reviewers and trusted branch restrictions. Keep **testing** free of signing material. Use environment secrets, never commit key files, passwords or tokens. Encode binary files as single-line base64. A signing selection is for one target per manual run. Inspect the output signatures before distributing. Tags use no credentials.

| Choice | Required setup |
| --- | --- |
| windows | Set WIN_PFX and WIN_PASSWORD for compatible certificate signing. Use repository variables STORE_IDENTITY, STORE_PUBLISHER and STORE_DISPLAY exactly as reserved in Partner Center. The default APPX values are placeholders. Confirm publisher and certificate match and run Windows App Certification Kit before submitting. |
| mac | Developer ID Application certificate with private key in MAC_P12 and MAC_PASSWORD. Set APPLE_ID and an app-specific APPLE_PASSWORD plus variable APPLE_TEAM_ID. This mode asks Apple to notarize and staple the direct build. |
| mas | Supply MAS_P12, MAS_PASSWORD, INSTALLER_P12, INSTALLER_PASSWORD and MAS_PROFILE. Use Mac App Distribution and Mac Installer Distribution credentials and the matching app profile. Verify sandbox entitlements and user-selected file access with a signed build. See [Electron MAS guidance](https://www.electronjs.org/docs/latest/tutorial/mac-app-store-submission-guide). |
| ios-test or ios-store | Supply IOS_P12, IOS_PASSWORD, variable APPLE_TEAM_ID, and either IOS_ADHOC with registered device IDs or IOS_STORE for App Store Connect. Both require an Apple Distribution identity. Keep export local. Install ad hoc through an approved device deployment channel. No IPA from the store option is directly installable. |
| android | Supply UPLOAD_KEY, UPLOAD_ALIAS, UPLOAD_STORE_PASSWORD and UPLOAD_KEY_PASSWORD. Protect and back up the Play upload key. For local builds set UPLOAD_KEYSTORE to an absolute path instead of supplying base64. |

Confirm rights to the proposed identifier **app.photonarium.lab**, publisher names and support address before registration. Verify current [Apple SDK requirements](https://developer.apple.com/news/upcoming-requirements/) and [Google Play target requirements](https://developer.android.com/google/play/requirements/target-sdk). Apple Developer, Microsoft Partner Center and Play Console accounts and store review remain owner tasks. Review [privacy](PRIVACY.md), [listing copy](LISTING.md), signing, screenshots, licenses, accessibility, age ratings and export compliance before any submission. No account creation, certificate purchases or store publication are automated.

## Local compatibility evidence

The original 0.1.0 offline file and staged desktop HTML both have SHA-256 `F0D6E8C180844A15141CFFB1ECADC5397F13B5549ED3489410756D8546548BFF`. The original passed 22 offline Chrome scenarios. The [existing performance report](../docs/PERFORMANCE.md) covers the web version. The new checks cover a narrower set of native operations.

* Windows x64 with RTX 3070 Ti, Electron 45.8.2. Packaged app started with ANGLE D3D11 hardware rendering and 3.34 mW. A drag ended at 50 mm and undo restored −34 mm. The 57-point sweep took 168 ms in one run. Imported finite-detector data restored at 1.98 mW after reload. Mean absolute change from the 1440 × 900 Chrome reference was 1.03 levels per RGBA channel out of 255. Process working sets at one sample were approximately 99 MiB browser, 178 MiB GPU, 48 MiB utility and 135 MiB renderer. Shared pages can overlap. These figures do not measure dedicated GPU memory. The portable launcher also completed a separate 57-point sweep. Installer generated, installation and removal untested. MakeAppx unpacked the unsigned Store package.
* Android debug APK v2 signature verified. AAB is unsigned. The owner reports a physical Android pass. Device, OS, build hash and individual checks were not recorded. Chrome and Playwright WebKit each ran the mobile layout at 1194 × 834, 820 × 1180, 390 × 844 and 844 × 390. Checks included guide selection and a 63-point diffraction sweep. Chrome also exercised two-contact zoom. A first WebKit run failed and the full rerun passed. These simulations cannot establish native performance.
* Native Linux, Intel Mac, Apple Silicon, iPhone and iPad remain unverified. No Mac compilation is required locally. On real devices compare prism appearance, drag and undo, normal and high-DPI displays, external keyboard, stylus, rotate and pinch, orientation changes, safe areas, share and reopen JSON, PNG and CSV, restored settings, offline manual and all guides. Repeat the 57-step sweep and the 31-guide cycle three times. Record frame pacing, memory, device temperature warnings, battery drain and responsiveness during at least 20 minutes of use. Test backgrounding and graphics context recovery. Report OS, hardware, build, reproduction steps and the exported setup. Device thermal behavior, Apple Pencil and mobile sharing still require those checks.
