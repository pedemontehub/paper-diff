"""Genera docs/index.html, la portada de paper-diff.io, a partir de blueprints/indice.json y de cada blueprints/<id>.json.

Uso (desde la raíz del repo):
    python3 -I tools/build_portal.py

Si existe docs/thumbs/<id>.png (lo genera tools/thumbs.js), la tarjeta muestra la miniatura del diagrama.
"""

import html
import json
import os

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
TIPOS = {"arquitectura": "Architecture", "objetivo": "Training objective", "deteccion": "Detection",
         "defensa": "Defense", "datos": "Data", "analisis": "Analysis"}
FLECHA = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" '
          'stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9"/></svg>')


def e(s):
    return html.escape(str(s or ""), quote=True)


def plano(s):
    return " ".join(str(s or "").lower().split())


def sin_tildes(s):
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def tarjeta(p, bp):
    c = bp.get("cita", {})
    tipo = bp.get("tipo", "")
    anio = str(c.get("anio", ""))
    meta = " · ".join(x for x in [c.get("autores", ""), ("arXiv " + c["arxiv"]) if c.get("arxiv") else ""] if x)
    n = lambda k: len(bp.get(k) or [])
    datos = [(n("zooms"), "components"), (n("quiz"), "questions"), (n("papers"), "references"), (n("datasets"), "datasets")]
    datos = "".join(f"<li><b>{v}</b> {t}</li>" for v, t in datos if v)
    zooms = " ".join(z.get("titulo", "") if isinstance(z, dict) else str(z) for z in (bp.get("zooms") or []))
    q = sin_tildes(plano(" ".join([bp.get("titulo", ""), bp.get("subtitulo", ""), c.get("titulo_paper", ""), c.get("autores", ""),
                                   bp.get("una_linea", ""), TIPOS.get(tipo, tipo), zooms, c.get("arxiv", "")])))
    thumb = os.path.join(RAIZ, "docs", "thumbs", p["id"] + ".png")
    img = (f'<div class="pp-img"><img src="thumbs/{e(p["id"])}.png" alt="Diagrama de {e(bp.get("titulo"))}" loading="lazy" '
           f'width="800" height="500"></div>') if os.path.exists(thumb) else ""
    return f"""
      <article class="pp" data-tipo="{e(tipo)}" data-anio="{e(anio)}" data-titulo="{e(bp.get("titulo"))}" data-q="{e(q)}">
        {img}
        <div class="pp-body">
          <div class="pp-top"><span class="pp-tipo">{e(TIPOS.get(tipo, tipo))}</span><span class="pp-anio">{e(anio)}</span></div>
          <h3><a href="{e(p["url"])}">{e(bp.get("titulo"))}</a></h3>
          <p class="pp-sub">{e(bp.get("subtitulo", ""))}</p>
          <p class="pp-meta">{e(meta)}</p>
          <p class="pp-idea">{e(bp.get("una_linea", ""))}</p>
          <ul class="pp-datos">{datos}</ul>
        </div>
        <span class="pp-ir">{FLECHA}</span>
      </article>"""


def main():
    with open(os.path.join(RAIZ, "blueprints", "indice.json"), encoding="utf-8") as f:
        idx = json.load(f)
    bps = []
    for p in idx["papers"]:
        with open(os.path.join(RAIZ, "blueprints", p["id"] + ".json"), encoding="utf-8") as f:
            bps.append((p, json.load(f)))
    cards = "".join(tarjeta(p, bp) for p, bp in bps)

    tipos = []
    for _, bp in bps:
        if bp.get("tipo") and bp["tipo"] not in tipos:
            tipos.append(bp["tipo"])
    chips = '<button class="chip" type="button" data-tipo="todos" aria-pressed="true">All</button>' + "".join(
        f'<button class="chip" type="button" data-tipo="{e(t)}" aria-pressed="false">{e(TIPOS.get(t, t))}</button>' for t in tipos)

    total = lambda k: sum(len(bp.get(k) or []) for _, bp in bps)
    stats = "".join(f"<li><b>{v}</b><span>{t}</span></li>" for v, t in [
        (len(bps), "papers"), (total("zooms"), "components zoomed in"), (total("quiz"), "quiz questions"), (total("papers"), "references mapped")])

    p0, bp0 = bps[0]
    if os.path.exists(os.path.join(RAIZ, "docs", "thumbs", p0["id"] + ".png")):
        vitrina = (f'<a class="ventana" href="{e(p0["url"])}" style="display:block;text-decoration:none">'
                   f'<div class="tb"><i></i><i></i><i></i><span>paper-diff.io/{e(p0["url"])}</span></div>'
                   f'<img src="thumbs/{e(p0["id"])}.png" alt="Lámina de {e(bp0.get("titulo"))}" width="800" height="500"></a>'
                   f'<div class="sello">Now reading · <b>{e(bp0.get("titulo"))}</b></div>')
    else:
        vitrina = ""

    with open(os.path.join(RAIZ, "tools", "portal.html"), encoding="utf-8") as f:
        tpl = f.read()
    page = (tpl.replace("<!--TARJETAS-->", cards).replace("__CHIPS__", chips).replace("__STATS__", stats)
            .replace("__VITRINA__", vitrina).replace("__N__", str(len(bps))))
    out = os.path.join(RAIZ, "docs", "index.html")
    with open(out, "w", encoding="utf-8") as f:
        f.write(page)
    print(f"{len(bps)} papers → docs/index.html")


if __name__ == "__main__":
    main()
