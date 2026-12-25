#!/usr/bin/env bash
# Build de producción Android: prebuild + firma release + APK/AAB.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CRED="$ROOT/credentials"
PROPS="$CRED/keystore.properties"
KS="$CRED/meridian-release.keystore"

if [ ! -f "$PROPS" ] || [ ! -f "$KS" ]; then
  echo "[build] Faltan credenciales de firma en $CRED (keystore.properties + meridian-release.keystore)" >&2
  exit 1
fi

: "${ANDROID_HOME:=$HOME/Android/Sdk}"
: "${JAVA_HOME:=$HOME/.jdks/jdk-17.0.12+7}"
export ANDROID_HOME ANDROID_SDK_ROOT="$ANDROID_HOME" JAVA_HOME
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

cd "$ROOT"
VERSION="$(python3 -c 'import json;print(json.load(open("app.json"))["expo"]["version"])')"
echo "[build] expo prebuild (android)..."
npx expo prebuild --platform android --clean --no-install

python3 - <<'PY'
from pathlib import Path
p = Path("android/app/build.gradle")
s = p.read_text()
if "meridianKeystoreProperties" not in s:
    s = s.replace("android {\n", '''def meridianKeystorePropertiesFile = rootProject.file("../credentials/keystore.properties")
def meridianKeystoreProperties = new Properties()
if (meridianKeystorePropertiesFile.exists()) {
    meridianKeystorePropertiesFile.withInputStream { stream ->
        meridianKeystoreProperties.load(stream)
    }
}

android {
''', 1)
    marker = "    signingConfigs {\n"
    idx = s.find(marker)
    if idx == -1:
        raise SystemExit("signingConfigs not found")
    insert_at = idx + len(marker)
    release_cfg = '''        release {
            if (meridianKeystorePropertiesFile.exists()) {
                storeFile new File(meridianKeystorePropertiesFile.parentFile, meridianKeystoreProperties["storeFile"])
                storePassword meridianKeystoreProperties["storePassword"]
                keyAlias meridianKeystoreProperties["keyAlias"]
                keyPassword meridianKeystoreProperties["keyPassword"]
            }
        }
'''
    s = s[:insert_at] + release_cfg + s[insert_at:]
    bt = s.find("buildTypes {")
    if bt == -1:
        raise SystemExit("buildTypes not found")
    rel = s[bt:].find("release {")
    if rel == -1:
        raise SystemExit("release buildType not found")
    rel_abs = bt + rel
    seg = s[rel_abs:]
    s = s[:rel_abs] + seg.replace("signingConfig signingConfigs.debug", "signingConfig signingConfigs.release", 1)
    p.write_text(s)
    print("[build] firma release configurada en build.gradle")
else:
    print("[build] firma ya configurada")
PY

cd android
./gradlew assembleRelease bundleRelease --console=plain
cd "$ROOT"
mkdir -p dist
cp android/app/build/outputs/apk/release/app-release.apk "dist/meridian-${VERSION}-release.apk"
cp android/app/build/outputs/bundle/release/app-release.aab "dist/meridian-${VERSION}-release.aab"
echo "[build] OK:"
ls -lh "dist/meridian-${VERSION}-release.apk" "dist/meridian-${VERSION}-release.aab"
