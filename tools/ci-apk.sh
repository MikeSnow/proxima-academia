#!/usr/bin/env bash
# Release de Atalaya: compila con la clave de verdad y deja dist/Proxima-<versión>.apk (lo que publica).
set -euo pipefail
cd "$(dirname "$0")/.."
bash build.sh
V=$(sed -n 's/^VERSION_NAME=//p' build.sh)
mkdir -p dist
cp build/proxima.apk "dist/Proxima-$V.apk"
rm -f keystore/pass.txt
ls -la dist/
