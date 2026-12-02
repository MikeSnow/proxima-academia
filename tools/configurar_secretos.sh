#!/usr/bin/env bash
# Configura (una sola vez) el environment «release» del repo privado con los secretos de firma.
# Ejecútalo TÚ en tu PC (Git Bash), con gh autenticado: la clave nunca sale de tu máquina salvo hacia GitHub.
#   bash tools/configurar_secretos.sh
# Telegram y el token de publicación se configuran con las herramientas de Atalaya:
#   python tools/telegram_setup.py        (en el repo atalaya)
#   python tools/publish_token_setup.py   (ATALAYA_PUBLISH_TOKEN, Contents: read/write en el repo de releases)
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=MikeSnow/proxima-academia
[ -f keystore/proxima.jks ] && [ -f keystore/pass.txt ] || { echo "Falta keystore/: ejecuta antes ./build.sh"; exit 1; }
gh api -X PUT "repos/$REPO/environments/release" -f "deployment_branch_policy[protected_branches]=false" \
  -F "deployment_branch_policy[custom_branch_policies]=true" >/dev/null
gh api -X POST "repos/$REPO/environments/release/deployment-branch-policies" -f name=main >/dev/null 2>&1 || true
base64 -w0 keystore/proxima.jks | gh secret set ATALAYA_SIGNING_KEYSTORE --env release -R "$REPO"
tr -d '\r\n' < keystore/pass.txt | gh secret set ATALAYA_SIGNING_STORE_PASSWORD --env release -R "$REPO"
tr -d '\r\n' < keystore/pass.txt | gh secret set ATALAYA_SIGNING_KEY_PASSWORD --env release -R "$REPO"
printf 'proxima' | gh secret set ATALAYA_SIGNING_KEY_ALIAS --env release -R "$REPO"
echo "Secretos de firma listos en $REPO (environment release)."
echo "IMPORTANTE: guarda una copia de keystore/ fuera del PC. Sin ella no se podrán publicar actualizaciones."
