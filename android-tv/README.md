# KuttiPlay TV 0.13

Android TV 8+ with System WebView. The APK includes an offline snapshot. Install over a build signed with the same private key to retain progress. Keep that key outside the repository. This preview package is for testing.

## Add a game without rebuilding Android

1. Put a self-contained game in `games/my-game/index.html`. Use lowercase slugs, relative URLs and local assets. Implement D-pad and Enter. Back returns home unless `window.tvBack()` handles an internal screen and returns true. A home button can navigate to `/home`.
2. Add an entry to the games array in `tv/catalog.json`, for example
   `{"id":"my-game","title":"Mit spil","section":"Matematik","cover":"cover.webp"}`.
   The optional cover lives beside index.html. Matching sections are grouped in catalog order. Rows wrap after five games. The previews array is for placeholder categories.
3. For shared files add names or trailing-slash directories relative to shared/ in the shared array. Optional adapter names load tv/adapters/NAME.js and matching CSS if present. Use lowercase closing head and body tags for injection. Optional query supports simple key=value pairs. tv=1 is automatic.
4. Test locally, then commit the files together to main. Select Opdater. The TV only fetches changed content. Native changes and new schema versions require a new APK.

## Layout and limits

- tv/home contains the launcher markup, navigation, style and artwork. The custom Hej Banan banner and animal art use the original game resources.
- android-tv/src contains the native shell, shared catalog rules and atomic update store. android-tv/tools packages the same paths. android-tv/tests exercises offline recovery. Legacy catalog.html, tv.js, tv.css and riyana.js at the android-tv root remain for older clients.
- Use ASCII filenames with letters, digits, hyphens and underscores plus a single supported extension (see Catalog.safe). Up to 16 MiB per file, 256 MiB total, 512 KiB catalog and 8 MB complete Git tree response. All published games install together. Games share a WebView origin and storage. Only publish trusted code. Restrict write access to main. Git blob IDs check integrity against GitHub over HTTPS, with no independent release signature.
- Updates stage files by blob ID and atomically replace the active index. Gendan resets content to the APK snapshot and preserves local game storage. File checks cannot catch all runtime errors.

## Build

On Linux with JDK 17+, Android platform 35 and build-tools 35.0.0, ImageMagick, DejaVu Sans, curl and zip, set ANDROID_HOME and run from the project root

    TV_DEBUG_STORE="$HOME/kidsgames-debug.jks" bash android-tv/build.sh

The host packer uses a checksum-pinned org.json jar. Set TV_JSON_JAR to an existing copy for offline builds. Without TV_DEBUG_STORE a temporary key is generated. The script runs update tests before packaging android-tv/build/Kidsgames-TV.apk.

## TV 0.8 — YouTube

The optional videos array in tv/catalog.json takes a section label and a public YouTube channel ID. The TV requests the latest Atom feed on opening the launcher, shows up to 15 items and loads thumbnails from i.ytimg.com. Content is not pre-reviewed. Only IDs returned by the configured channel feed may launch the separate online WebView. No video files are distributed. Offline games remain available. 0.7 clients ignore the row. The embedded player page in android-tv/player is packaged with Android. Set the Google child-directed designation for the application (https://support.google.com/policies/answer/9664901). Check playback, pausing and Back on actual TV hardware before distribution.

## TV 0.9 — KuttiPlay

The launcher icon and banner are built from the inline brand vector in tv/home/index.html using Python 3, librsvg-2 and ImageMagick. The Android package name, WebView origin and GitHub repository remain stable for in-place upgrades. Keep using the original signing key. The startup animation plays on a fresh activity, respects reduced motion and can be skipped with OK. The silent 720p60 H.264 clip is packaged as a base64 mp4 field in tv/home/intro.json for compatibility with the 0.9 asset loader and plays locally.

## Connect

Press Up from Play, choose Connect and scan the single-use QR within two minutes. Use a trusted private Wi-Fi network without client isolation. The TV hosts the controller over local HTTP and WebSocket without encryption. No external service or phone installation is required. Repeat for each device (up to four sharing the same game controls). Use Connect → Afbryd alle to disconnect. Leaving the TV app closes the server. Keep the physical remote for native system prompts.

In Hej Banan, Connect mirrors the Tamil quiz and its SVG choices. Tap the word to replay it on TV. The TV resolves the first answer per round and broadcasts feedback to all pads. Wrong answers enable a restart. Older hosts retain remote-only quiz controls.

The controller build takes game names from tv/catalog.json and illustrations from tv/home. The default action is OK. Only the active Hej Banan WebView can enable HOP while ready or playing. Arrow, OK, hold and Back commands stay identical across themes.

Connect 0.13 remembers disconnected pads in memory for up to 30 minutes. On return to the same activity, the server attempts to bind the same local address and port. Afbryd alle clears the session. Find mit TV igen retries only the previous endpoint. A photo input decodes a replacement invitation for the same host locally using jsQR. Use the system camera after an IP change.
