#!/usr/bin/env bash
# Prepara un Linux de CI (GitHub Actions, ubuntu-latest) para los tests, la web y build.sh.
# Los runners ya traen Android SDK, JDK 17, Node y Python: solo se instala lo que falte.
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Falta ANDROID_HOME}}"
need=()
[ -f "$SDK/platforms/android-35/android.jar" ] || need+=("platforms;android-35")
[ -x "$SDK/build-tools/35.0.0/aapt2" ] || need+=("build-tools;35.0.0")
if [ ${#need[@]} -gt 0 ]; then
  echo "Instalando: ${need[*]}"
  (set +o pipefail; yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" "${need[@]}" >/dev/null)
fi
[ -f "$SDK/platforms/android-35/android.jar" ] && [ -x "$SDK/build-tools/35.0.0/aapt2" ] || { echo "No se pudo instalar el SDK"; exit 1; }
JDK="${JAVA_HOME_17:-${JAVA_HOME_17_X64:-}}"
[ -n "$JDK" ] && [ -x "$JDK/bin/javac" ] || { echo "Falta JDK 17 (JAVA_HOME_17_X64)"; exit 1; }
node -e 'if (+process.versions.node.split(".")[0] < 20) { console.error("Node " + process.version + ": hace falta 20+"); process.exit(1) }'
# las katas de Python se comprueban con numpy
# (en un venv: los tests ejecutan Python con -I, que ignora los paquetes instalados con --user)
[ -x .venv/bin/python ] || python3 -m venv .venv
.venv/bin/python -c "import numpy" 2>/dev/null || .venv/bin/pip install --quiet numpy
# el simulador Dársena es un submódulo público: se compila dentro de la web y del APK
git submodule update --init --depth 1 simulador
(cd app && npm ci --no-audit --no-fund)
echo "SDK $SDK · JDK $JDK · Node $(node --version) · $(.venv/bin/python --version) con numpy"
