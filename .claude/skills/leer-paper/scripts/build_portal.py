"""Genera la portada del portal (blueprints/index.html): una tarjeta por paper de blueprints/indice.json.

Uso:
    python3 -I build_portal.py [blueprints/indice.json] [blueprints/index.html]

Cada paper sale de su blueprints/<id>.json (título, cita, tipo, una línea, cantidades) y del enlace publicado en indice.json.
"""

import html
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", "..", ".."))
TIPOS = {"arquitectura": "Arquitectura", "objetivo": "Objetivo de entrenamiento", "deteccion": "Detección",
         "defensa": "Defensa", "datos": "Datos", "analisis": "Análisis"}


def e(s):
    return html.escape(str(s or ""), quote=True)


def tarjeta(p, bp):
    c = bp.get("cita", {})
    autores = c.get("autores", "")
    meta = " · ".join(x for x in [autores, str(c.get("anio", "")), ("arXiv " + c["arxiv"]) if c.get("arxiv") else ""] if x)
    n = lambda k: len(bp.get(k) or [])
    datos = [(n("zooms"), "componentes"), (n("quiz"), "preguntas"), (n("papers"), "papers citados"), (n("datasets"), "datasets")]
    datos = "".join(f'<li><b>{v}</b> {e(t)}</li>' for v, t in datos if v)
    return f"""
    <article class="pp">
      <div class="pp-tipo">{e(TIPOS.get(bp.get("tipo"), bp.get("tipo", "")))}</div>
      <h2><a href="{e(p["url"])}">{e(bp.get("titulo"))}</a></h2>
      <p class="pp-sub">{e(bp.get("subtitulo", ""))}</p>
      <p class="pp-meta">{e(meta)}</p>
      <p class="pp-idea">{e(bp.get("una_linea", ""))}</p>
      <ul class="pp-datos">{datos}</ul>
      <a class="pp-abrir" href="{e(p["url"])}">Abrir blueprint</a>
    </article>"""


def main(src, out):
    with open(src, encoding="utf-8") as f:
        idx = json.load(f)
    base = os.path.dirname(os.path.abspath(src))
    cards = []
    for p in idx["papers"]:
        with open(os.path.join(base, p["id"] + ".json"), encoding="utf-8") as f:
            cards.append(tarjeta(p, json.load(f)))
    with open(os.path.join(HERE, "..", "assets", "portal-template.html"), encoding="utf-8") as f:
        tpl = f.read()
    page = tpl.replace("<!--TARJETAS-->", "".join(cards)).replace("__N__", str(len(cards)))
    with open(out, "w", encoding="utf-8") as f:
        f.write(page)
    print(f"{len(cards)} papers → {out}")


if __name__ == "__main__":
    a = sys.argv[1:]
    main(a[0] if a else os.path.join(ROOT, "blueprints", "indice.json"), a[1] if len(a) > 1 else os.path.join(ROOT, "blueprints", "index.html"))
