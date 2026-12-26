# App icon and splash screen

`app.json` is the source of truth for the native assets. The selected custom artwork features the Persian letter **س** with a calendar/check-mark motif. Replace or regenerate the files below and create a new native development/production build; reloading JavaScript in Expo Go does not replace the installed app's icon or splash screen.

## Main and iOS icon

- `assets/images/icon.png` is the main icon and is configured as a square **1024 × 1024 PNG**.
- `expo.ios.icon` now points directly to `./assets/images/icon.png`, so iOS uses the same selected artwork without the legacy icon-composer directory.
- Keep the image square and opaque for Apple's icon requirements.

## Android adaptive icon

The `expo.android.adaptiveIcon` settings use these files:

- `assets/images/android-icon-foreground.png` — transparent foreground artwork, **512 × 512**, derived from the selected icon and kept inside Android's adaptive-icon safe area.
- `assets/images/android-icon-background.png` — matching blue/teal gradient background, **512 × 512**.
- `assets/images/android-icon-monochrome.png` — transparent monochrome/themed-icon artwork, **432 × 432**.
- `backgroundColor` is `#123B67`; the configured background image takes precedence when present.

## Splash screen

The `expo-splash-screen` plugin in `app.json` uses:

- image: `./assets/images/splash-icon.png` (**1024 × 1024 PNG**)
- `imageWidth`: `200`
- `resizeMode`: `contain`
- `backgroundColor`: `#0B2545`

The selected splash artwork features the same **س** and calendar/check-mark visual language as the app icon.

## Rebuild and verify

From the repository root, run the appropriate native build, for example:

```sh
npx expo config --type public
npx expo run:android
# or use the EAS build command for your chosen profile
```

For iOS, use `npx expo run:ios` on a supported macOS environment or an EAS iOS build. If you run `npx expo prebuild`, back up any customized native files first; prebuild can regenerate native project files. Verify the icon and splash on a physical device or emulator after installing the new build.
