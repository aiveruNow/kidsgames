#!/usr/bin/env bash
# Writes the signing key from GitHub Actions secrets to a private temporary file.
set -euo pipefail
fail() { echo "::error title=Signing key::$1"; exit 1; }
[[ -n "${TV_KEYSTORE_BASE64:-}" ]] || fail "The secret TV_KEYSTORE_BASE64 is missing. Add it under Settings > Secrets and variables > Actions. See android-tv/README.md."
export TV_KEYSTORE_PASSWORD=${TV_KEYSTORE_PASSWORD:-android}
store="$RUNNER_TEMP/tv-signing.jks"
umask 077
printf %s "$TV_KEYSTORE_BASE64" | tr -d '[:space:]' | base64 -d > "$store" 2>/dev/null || fail "TV_KEYSTORE_BASE64 is not valid base64."
info=$(LC_ALL=C keytool -J-Duser.language=en -list -v -keystore "$store" -storepass:env TV_KEYSTORE_PASSWORD 2>/dev/null) ||
  fail "The keystore could not be opened. Check TV_KEYSTORE_BASE64, and TV_KEYSTORE_PASSWORD if the password is not the default."
[[ $(grep -c '^Entry type: PrivateKeyEntry' <<< "$info") == 1 ]] || fail "The keystore must hold exactly one private key."
print=$(sed -n 's/^[[:space:]]*SHA256: //p' <<< "$info" | head -n 1 | tr -d ':' | tr 'A-F' 'a-f')
echo "TV_DEBUG_STORE=$store" >> "$GITHUB_ENV"
echo "Signing certificate SHA-256: \`$print\`" | tee -a "$GITHUB_STEP_SUMMARY"
