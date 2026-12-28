#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME}}
bt="$sdk/build-tools/35.0.0"
jar="$sdk/platforms/android-35/android.jar"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir -p "$out"/{classes,res/drawable-nodpi,res/drawable-xhdpi,assets/games,assets/shared} android-tv/build
cp icons/icon-192.png "$out/res/drawable-nodpi/icon.png"
convert -size 320x180 xc:'#052b2b' icons/icon-192.png -geometry 96x96+112+10 -composite -font DejaVu-Sans-Bold -pointsize 26 -fill '#ffdf54' -gravity South -annotate +0+25 'Kidsgames TV' "$out/res/drawable-xhdpi/banner.png"
cp android-tv/catalog.html "$out/assets/"
cp android-tv/riyana.js "$out/assets/"
cp -R games/hej-banan games/prinsesse-{find-tallet,hvor-mange,laer-tallene,smykkeskrinet} "$out/assets/games/"
cp android-tv/tv.{css,js} "$out/assets/games/hej-banan/"
cp -R shared/{topbar.js,synth.js,tamil-words,princess} "$out/assets/shared/"
python3 - "$out/assets" <<'PYTHON'
import hashlib, json, pathlib, sys
root = pathlib.Path(sys.argv[1])
def blob(data):
    return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
files = {p.relative_to(root).as_posix():blob(p.read_bytes()) for p in root.rglob('*') if p.is_file()}
(root/'bundled.json').write_text(json.dumps(files,sort_keys=True))
PYTHON
sed -i 's|</head>|<link rel="stylesheet" href="tv.css"></head>|;s|</body>|<script src="tv.js"></script></body>|' "$out/assets/games/hej-banan/index.html"
# Native Android handles fullscreen. Leave the WebView's select popups to Android.
sed -i 's/if (requestFs \&\& !alreadyFullscreen)/if (false)/; /const arrow = .*Left.*Right.*Up.*Down/i\    if (e.target.tagName === "SELECT" \&\& !/^Arrow/.test(e.key)) return;' "$out/assets/shared/topbar.js"
"$bt/aapt2" compile --dir "$out/res" -o "$out/res.zip"
"$bt/aapt2" link -I "$jar" --manifest android-tv/AndroidManifest.xml -A "$out/assets" -0 mp3 -o "$out/app.apk" "$out/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -bootclasspath "$jar:$bt/core-lambda-stubs.jar" -d "$out/classes" android-tv/*.java
"$bt/d8" --min-api 26 --lib "$jar" --output "$out" "$out"/classes/dk/kidsgames/tv/preview/*.class
(cd "$out" && zip -q app.apk classes.dex)
"$bt/zipalign" -f 4 "$out/app.apk" "$out/aligned.apk"
key=${TV_DEBUG_STORE:-"$out/debug.jks"}
if [[ ! -f "$key" ]]; then
  keytool -genkeypair -keystore "$key" -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Android Debug,O=Android,C=US"
fi
apk=android-tv/build/Kidsgames-TV.apk
"$bt/apksigner" sign --ks "$key" --ks-pass pass:android --out "$apk" "$out/aligned.apk"
"$bt/apksigner" verify --verbose "$apk"
"$bt/aapt2" dump badging "$apk" | grep -E 'package:|leanback|launchable'
