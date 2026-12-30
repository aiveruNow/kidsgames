# KuttiPlay TV 0.17

Android TV 8+ with System WebView. The APK includes an offline snapshot. Install over a build signed with the same private key to retain progress. This preview package is for testing.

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

    bash android-tv/build.sh

The host packer uses a checksum-pinned org.json jar. Set TV_JSON_JAR to an existing copy for offline builds. Local and GitHub builds are signed with android-tv/signing/kuttiplay.jks, so they can update each other. Do not replace or delete that file, or installed apps must be uninstalled first. The key is public in this repository, so a matching signature does not prove who built an APK. Set TV_DEBUG_STORE to sign with another keystore (password `android`). The script runs update tests before packaging android-tv/build/Kidsgames-TV.apk.

## App updates

Every push to main that raises versionCode in AndroidManifest.xml publishes the APK as release tv-<versionCode>. Opdater first checks the latest release. If it is newer, the app downloads it, checks its SHA-256 and hands it to Android, which asks for confirmation and checks the signing key. The first time, Android also asks for permission to install apps from KuttiPlay. Otherwise Opdater continues with content. After an app update the content starts from the copy in the new APK. Raise versionCode for every native change, otherwise it is not published.

## TV 0.8 — YouTube

The optional videos array in tv/catalog.json takes a section label and a public YouTube channel ID. The TV requests the latest Atom feed on opening the launcher, shows up to 15 items and loads thumbnails from i.ytimg.com. Content is not pre-reviewed. Only IDs returned by the configured channel feed may launch the separate online WebView. No video files are distributed. Offline games remain available. 0.7 clients ignore the row. The embedded player page in android-tv/player is packaged with Android. Set the Google child-directed designation for the application (https://support.google.com/policies/answer/9664901). Check playback, pausing and Back on actual TV hardware before distribution.

## TV 0.9 — KuttiPlay

The launcher icon and banner are built from the inline brand vector in tv/home/index.html using Python 3, librsvg-2 and ImageMagick. The app id is dk.kidsgames.kuttiplay since 0.22 (set in build.sh, before that dk.kidsgames.tv.preview). The app id, WebView origin and GitHub repository remain stable for in-place upgrades. Keep using the original signing key. The startup animation plays on a fresh activity, respects reduced motion and can be skipped with OK. The silent 720p60 H.264 clip is packaged as a base64 mp4 field in tv/home/intro.json for compatibility with the 0.9 asset loader and plays locally.

## Connect

The Connect screen is android-tv/connect/pair.html. It shows one code at a time, for the next free color, and stays open so more phones can scan. The code is for the HTTPS page. If the TV cannot get one within 8 seconds, it shows a code for local HTTP instead. Codes are renewed before they expire. Select a monkey twice to remove its phone. A saved phone that scans again keeps its seat. The phone loads the GitHub Pages app from /kidsgames/remote/. The one-time invitation is a URL fragment. Pairing and reconnects require internet. The phone stores a separate credential in localStorage. The TV uses private Android preferences. Safari and a home-screen app may need separate pairing. Remove old slots under Enheder. Removing HTTPS devices requires internet.

The TV runs the bundled WebRTC adapter in an isolated WebView. Supabase exchanges short-lived connection descriptions (including network candidates) via kp_connect and stores hashes of device credentials. Offers expire after 40 seconds and are purged on subsequent listens. Game input and pictures travel over the WebRTC data channel. No STUN or TURN service is configured. Both devices need local connectivity. If ICE fails, return to Connect and scan the initial HTTP code on a trusted network.

Apply supabase/migrations in order for a fresh environment. Only the publishable key belongs in rtc.js. This is a private beta with a 100 TV cap. Before public rollout add admission controls and rate limits for device registration. Android builds regenerate remote/index.html, the web manifest and icons from bundled assets via tools/webremote.py. Publish remote/ together with its service worker.

Press Up from Play, choose Connect and scan the single-use QR. Use a trusted private Wi-Fi network without client isolation. The TV hosts the controller over local HTTP and WebSocket without encryption. No external service or phone installation is required. Repeat for each device (up to four sharing the same game controls). Use Connect → Enheder to forget a device. Leaving the TV app closes the server. Keep the physical remote for native system prompts.

In Hej Banan, Connect mirrors the Tamil quiz and its SVG choices. Tap the word to replay it on TV. The TV resolves the first answer per round and broadcasts feedback to all pads. Wrong answers enable a restart. Older hosts retain remote-only quiz controls.

The controller build takes game names from tv/catalog.json and illustrations from tv/home. The default action is OK. Only the active Hej Banan WebView can enable HOP while ready or playing. Arrow, OK, hold and Back commands stay identical across themes.

Connect 0.14 uses TCP port 41783 on private Wi-Fi/Ethernet while the app is visible. Save the paired page as a Safari bookmark after the first connection. Four slots persist in private Android preferences and browser localStorage. Connect → Enheder revokes a slot. The browser retries the saved address automatically. Use only a trusted LAN as HTTP and WebSocket traffic are unencrypted. After an IP change, cleared browser data or switching browsers, remove the old slot and pair again. Reserve the TV address on your router for stability.

KuttiPlay Remote 0.15 serves the web manifest and home-screen icons directly from the TV. Tap the logo in Safari for setup. Start the TV app first. The HTTP origin cannot use a service worker for an offline launch. If standalone storage is separate, scan once from inside Remote and remove the old Safari slot if unused.

## Controller SDK v1

Version 0.16 includes the phone renderer and a WebView bridge. Each game loads
`../../shared/controller.js` after the game script and supplies a
`controller/layout.json` in its own directory. The regular content updater
transfers these files. Reopen the game after installing content. New native
capabilities or new phone renderer types require a TV application release.

| Field | Values |
| --- | --- |
| version | 1 |
| title | Short display title |
| layout | pad, jump, numbers, balloons, stars, gems |
| theme | home, jungle, numbers, balloons, stars, gems |
| background, accent, base | Six-digit hex colours with # |
| sound | tap, pop, swoosh, spark, glass or none |
| sensors | Empty by default. Optional tilt and loud |

The TV maps visible answer buttons to an ordered array of labels. Mobile taps
carry an index and round ID, checked against the live buttons before clicking.
The game retains scoring and progression. See shared/controller.js for the
selectors. If these do not match or no profile is available, controls stay in
D-pad mode. Only Hej Banan activates jump while its native jumping flag is on.
Use Pile to switch back to the D-pad. Sounds are local synthesized effects,
muted with Lyd til. Profiles contain no executable code.

## Party games

Since app version 0.25 a game can give each phone its own screen.
games/gaet-mit-dyr is the reference. `KuttiRemote.connected()` returns the
connected player numbers, such as "1,3". `KuttiRemote.players(json)` takes an
array of four strings, one per player. Each is a layout message with
`profile.layout` set to `party` and a `party` object: title, text, color, ink,
image, up to four choices (image, label, off), up to two buttons, even (both buttons
look equally important) and exit (shows Tilbage). The phone draws the
pictures in party.js: art (wave, sit, ask, guess, think, sleep with who 0 to 3, cup or
an icon name), icons (one per button), ideas (up to three with icon and text, read
aloud when tapped) and bananas (0 to 3). say is a sentence for the loudspeaker
button. It is read aloud, so it must never hold a secret. Phones without a Danish
voice hide that button. Images are PNG or WebP data URLs. Each phone only receives its own
string, so secrets stay private. `KuttiController.press(key, player)` gets
`p<round>:<n>`, where n is 0 to 3 for choices and 90 or 91 for buttons. Navigate
to `/connect` to open pairing. Older apps lack `players`, so check for it.
Commit the regenerated remote/ files, version.txt included, when android-tv/connect
changes. An open HTTPS page compares its build with version.txt before it connects
and reloads itself when it is outdated.

## Sensors

Sensor controls are experiments for a future secure deployment. In a supported
secure context the user must opt in per session. Tilt uses device orientation
for left/right. Loud converts an amplitude threshold to OK on the phone.
No raw samples leave the device. Changing game, losing the connection or
hiding the page stops input. The current LAN HTTP server cannot offer these
permissions on iOS. All shipped profiles use touch only.
