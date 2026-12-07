#!/usr/bin/env bash
# Construye el sitio en docs/: un blueprint por paper de blueprints/indice.json, miniaturas de cada lámina y la portada.
set -euo pipefail
cd "$(dirname "$0")"
S=.claude/skills/leer-paper/scripts
mkdir -p docs
for id in $(python3 -c "import json;print(' '.join(p['id'] for p in json.load(open('blueprints/indice.json'))['papers']))"); do
  python3 -I "$S/build_blueprint.py" "blueprints/$id.json" "docs/$id.html"
  python3 -I tools/standalone.py "docs/$id.html"
done
cp brand/svg/paper-diff-favicon.svg docs/favicon.svg
cp brand/png/paper-diff-social-preview.png docs/social-preview.png
# Miniaturas: necesitan Node y Playwright; si no están, la portada se arma igual, sin imágenes nuevas.
if command -v node >/dev/null && node -e "require('playwright')" 2>/dev/null; then
  node tools/thumbs.js
else
  echo "AVISO: sin Playwright, se conservan las miniaturas que ya hay en docs/thumbs/"
fi
python3 -I tools/build_portal.py
