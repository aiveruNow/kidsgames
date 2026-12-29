# Download pinned build dependencies only, never on a player's device.
dep(){
  local path="$1" digest="$2" jar="$out/${1##*/}.jar"
  if [[ -f "${TV_JAR_DIR:-$out}/${path##*/}.jar" ]]; then
    cp "$TV_JAR_DIR/${path##*/}.jar" "$jar"
  else
    curl -fsSL "https://repo.maven.apache.org/maven2/$path.jar" -o "$jar"
  fi
  echo "$digest  $jar" | sha256sum -c -
  deps+=("$jar")
}
deps=()
dep org/nanohttpd/nanohttpd/2.3.1/nanohttpd-2.3.1 de864c47818157141a24c9acb36df0c47d7bf15b7ff48c90610f3eb4e5df0e58
dep org/nanohttpd/nanohttpd-websocket/2.3.1/nanohttpd-websocket-2.3.1 8f81a852052b62dee7bb85c232e367369c3ac25fbc59fb62151e56a31aa3bb8a
dep io/nayuki/qrcodegen/1.8.0/qrcodegen-1.8.0 1d1aef3caea19387e7dd8034835054bab83db57a02b69cfc6dbc849746f0be21
connectCP=$(IFS=:; echo "${deps[*]}")
