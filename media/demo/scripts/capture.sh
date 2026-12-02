#!/usr/bin/env bash
# Captura de un corte (T-096, T-110) en el stack E2E propio, con datos, OIDC y proveedores de prueba.
# Uso: bash media/demo/scripts/capture.sh [demo|trailer]   (por defecto demo)
# Copia el ritmo al buzón de control del proyecto, ejecuta solo el test del corte en desktop y trae los cuadros y
# marcas a media/demo/build/capture (demo) o build/capture-trailer (tráiler). Se ejecuta desde Git Bash en la raíz.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$ROOT"
CUT="${1:-demo}"
field() { node media/demo/scripts/cuts.mjs "$CUT" "$1"; }
PACING="$(field pacing)" || { echo "capture.sh: corte desconocido: $CUT" >&2; exit 2; }
CONTROL="$(field control)"
GREP="$(field grep)"
CAPTURE="$(field capture)"
node media/demo/scripts/pacing.mjs --cut "$CUT"
PROJECT="starter-e2e-t110-$CUT-$(date +%s)-$$"
mkdir -p "e2e/artifacts/$PROJECT/control"
cp "media/demo/build/$PACING" "e2e/artifacts/$PROJECT/control/$CONTROL"
COMPOSE_ENV_FILES="${COMPOSE_ENV_FILES:-.env.example}" STARTER_E2E_PROJECT="$PROJECT" \
  bash scripts/e2e.sh --grep "$GREP" --project desktop
source_dir="$(ls -d e2e/artifacts/"$PROJECT"/test-results/*/demo-capture | head -1)"
[[ -d "$source_dir" ]] || { echo 'capture.sh: no demo-capture directory' >&2; exit 1; }
rm -rf "media/demo/build/$CAPTURE"
mkdir -p media/demo/build
cp -r "$source_dir" "media/demo/build/$CAPTURE"
cp "e2e/artifacts/$PROJECT/control/$CONTROL" "media/demo/build/$CAPTURE/pacing.json"
echo "ok media/demo/build/$CAPTURE ($(ls "media/demo/build/$CAPTURE/frames" | wc -l) cuadros) desde $PROJECT"
