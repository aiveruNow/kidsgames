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
# Only the host packer needs this jar. Android supplies org.json at runtime.
json=${TV_JSON_JAR:-"$out/json.jar"}
if [[ ! -e "$json" ]]; then
  curl -fsSL https://repo.maven.apache.org/maven2/org/json/json/20240303/json-20240303.jar -o "$json"
fi
echo "3cf6cd6892e32e2b4c1c39e0f52f5248a2f5b37646fdfbb79a66b46b618414ed  $json" | sha256sum -c -
host="$out/host"
mkdir "$host"
java -m jdk.compiler/com.sun.tools.javac.Main -cp "$json" -d "$host" android-tv/src/{Catalog,ContentStore}.java android-tv/tools/Pack.java android-tv/tests/*.java
java -cp "$host:$json" dk.kidsgames.tv.preview.Pack "$out/assets"
java -cp "$host:$json" dk.kidsgames.tv.preview.UpdateTest "$out/assets"
cp android-tv/player/index.html "$out/assets/player.html"
"$bt/aapt2" compile --dir "$out/res" -o "$out/res.zip"
"$bt/aapt2" link -I "$jar" --manifest android-tv/AndroidManifest.xml -A "$out/assets" -0 mp3 -o "$out/app.apk" "$out/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -bootclasspath "$jar:$bt/core-lambda-stubs.jar" -d "$out/classes" android-tv/src/*.java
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
