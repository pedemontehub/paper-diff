"""Arma la galería de familias de íconos: inserta base.js y los archivos de opciones en la plantilla.

Uso: python3 -I build.py <plantilla.src.html> <base.js> <salida.html> <recomendada|null> <orden: n,n,...> <archivo.js ...>
  recomendada: «n» interno de la familia que lleva la etiqueta «Recomendada», o null
  orden: los «n» internos en el orden de presentación; la posición es el número que ve el usuario
"""
import json
import os
import re
import sys

src, base, out, recomendada, orden = sys.argv[1:6]
files = sys.argv[6:]
tpl = open(src, encoding="utf-8").read()
code = []
for path in [base] + files:
    js = open(path, encoding="utf-8").read()
    name = os.path.basename(path)
    if "<!--" in js:
        sys.exit(f"{name}: contiene «<!--»")
    js = re.sub(r"</(script)", r"<\\/\1", js, flags=re.I)
    # Un <script> por archivo: un error de sintaxis en uno no tapa al resto. base.js define window.BASE.
    code.append(f"<script>\n/* {name} */\n" + (js if path == base else f"try {{\n{js}\n}} catch (e) {{ console.error('{name}', e); }}") + "\n</script>")
parts = {
    "<script>\n/*OPCIONES*/\n</script>": "\n".join(code),
    "/*RECOMENDADA*/null": recomendada,
    "/*ORDEN*/[]": json.dumps([int(x) for x in orden.split(",")]),
}
for k in parts:
    assert tpl.count(k) == 1, k
page = re.sub("|".join(re.escape(k) for k in parts), lambda m: parts[m.group(0)], tpl)
open(out, "w", encoding="utf-8").write(page)
print(f"{len(files)} archivos de opciones, {len(page)} bytes → {out}")
