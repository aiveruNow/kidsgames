#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME}}
bt="$sdk/build-tools/35.0.0"
jar="$sdk/platforms/android-35/android.jar"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir -p "$out"/{classes,res/drawable-nodpi,res/drawable-xhdpi,assets/games,assets/shared} android-tv/build
python3 android-tv/tools/brand.py "$out/res"
# Only the host packer needs this jar. Android supplies org.json at runtime.
json=${TV_JSON_JAR:-"$out/json.jar"}
if [[ ! -e "$json" ]]; then
  curl -fsSL https://repo.maven.apache.org/maven2/org/json/json/20240303/json-20240303.jar -o "$json"
fi
echo "3cf6cd6892e32e2b4c1c39e0f52f5248a2f5b37646fdfbb79a66b46b618414ed  $json" | sha256sum -c -
source android-tv/connect/deps.sh
cp android-tv/connect/NOTICE.txt "$out/assets/"
cp android-tv/connect/manifest.webmanifest "$out/assets/"
qr=${TV_QR_ARCHIVE:-"$out/jsqr.tgz"}
if [[ ! -f "$qr" ]]; then
  curl -fsSL "https://registry.npmjs.org/jsqr/-/jsqr-1.4.0.tgz" -o "$qr"
fi
cp android-tv/connect/pair.html "$out/assets/"
python3 android-tv/tools/controller.py "$out/assets/controller.html" "$qr"
cat android-tv/connect/{rtc,tv-rtc}.js > "$out/assets/cloud.js"
python3 android-tv/tools/webremote.py "$out/assets"
host="$out/host"
mkdir "$host"
java -m jdk.compiler/com.sun.tools.javac.Main -cp "$json" -d "$host" android-tv/src/{Catalog,ContentStore,AppUpdate}.java android-tv/tools/Pack.java android-tv/tests/*.java
java -cp "$host:$json" dk.kidsgames.tv.preview.Pack "$out/assets"
java -cp "$host:$json" dk.kidsgames.tv.preview.UpdateTest "$out/assets"
java -cp "$host:$json" dk.kidsgames.tv.preview.AppUpdateTest
if [[ -n "${TV_DEMO_DIR:-}" ]]; then
  cp "$TV_DEMO_DIR"/demo{1,2}.kpg "$out/assets/"
fi
cp android-tv/player/index.html "$out/assets/player.html"
"$bt/aapt2" compile --dir "$out/res" -o "$out/res.zip"
"$bt/aapt2" link --rename-manifest-package dk.kidsgames.kuttiplay -I "$jar" --manifest android-tv/AndroidManifest.xml -A "$out/assets" -0 mp3 -o "$out/app.apk" "$out/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -cp "$connectCP" -bootclasspath "$jar:$bt/core-lambda-stubs.jar" -d "$out/classes" android-tv/src/*.java
"$bt/d8" --min-api 26 --lib "$jar" --output "$out" "$out"/classes/dk/kidsgames/tv/preview/*.class "${deps[@]}"
(cd "$out" && zip -q app.apk classes.dex)
"$bt/zipalign" -f 4 "$out/app.apk" "$out/aligned.apk"
# One fixed key for every build, so Android accepts each APK as an update.
key=${TV_DEBUG_STORE:-android-tv/signing/kuttiplay.jks}
apk=android-tv/build/Kidsgames-TV.apk
"$bt/apksigner" sign --ks "$key" --ks-pass pass:android --out "$apk" "$out/aligned.apk"
"$bt/apksigner" verify --verbose --print-certs "$apk"
"$bt/aapt2" dump badging "$apk" | grep -E 'package:|leanback|launchable'
