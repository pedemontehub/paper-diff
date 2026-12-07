"""Genera la página HTML de un blueprint a partir de su JSON y la plantilla única (núcleo + módulos).

Uso:
    python3 -I build_blueprint.py <blueprints/citekey.json> <salida.html> [--modulos a,b] [--modulos-dir <carpeta>]

La plantilla es un núcleo (assets/blueprint-template.html) más los módulos de assets/modulos/: cada módulo es un
<nombre>.js y un <nombre>.css (puede faltar uno de los dos). Se insertan en orden alfabético en los marcadores de la
plantilla; cada .js va en su propio <script>, envuelto para que un error suyo no frene a los demás.

    --modulos a,b         inserta solo esos módulos (nombres sin extensión), para probar uno solo
    --modulos none        no inserta ninguno (el núcleo solo)
    --modulos-dir <dir>   toma los módulos de otra carpeta (para pruebas)

Revisa que estén los campos obligatorios del estándar (references/estandar.md) y avisa lo que falta. Cada problema sale
en una línea «AVISO: …»; la página se genera igual. Además de la forma de los campos, avisa (mejora 40):

    - un zoom cuyo «de» no coincide con ninguna caja de la lámina (su «+» no se dibujaría);
    - un experimento o una ablación sin «conclusion»; un «benchmark» que no nombra ninguna fila de benchmarks;
      «referencias» de una ablación que no nombran filas de su tabla;
    - un término de la ecuación sin dónde, y una fila de papers, datasets o benchmarks sin «donde»;
    - un título de zoom, experimento o ablación que rompe la regla de títulos (paréntesis o preguntas);
    - un campo de primer nivel que el estándar no conoce (casi siempre un error de tipeo);
    - una pregunta de «quiz» sin algún campo, con menos de 3 o más de 5 opciones, con «correcta» fuera de rango, con un «bloque»
      que no es basico ni paper, con un «zoom» que no es el id de ningún zoom o con un \\( sin su \\).
"""

import difflib
import html
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
TEMPLATE = os.path.join(HERE, "..", "assets", "blueprint-template.html")
MODULOS = os.path.join(HERE, "..", "assets", "modulos")
# Marcadores de la plantilla. El de JS incluye su <script> vacío: se reemplaza por un <script> por módulo.
MARK_DATA = "/*BLUEPRINT*/null"
MARK_TITLE = "__TITULO__"
MARK_CSS = "/*MODULOS_CSS*/"
MARK_JS = "<script>/*MODULOS_JS*/</script>"
REQUIRED = ["id", "titulo", "cita", "tipo", "una_linea", "organizacion", "abstract", "papers", "datasets", "benchmarks", "fases",
            "que_cambia", "evaluacion", "limitaciones", "cornell", "fuentes"]
ROLES_PAPER = {"base del método", "comparación", "origen de datos", "modelo usado", "contexto"}
# El blueprint es para entender el paper: estos campos ya no forman parte del estándar y se descartan.
DROPPED = ["tesis"]
TIPOS = {"arquitectura", "objetivo", "deteccion", "defensa", "datos", "analisis"}
COLORES = {"azul", "magenta", "gris", "oscuro"}
ENGANCHES = {"entrada", "bloque", "atencion", "final", "salida", "ffn"}
# Sub-pestañas fijas de Resultados: un experimento con uno de estos ids recibe el prefijo «exp-» en su pestaña y en el enlace.
IDS_RESULTADOS = {"principal", "ablaciones"}
# Campos de primer nivel que conoce el estándar (references/estandar.md). Otro nombre suele ser un error de tipeo;
# los que empiezan con «_» se dejan pasar (apuntes del autor del blueprint).
CAMPOS = {"id", "titulo", "subtitulo", "cita", "tipo", "una_linea", "organizacion", "abstract", "papers", "datasets", "benchmarks",
          "modelo", "reemplazos", "piezas", "perdidas", "ecuacion", "entradas", "notas", "tuberia", "fases", "zooms",
          "que_cambia", "evaluacion", "costo", "algoritmo", "hiperparametros", "implementacion", "resultados", "limitaciones",
          "cornell", "cornell_basico", "fuentes", "niveles", "para_discutir", "confusiones", "dibujar", "quiz"}
# Un título conversacional empieza con un interrogativo (con tilde): «Cómo logra que no se vean».
TITULO_PREGUNTA = re.compile(r"^\s*(cómo|qué|por qué|para qué|cuál|cuáles|cuánto|cuánta|cuántos|cuántas|dónde|cuándo|quién|quiénes)\b", re.I)


def check(bp: dict) -> list:
    # Con preguntas de opción múltiple del paper («quiz», bloque paper), «cornell» deja de ser obligatorio: la página no lo muestra.
    quiz_paper = isinstance(bp.get("quiz"), list) and any(isinstance(x, dict) and x.get("bloque") == "paper" for x in bp["quiz"])
    problems = [f"falta «{k}»" for k in REQUIRED if k not in bp and not (k == "cornell" and quiz_paper)]
    if "modelo" not in bp and "tuberia" not in bp:
        problems.append("falta «modelo» o «tuberia»")
    if bp.get("tipo") not in TIPOS:
        problems.append(f"«tipo» debe ser uno de {sorted(TIPOS)}")
    piezas = bp.get("piezas", [])
    if len(piezas) > 4:
        problems.append("más de 4 piezas: agrupalas")
    for p in piezas:
        if p.get("color") not in COLORES:
            problems.append(f"pieza {p.get('id')}: color inválido")
        if p.get("desde") not in ENGANCHES:
            problems.append(f"pieza {p.get('id')}: «desde» debe ser uno de {sorted(ENGANCHES)}")
    ids = {p.get("id") for p in piezas}
    for loss in bp.get("perdidas", []):
        for i in loss.get("entre", []):
            if i not in ids:
                problems.append(f"pérdida {loss.get('label')}: no existe la pieza «{i}»")
    if "ecuacion" in bp and "tex" not in bp["ecuacion"]:
        problems.append("la ecuación va en LaTeX: «ecuacion.tex»")
    for c in bp.get("cornell", []):
        if len(c) != 3:
            problems.append("cada ítem de «cornell» es [pregunta, respuesta, página]")
    problems += check_quiz(bp)
    # Los ids de experimentos y ablaciones nombran sus sub-pestañas, sus enlaces (#resultados--<id>) y sus slots.
    res = bp.get("resultados") or {}
    for campo, reservados in (("experimentos", IDS_RESULTADOS), ("ablaciones", set())):
        vistos = set()
        for x in res.get(campo, []):
            xid = x.get("id")
            if xid is None:
                problems.append(f"resultados.{campo}: «{x.get('titulo', '?')}» no tiene «id»")
            elif xid in vistos:
                problems.append(f"resultados.{campo}: el id «{xid}» está repetido")
            elif xid in reservados:
                problems.append(f"resultados.{campo}: el id «{xid}» es el de una sub-pestaña fija de Resultados; "
                                f"su pestaña queda como «exp-{xid}» (cambiale el id y el título)")
            vistos.add(xid)
    # Tablas con una cifra por celda: cada fila trae una celda por columna.
    for x in res.get("experimentos", []):
        cols = x.get("columnas")
        if not cols:
            continue
        quien = f"experimento «{x.get('id', '?')}»"
        for i, fila in enumerate(x.get("filas", []), 1):
            if len(fila) != len(cols):
                problems.append(f"{quien}: la fila {i} tiene {len(fila)} celdas y «columnas» tiene {len(cols)}")
        grupos = x.get("grupos_columnas")
        if grupos and sum(g[1] for g in grupos if len(g) == 2 and isinstance(g[1], int)) != len(cols):
            problems.append(f"{quien}: «grupos_columnas» no suma las {len(cols)} columnas")
        for par in x.get("comparar", []):
            if len(par) != 2 or not all(isinstance(k, int) and 0 < k < len(cols) for k in par):
                problems.append(f"{quien}: «comparar» lleva pares de posiciones de columna (baseline, método), sin la primera")
    return problems


QUIZ_CAMPOS = ("bloque", "pregunta", "opciones", "correcta", "explicacion", "fuente")
QUIZ_BLOQUES = ("basico", "paper")


def check_quiz(bp: dict) -> list:
    """Preguntas de opción múltiple del Repaso (campo opcional «quiz»). Corre con los zooms ya resueltos."""
    if "quiz" not in bp:
        return []
    quiz = bp["quiz"]
    if not isinstance(quiz, list):
        return ["«quiz» es una lista de preguntas { bloque, pregunta, opciones, correcta, explicacion, fuente, zoom (opcional) }"]
    problems = []
    zooms = {str(z.get("id")) for z in bp.get("zooms") or [] if isinstance(z, dict) and z.get("id") is not None}
    for n, x in enumerate(quiz, 1):
        if not isinstance(x, dict):
            problems.append(f"quiz: la pregunta {n} no es un objeto {{ bloque, pregunta, opciones, correcta, explicacion, fuente }}")
            continue
        quien = f"quiz: la pregunta {n}" + (f" («{str(x['pregunta'])[:50]}»)" if x.get("pregunta") else "")
        for k in QUIZ_CAMPOS:
            v = x.get(k)
            if v is None or (isinstance(v, str) and not v.strip()):
                problems.append(f"{quien} no tiene «{k}»")
        if x.get("bloque") is not None and x.get("bloque") not in QUIZ_BLOQUES:
            problems.append(f"{quien}: «bloque» = «{x.get('bloque')}» debe ser «basico» o «paper» (se muestra en «paper»)")
        ops = x.get("opciones")
        if ops is not None:
            if not isinstance(ops, list):
                problems.append(f"{quien}: «opciones» es una lista de 3 a 5 textos")
                ops = None
            else:
                if not 3 <= len(ops) <= 5:
                    problems.append(f"{quien}: tiene {len(ops)} opciones; van de 3 a 5")
                if any(not isinstance(o, str) or not o.strip() for o in ops):
                    problems.append(f"{quien}: hay una opción vacía o que no es texto")
                elif len({o.strip() for o in ops}) != len(ops):
                    problems.append(f"{quien}: hay dos opciones iguales")
        c = x.get("correcta")
        if c is not None:
            if not isinstance(c, int) or isinstance(c, bool):
                problems.append(f"{quien}: «correcta» es el índice (desde 0) de la opción correcta, un entero")
            elif ops is not None and not 0 <= c < len(ops):
                problems.append(f"{quien}: «correcta» = {c} está fuera de rango (hay {len(ops)} opciones, índices 0 a {len(ops) - 1})")
        z = x.get("zoom")
        if z not in (None, "") and str(z) not in zooms:
            cerca = difflib.get_close_matches(str(z), sorted(zooms), n=1, cutoff=0.5)
            problems.append(f"{quien}: «zoom» = «{z}» no es el id de ningún zoom, así que no hay «Ver el componente»"
                            + (f" (¿quisiste escribir «{cerca[0]}»?)" if cerca else ""))
        textos = [x.get("pregunta"), x.get("explicacion")] + (ops if isinstance(ops, list) else [])
        for t in textos:
            if isinstance(t, str) and t.count("\\(") != t.count("\\)"):
                problems.append(f"{quien}: un «\\(» sin su «\\)» (o al revés) en «{t[:40]}»")
                break
    return problems


def _una(s) -> str:
    """Etiqueta de varias líneas → una sola (label() de la plantilla)."""
    return " ".join(str(x) for x in s) if isinstance(s, list) else str(s if s is not None else "")


def _partida(s) -> str:
    """Etiqueta que la plantilla parte en renglones por los espacios y vuelve a unir (wrap() + label())."""
    return _una(s) if isinstance(s, list) else " ".join(w for w in str(s if s is not None else "").split(" ") if w)


def cajas_lamina(bp: dict):
    """Las cajas que dibuja la lámina principal, como las registra la plantilla en BPX.boxes.

    Devuelve (etiquetas, ids, hay_mas): las etiquetas de las cajas, los ids de piezas o etapas, y si hay círculos «+»
    de suma residual. Tiene que seguir a drawModel() y drawPipeline() de assets/blueprint-template.html.
    """
    etiquetas, ids, hay_mas = [], set(), False
    m = bp.get("modelo")
    if m:
        repl = {_una(r.get("op")): r for r in bp.get("reemplazos") or []}
        for it in (m.get("arriba") or []) + (m.get("abajo") or []):
            etiquetas.append(_una(it))
        for s in m.get("subcapas") or []:
            hay_mas = True                                    # cada subcapa tiene su suma residual
            etiquetas.append(_una(s.get("norm")))
            r = repl.get(_una(s.get("op")))
            etiquetas.append(_partida(r.get("por") if r else s.get("op")))   # un reemplazo cambia la etiqueta de la caja
        piezas = bp.get("piezas") or []
        pids = {p.get("id") for p in piezas}
        for p in piezas:
            etiquetas.append(_una(p.get("label")))
            ids.add(str(p.get("id")))
        for loss in bp.get("perdidas") or []:                 # la pérdida de la salida es texto, no caja
            entre = loss.get("entre")
            desde = loss.get("desde")
            if (entre and all(i in pids for i in entre)) or (desde not in (None, "salida") and desde in pids):
                etiquetas.append(_una(loss.get("label")))
        for fila in bp.get("entradas") or []:
            for parte in fila.get("partes") or []:
                if parte.get("t") != "‖":
                    etiquetas.append(_partida(parte.get("t")))
    else:
        tb = bp.get("tuberia") or []
        for carril in ([{"etapas": tb}] if isinstance(tb, list) else tb.get("carriles") or []):
            for etapa in carril.get("etapas") or []:
                etiquetas.append(_partida(etapa.get("label")))
                if etapa.get("id") is not None:
                    ids.add(str(etapa["id"]))
    return etiquetas, ids, hay_mas


def titulo_roto(t) -> str:
    """Por qué un título rompe la regla de títulos estandarizados, o "" si la cumple."""
    t = str(t or "")
    if "(" in t or ")" in t:
        return "lleva paréntesis"
    if "¿" in t or t.rstrip().endswith("?") or TITULO_PREGUNTA.match(t):
        return "es una pregunta"
    return ""


def check_calidad(bp: dict) -> list:
    """Mejora 40: lo que la página dibuja mal o deja vacío sin dar error. Corre con los zooms ya resueltos."""
    problems = []
    # Campos de primer nivel desconocidos.
    for k in bp:
        if k in CAMPOS or str(k).startswith("_"):
            continue
        parecido = difflib.get_close_matches(str(k), sorted(CAMPOS), n=1, cutoff=0.6)
        problems.append(f"campo desconocido «{k}»" + (f": ¿quisiste escribir «{parecido[0]}»?" if parecido else " (no está en el estándar)"))
    # «de» de cada zoom contra las cajas de la lámina: misma regla que la plantilla (etiqueta o id exactos; si no, prefijo).
    etiquetas, ids, hay_mas = cajas_lamina(bp)
    for z in bp.get("zooms") or []:
        de = z.get("de")
        if de is None or not (isinstance(de, str) or (isinstance(de, list) and all(isinstance(d, str) for d in de))):
            continue                                          # sin «de» no hay «+»; una forma inválida ya la avisa resolve_zooms
        for d in ([de] if isinstance(de, str) else de):
            if d == "+":
                if not hay_mas:
                    problems.append(f"zoom {z.get('id', '?')}: «de» = \"+\" pero la lámina no tiene sumas residuales (hace falta «modelo.subcapas»)")
            elif not (d in etiquetas or d in ids or (d and any(e.startswith(d) for e in etiquetas))):
                cerca = difflib.get_close_matches(d, etiquetas, n=1, cutoff=0.5)
                pista = f"¿quisiste escribir «{cerca[0]}»?" if cerca else "cajas: " + ", ".join(f"«{e}»" for e in etiquetas[:12])
                problems.append(f"zoom {z.get('id', '?')}: «de» = «{d}» no coincide con ninguna caja de la lámina, así que su «+» no se dibuja ({pista})")
        if (m := titulo_roto(z.get("titulo"))):
            problems.append(f"zoom {z.get('id', '?')}: el título «{z.get('titulo')}» {m}; va un sustantivo o un nombre técnico")
    # Resultados: cada experimento y cada ablación dice qué demuestra, y su título es un sustantivo.
    res = bp.get("resultados") or {}
    for campo, nombre in (("experimentos", "experimento"), ("ablaciones", "ablación")):
        for x in res.get(campo) or []:
            quien = f"{nombre} «{x.get('id', x.get('titulo', '?'))}»"
            if not str(x.get("conclusion") or "").strip():
                problems.append(f"{quien}: falta «conclusion» (una oración: qué demuestra)")
            if (m := titulo_roto(x.get("titulo"))):
                problems.append(f"{quien}: el título «{x.get('titulo')}» {m}; va un sustantivo o un nombre técnico")
            # «benchmark» (texto o lista) enlaza con una fila de Benchmarks por su nombre exacto (mejora 18)
            nombres = [str(b.get("nombre", "")) for b in bp.get("benchmarks") or [] if isinstance(b, dict)]
            for bn in (x.get("benchmark") if isinstance(x.get("benchmark"), list) else [x.get("benchmark")] if x.get("benchmark") else []):
                if str(bn) not in nombres:
                    cerca = difflib.get_close_matches(str(bn), nombres, n=1, cutoff=0.5)
                    problems.append(f"{quien}: «benchmark» = «{bn}» no es el nombre de ninguna fila de benchmarks, así que no enlaza"
                                    + (f" (¿quisiste escribir «{cerca[0]}»?)" if cerca else ""))
            # «referencias» de una ablación nombran filas de la tabla: sin las dos no se dibuja el gráfico (mejora 16)
            refs = x.get("referencias")
            if isinstance(refs, dict):
                etiquetas = [str(f[0]) for f in x.get("filas") or [] if isinstance(f, list) and f]
                for rol in ("metodo", "baseline"):
                    if refs.get(rol) is not None and str(refs.get(rol)) not in etiquetas:
                        problems.append(f"{quien}: referencias.{rol} = «{refs.get(rol)}» no es la etiqueta de ninguna fila, así que no hay gráfico")
    # Todo lo citado dice dónde está en el paper.
    for i, t in enumerate((bp.get("ecuacion") or {}).get("terminos") or [], 1):
        if not isinstance(t, list) or len(t) < 3 or not str(t[2] or "").strip():
            simbolo = t[0] if isinstance(t, list) and t else "?"
            problems.append(f"ecuacion.terminos: el término {i} («{simbolo}») no dice dónde (tercer elemento: ecuación, sección o página)")
    for campo, nombre in (("papers", "cita"), ("datasets", "nombre"), ("benchmarks", "nombre")):
        for i, fila in enumerate(bp.get(campo) or [], 1):
            if not isinstance(fila, dict) or not str(fila.get("donde") or "").strip():
                cual = fila.get(nombre, "?") if isinstance(fila, dict) else "?"
                problems.append(f"{campo}: la fila {i} («{cual}») no tiene «donde» (sección, tabla o figura, página)")
    return problems


ZOOM_TIPOS = {"modelo", "tuberia", "tabla", "mascara"}


def resolve_zooms(bp: dict, base_dir: str) -> list:
    """Inserta los zooms que apuntan a la biblioteca de componentes ({"ref": "componentes/x.json", ...})."""
    problems = []
    out = []
    vistos = set()
    for z in bp.get("zooms", []):
        if "ref" in z:
            path = os.path.join(base_dir, z["ref"])
            if not os.path.exists(path):
                problems.append(f"zoom: no existe el componente {z['ref']}")
                continue
            with open(path, encoding="utf-8") as f:
                comp = json.load(f)
            merged = {**comp, **{k: v for k, v in z.items() if k != "ref"}, "componente": z["ref"]}
            z = merged
        for k in ("id", "titulo", "tipo"):
            if k not in z:
                problems.append(f"zoom {z.get('id', '?')}: falta «{k}»")
        if z.get("tipo") not in ZOOM_TIPOS:
            problems.append(f"zoom {z.get('id', '?')}: «tipo» debe ser uno de {sorted(ZOOM_TIPOS)}")
        # «de»: la etiqueta de una caja, una lista de etiquetas, o "+" (los círculos de la suma residual).
        de = z.get("de")
        if de is not None and not (isinstance(de, str) or (isinstance(de, list) and all(isinstance(d, str) for d in de))):
            problems.append(f"zoom {z.get('id', '?')}: «de» es una etiqueta, una lista de etiquetas o \"+\"")
        if z.get("id") in vistos:
            problems.append(f"zoom {z.get('id')}: id repetido (el id nombra su sub-pestaña y su enlace)")
        vistos.add(z.get("id"))
        out.append(z)
    bp["zooms"] = out
    return problems


def load_modules(mod_dir: str, only):
    """Lee los módulos de mod_dir. only = None (todos) o la lista de nombres pedida con --modulos.

    Devuelve (css, js, nombres, avisos): el CSS concatenado, un <script> por módulo y los nombres insertados,
    todo en orden alfabético.
    """
    problems = []
    found = {}
    if os.path.isdir(mod_dir):
        for fn in os.listdir(mod_dir):
            name, ext = os.path.splitext(fn)
            if ext in (".css", ".js") and not name.startswith("."):
                found.setdefault(name, {})[ext] = os.path.join(mod_dir, fn)
    if only is not None:
        for name in only:
            if name not in found:
                problems.append(f"--modulos: no existe el módulo «{name}» en {os.path.normpath(mod_dir)}")
        found = {k: v for k, v in found.items() if k in only}
    names = sorted(found)
    css, js = [], []
    for name in names:
        for ext, bucket in ((".css", css), (".js", js)):
            path = found[name].get(ext)
            if not path:
                continue
            with open(path, encoding="utf-8") as f:
                code = f.read()
            if ext == ".css":
                # Un «</style» dentro del CSS cerraría la hoja del núcleo.
                bucket.append(f"/* módulo: {name} */\n" + re.sub(r"</(style)", r"<\\/\1", code, flags=re.I).strip() + "\n")
            else:
                if "<!--" in code:
                    problems.append(f"módulo {name}: «<!--» dentro del .js puede romper el <script>; partilo en dos cadenas")
                bucket.append(wrap_js(name, code))
    return "".join(css), "\n".join(js), names, problems


def wrap_js(name: str, code: str) -> str:
    """Un módulo = un <script> propio (un error de sintaxis no pasa de ahí) con try/catch (un error al correr tampoco)."""
    code = re.sub(r"</(script)", r"<\\/\1", code, flags=re.I)   # no cerrar el <script> desde una cadena
    aviso = json.dumps(f"[BPX] módulo {name}:", ensure_ascii=False).replace("</", "<\\/")
    return (f'<script data-modulo="{html.escape(name, quote=True)}">\n'
            f'(function () {{ "use strict"; try {{\n{code}\n'
            f'}} catch (e) {{ console.error({aviso}, e); }} }})();\n'
            f'</script>')


def main(src: str, out: str, only=None, mod_dir: str = MODULOS) -> None:
    with open(src, encoding="utf-8") as f:
        bp = json.load(f)
    for k in DROPPED:
        if bp.pop(k, None) is not None:
            print(f"AVISO: «{k}» ya no es parte del estándar; se descarta (sacalo del JSON)")
    if "trabajo_previo" in bp:   # formato viejo: grupos de trabajos → lista plana «papers»
        old = bp.pop("trabajo_previo")
        if "papers" not in bp:
            bp["papers"] = [{"cita": w.get("cita", ""), "que": w.get("relacion", ""), "rol": "contexto",
                             "donde": w.get("ref", ""), "url": w.get("url", "")} for g in old for w in g.get("trabajos", [])]
        print("AVISO: «trabajo_previo» pasó a «papers» (lista con rol y dónde); actualizá el JSON")
    for w in bp.get("papers", []):
        if w.get("rol") not in ROLES_PAPER:
            print(f"AVISO: paper «{w.get('cita')}»: «rol» debe ser uno de {sorted(ROLES_PAPER)}")
    zoom_problems = resolve_zooms(bp, os.path.dirname(os.path.abspath(src)))
    css, js, names, mod_problems = load_modules(mod_dir, only)
    problems = check(bp) + zoom_problems + check_calidad(bp) + mod_problems
    with open(TEMPLATE, encoding="utf-8") as f:
        tpl = f.read()
    # Portal: si junto al JSON hay un indice.json, la página recibe la lista de papers publicados para su menú.
    idx_path = os.path.join(os.path.dirname(os.path.abspath(src)), "indice.json")
    if os.path.exists(idx_path):
        with open(idx_path, encoding="utf-8") as f:
            idx = json.load(f)
        lista = []
        for p in idx.get("papers", []):
            pj = os.path.join(os.path.dirname(idx_path), p["id"] + ".json")
            meta = {}
            if os.path.exists(pj):
                with open(pj, encoding="utf-8") as f:
                    o = json.load(f)
                meta = {"titulo": o.get("titulo", p["id"]), "subtitulo": o.get("subtitulo", ""),
                        "anio": (o.get("cita") or {}).get("anio", ""), "tipo": o.get("tipo", "")}
            lista.append({"id": p["id"], "url": p.get("url", ""), **meta})
        bp["_portal"] = {"inicio": idx.get("portal", ""), "papers": lista, "actual": bp.get("id")}
    data = json.dumps(bp, ensure_ascii=False).replace("</", "<\\/")
    title = bp.get("titulo", "") + (" " + bp["subtitulo"] if bp.get("subtitulo") else "")
    # Una sola pasada: lo que se inserta (datos, módulos) no se vuelve a revisar, así un texto del blueprint
    # que contenga un marcador no rompe la página.
    parts = {MARK_DATA: data, MARK_TITLE: html.escape(title), MARK_CSS: css, MARK_JS: js}
    for mark in parts:
        if tpl.count(mark) != 1:
            problems.append(f"la plantilla debe tener exactamente una vez el marcador {mark} (tiene {tpl.count(mark)})")
    page = re.sub("|".join(re.escape(k) for k in parts), lambda m: parts[m.group(0)], tpl)
    for p in problems:
        print("AVISO:", p)
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(page)
    print("módulos:", ", ".join(names) if names else "ninguno")
    print(f"{'OK' if not problems else 'con avisos'} → {out}")


def parse_args(argv: list):
    """Devuelve (src, out, only, mod_dir) o None si la línea de comandos no es válida."""
    pos, only, mod_dir = [], None, MODULOS
    i = 0
    while i < len(argv):
        a = argv[i]
        if a in ("--modulos", "--modulos-dir") or a.startswith(("--modulos=", "--modulos-dir=")):
            if "=" in a:
                a, val = a.split("=", 1)
            elif i + 1 < len(argv):
                i += 1
                val = argv[i]
            else:
                return None
            if a == "--modulos-dir":
                mod_dir = val
            else:
                names = [n.strip() for n in val.split(",") if n.strip()]
                # Se acepta el nombre con o sin extensión: «ma-panel», «ma-panel.js».
                names = [os.path.splitext(n)[0] if n.endswith((".js", ".css")) else n for n in names]
                only = [] if [n.lower() for n in names] in (["none"], ["ninguno"]) else names
        elif a.startswith("--"):
            return None
        else:
            pos.append(a)
        i += 1
    if len(pos) != 2:
        return None
    return pos[0], pos[1], only, mod_dir


if __name__ == "__main__":
    args = parse_args(sys.argv[1:])
    if args is None:
        sys.exit(__doc__)
    main(*args)
