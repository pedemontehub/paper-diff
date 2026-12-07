"""Deja cada blueprint de docs/ como documento HTML completo para servirlo fuera de claude.ai.

La plantilla genera páginas sin <!doctype>: claude.ai las envuelve al publicar. En GitHub Pages, sin doctype el navegador
entra en modo de compatibilidad (quirks). Este paso antepone doctype, charset, viewport, favicon y metadatos para compartir.
Es idempotente: si la página ya empieza con <!doctype, no la toca.

Uso: python3 -I tools/standalone.py docs/<id>.html [...]
"""

import html
import re
import sys


def main(rutas):
    for ruta in rutas:
        with open(ruta, encoding="utf-8") as f:
            pag = f.read()
        if pag.lstrip().lower().startswith("<!doctype"):
            continue
        m = re.search(r"<title>(.*?)</title>", pag, re.S)
        titulo = html.unescape(m.group(1).strip()) if m else "paper-diff.io"
        t = html.escape(titulo + " · paper-diff.io", quote=True)
        cab = ('<!doctype html>\n<html lang="es">\n<meta charset="utf-8">\n'
               '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
               '<link rel="icon" href="favicon.svg" type="image/svg+xml">\n'
               f'<meta property="og:title" content="{t}">\n<meta property="og:site_name" content="paper-diff.io">\n'
               '<meta property="og:image" content="social-preview.png">\n')
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(cab + pag)
        print("documento completo →", ruta)


if __name__ == "__main__":
    main(sys.argv[1:])
