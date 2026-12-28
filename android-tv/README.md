# Kidsgames TV 0.6

Android TV 8.0+ (API 26), with an installed Android System WebView. The APK bundles Hej Banan, all four Riyana games and offline recordings. Saves are local to the app. Internet access is used for optional GitHub updates.

Use the D-pad and OK. Down from Spil opens the Riyana row. Back returns to the selected game. The remaining categories are previews. Only the 0.6+ launcher requests the Riyana row so earlier versions still work.

## Build a test APK

On Linux with JDK 17, Android SDK platform 35, build-tools 35.0.0, ImageMagick 6, DejaVu Sans and zip, set ANDROID_HOME and run from the project root:

    TV_DEBUG_STORE="$HOME/kidsgames-debug.jks" bash android-tv/build.sh
    adb install -r android-tv/build/Kidsgames-TV.apk

Keep the debug keystore outside Git. Only use it for testing. Without TV_DEBUG_STORE the script creates a temporary signing key for each build. Switching keys requires uninstalling the previous prototype, which erases local progress. Do not use this key or package ID for Play releases.

For a Chromecast, transfer the APK to the TV and open it with a file manager, or use ADB from a paired computer. The app appears under Kidsgames TV. No web deployment is needed.

## TV 0.4 – GitHub content updates

Select Opdater on the home screen and confirm the download. The app reads the public Git tree for main using the GitHub API and fetches changed assets from raw.githubusercontent.com at that commit only. It checks Git blob IDs, switches the local index after all downloads succeed and preserves the WebView storage origin. No GitHub account or token is needed on the TV. The API can rate-limit frequent checks. Offline play uses the latest installed files.

Push TV content only from trusted sources. Treat write access to main as permission to publish executable web content. The trust boundary is GitHub HTTPS and repository permissions. There is no independent release signature for these files. Keep the existing paths, the update control, and the HTML entry points compatible. The client supports the TV catalog, TV CSS/JS, Hej Banan, the four Riyana games, their TV adapter and shared scripts and Tamil vocabulary, up to 32 MiB. A new APK is required for Java, permissions, native integration or changing this content scope. Gendan in the update dialog resets the bundled content without clearing local game data.
