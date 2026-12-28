# Kidsgames TV · Hej Banan

Offline prototype for Android TV 8.0+ (API 26). Java activity and a hardware-accelerated system WebView. No Internet permission. The APK bundles Hej Banan, animal recordings, Tamil vocabulary, and the shared game scripts. Saves are local to the app and separate from the website.

Use the D-pad and OK to open one of 15 category previews. OK or Back closes the preview. Select Spil or Spil med FPS on the featured banner to open Hej Banan, then select Spil. OK jumps. Back returns to the previous screen or exits from the launcher. Android System WebView must be installed and enabled.

## Build a test APK

On Linux with JDK 17, Android SDK platform 35, build-tools 35.0.0, ImageMagick 6, DejaVu Sans and zip, set ANDROID_HOME and run from the project root:

    TV_DEBUG_STORE="$HOME/kidsgames-debug.jks" bash android-tv/build.sh
    adb install -r android-tv/build/Kidsgames-TV.apk

Keep the debug keystore outside Git. Only use it for testing. Without TV_DEBUG_STORE the script creates a temporary signing key for each build. Switching keys requires uninstalling the previous prototype, which erases local progress. Do not use this key or package ID for Play releases.

For a Chromecast, transfer the APK to the TV and open it with a file manager, or use ADB from a paired computer. The app appears under Kidsgames TV. No web deployment is needed.

## TV 0.4 – GitHub content updates

Select Opdater on the home screen and confirm the download. The app reads the public Git tree for main using the GitHub API and fetches changed assets from raw.githubusercontent.com at that commit only. It checks Git blob IDs, switches the local index after all downloads succeed and preserves the WebView storage origin. No GitHub account or token is needed on the TV. The API can rate-limit frequent checks. Offline play uses the latest installed files.

Push TV content only from trusted sources. Treat write access to main as permission to publish executable web content. The trust boundary is GitHub HTTPS and repository permissions. There is no independent release signature for these files. Keep the existing paths, the update control, and the HTML entry points compatible. The client supports the TV catalog, TV CSS/JS, Hej Banan and shared scripts and Tamil vocabulary, up to 32 MiB. A new APK is required for Java, permissions, native integration or changing this content scope. Gendan in the update dialog resets the bundled content without clearing local game data.
