# App icon and splash screen

`app.json` is the source of truth for the native assets. Replace the files below (or change the corresponding paths), then create a new native development/production build. Reloading JavaScript in Expo Go does not replace the installed app's icon or splash screen.

## Main and iOS icon

- Replace `assets/images/icon.png` with a square **1024 × 1024 PNG**. This is the main `expo.icon` asset.
- The current iOS configuration, `expo.ios.icon`, points to `assets/expo.icon/`. That directory contains `icon.json` and the images referenced by it. Replace those images and edit `icon.json` if you use the iOS icon-composer format.
- For a single-PNG iOS icon, you can instead set `expo.ios.icon` to `./assets/images/icon.png` and remove the iOS icon-composer directory reference. Keep the image at 1024 × 1024 and avoid transparency where Apple requires an opaque icon.

## Android adaptive icon

The `expo.android.adaptiveIcon` settings use these files:

- `assets/images/android-icon-foreground.png` — transparent foreground artwork, currently 512 × 512.
- `assets/images/android-icon-background.png` — background artwork, currently 512 × 512.
- `assets/images/android-icon-monochrome.png` — transparent monochrome/themed-icon artwork, currently 432 × 432.

Replace all three with your artwork, keeping the foreground and monochrome important content inside Android's adaptive-icon safe zone. You can also change `backgroundColor` in `app.json`; the configured background image takes precedence when present.

## Splash screen

The `expo-splash-screen` plugin in `app.json` currently uses:

- image: `./assets/images/splash-icon.png`
- `imageWidth`: `76`
- `backgroundColor`: `#208AEF`

Replace `splash-icon.png` with your splash artwork (a transparent square PNG works well), then adjust `imageWidth` and `backgroundColor` as needed. If you use another image, update the plugin's `image` path instead.

## Rebuild and verify

From the repository root, run the appropriate native build, for example:

```sh
npx expo config --type public
npx expo run:android
# or use the EAS build command for your chosen profile
```

For iOS, use `npx expo run:ios` on a supported macOS environment or an EAS iOS build. If you run `npx expo prebuild`, back up any customized native files first; prebuild can regenerate native project files. Verify the icon and splash on a physical device or emulator after installing the new build.
