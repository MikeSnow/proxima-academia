#!/usr/bin/env bash
# Solo en la CI de Atalaya (release): coloca la clave de firma de verdad donde la espera build.sh.
# Sin ella falla, a propósito: build.sh crearía una clave nueva y el APK no se instalaría encima de la app.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ATALAYA_KEYSTORE:?falta la clave de firma (secretos del environment release)}"
: "${ATALAYA_KEYSTORE_PASSWORD:?falta la contraseña de la clave}"
[ -s "$ATALAYA_KEYSTORE" ] || { echo "La clave de firma está vacía"; exit 1; }
mkdir -p keystore
cp "$ATALAYA_KEYSTORE" keystore/proxima.jks
printf '%s\n' "$ATALAYA_KEYSTORE_PASSWORD" > keystore/pass.txt
chmod 600 keystore/proxima.jks keystore/pass.txt
echo "clave de firma lista"
