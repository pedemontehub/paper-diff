#!/usr/bin/env bash
# Construye el sitio en docs/: un blueprint por cada blueprints/<id>.json listado en blueprints/indice.json, más la portada.
set -euo pipefail
cd "$(dirname "$0")"
S=.claude/skills/leer-paper/scripts
for id in $(python3 -c "import json;print(' '.join(p['id'] for p in json.load(open('blueprints/indice.json'))['papers']))"); do
  python3 -I "$S/build_blueprint.py" "blueprints/$id.json" "docs/$id.html"
done
python3 -I "$S/build_portal.py" blueprints/indice.json docs/index.html
cp brand/svg/paper-diff-favicon.svg docs/favicon.svg
