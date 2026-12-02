#!/usr/bin/env bash
# Compila Próxima para Android sin Gradle: web (Vite) → assets → aapt2 → javac → d8 → zipalign → apksigner.
# Uso (Git Bash o Linux):  ./build.sh            → build/proxima.apk
#                          ./build.sh debug      → igual, pero depurable (chrome://inspect desde el PC)
#                          SKIP_WEB=1 ./build.sh → reutiliza app/dist sin recompilar la web
set -euo pipefail
cd "$(dirname "$0")"
DEBUG_FLAG=""
[ "${1:-}" = "debug" ] && DEBUG_FLAG="--debug-mode"

VERSION_CODE=1
VERSION_NAME=1.0.0

# Windows (Git Bash) usa aapt2.exe / d8.bat…; Linux (CI de GitHub) los mismos nombres sin extensión.
case "$(uname -s)" in MINGW*|MSYS*|CYGWIN*) EXE=.exe; BAT=.bat ;; *) EXE=""; BAT="" ;; esac
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/AppData/Local/Android/Sdk}}"
JDK="${JAVA_HOME_17:-${JAVA_HOME_17_X64:-$(ls -d "$HOME"/.jdks/jdk-17* 2>/dev/null | head -1)}}"
[ -d "$JDK" ] && export JAVA_HOME="$JDK"
[ -n "${JAVA_HOME:-}" ] && export PATH="$JAVA_HOME/bin:$PATH"
BT="$SDK/build-tools/35.0.0"
PLATFORM="$SDK/platforms/android-35/android.jar"
PY="${PYTHON:-python}"
command -v "$PY" >/dev/null 2>&1 || PY=python3

if [ -z "${SKIP_WEB:-}" ]; then
  echo "· web"
  (cd app && { [ -d node_modules ] || npm ci; } && npm run build)
fi
[ -f app/dist/index.html ] || { echo "Falta app/dist: compila la web primero"; exit 1; }

rm -rf build
mkdir -p build/gen build/classes build/dex build/assets
cp -r app/dist build/assets/www

echo "· recursos"
"$BT/aapt2$EXE" compile --dir android/res -o build/res.zip
"$BT/aapt2$EXE" link -o build/unsigned.apk -I "$PLATFORM" \
  --manifest android/AndroidManifest.xml -A build/assets --java build/gen \
  --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" $DEBUG_FLAG \
  build/res.zip

echo "· java"
javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 \
  -bootclasspath "$PLATFORM" -classpath "$BT/core-lambda-stubs.jar" -d build/classes \
  $(find android/src build/gen -name '*.java')

echo "· dex"
"$BT/d8$BAT" --release --min-api 24 --lib "$PLATFORM" --output build/dex $(find build/classes -name '*.class')

"$PY" - <<'EOF'
import zipfile
with zipfile.ZipFile("build/unsigned.apk", "a", zipfile.ZIP_DEFLATED) as z:
    z.write("build/dex/classes.dex", "classes.dex")
EOF

echo "· firma"
if [ ! -f keystore/proxima.jks ]; then
  # Clave local (solo para probar en tu móvil). Las Releases se firman en la CI con la clave de los secretos.
  mkdir -p keystore
  "$PY" -c "import secrets; print(secrets.token_urlsafe(18))" > keystore/pass.txt
  keytool -genkeypair -keystore keystore/proxima.jks -alias proxima -keyalg RSA -keysize 2048 \
    -validity 36500 -storepass:file keystore/pass.txt -keypass:file keystore/pass.txt \
    -dname "CN=Proxima Academia RPO (uso personal)" >/dev/null
fi
"$BT/zipalign$EXE" -p -f 4 build/unsigned.apk build/aligned.apk
"$BT/apksigner$BAT" sign --ks keystore/proxima.jks --ks-key-alias proxima \
  --ks-pass file:keystore/pass.txt \
  --out build/proxima.apk build/aligned.apk
"$BT/apksigner$BAT" verify build/proxima.apk
ls -la build/proxima.apk
