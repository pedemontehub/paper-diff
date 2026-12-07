/*
 * Notaciones para el grafo computacional: opciones 13 a 16.
 *
 * Cada opción dibuja el mismo grafo de referencia, la FFN SwiGLU de Llama 3.2 (1B),
 *     FFN(x) = ( SiLU(x W) ⊙ (x V) ) W2        x: [T, 2048]   W, V: 2048 → 8192   W2: 8192 → 2048
 * y una tira con el resto del sistema: suma residual, RMSNorm, atención y embedding.
 *
 *   13  Plano técnico         cotas, rayado de sección y cajetín
 *   14  Mapa de metro         líneas de color, estaciones y transbordos
 *   15  Tarjetas editoriales  tarjetas suaves, versalitas y notas al margen
 *   16  Esquema de circuito   símbolos de esquemático y designadores de referencia
 *
 * Contrato: window.NOTACIONES.push({ n, id, nombre, convencion, enfatiza, render(svg) }),
 * donde svg tiene viewBox "0 0 760 460". Sin librerías, sin fuentes externas, sin foreignObject.
 */
window.NOTACIONES = window.NOTACIONES || [];
(function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var XML = "http://www.w3.org/XML/1998/namespace";
  var SANS = '"Helvetica Neue", Arial, sans-serif';
  var SERIF = 'Georgia, "Times New Roman", serif';
  var MONO = '"SF Mono", Menlo, Consolas, monospace';

  /* ------------------------------------------------------------------ utilidades */

  function el(parent, tag, attrs, text) {
    var e = document.createElementNS(NS, tag), k;
    for (k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function mezcla(a, b) {
    var o = {}, k;
    for (k in a) o[k] = a[k];
    for (k in b) o[k] = b[k];
    return o;
  }
  function r2(v) { return +(+v).toFixed(2); }
  function pt(p) { return r2(p[0]) + " " + r2(p[1]); }

  // Grupo raíz de la opción. Si render() se llama dos veces sobre el mismo svg, reemplaza el anterior.
  function raiz(svg, id) {
    var viejo = svg.querySelector('g[data-notacion="' + id + '"]');
    if (viejo) viejo.parentNode.removeChild(viejo);
    return el(svg, "g", { "data-notacion": id, "text-rendering": "geometricPrecision" });
  }

  // Mini-marcado: *x* variable matemática (serif, cursiva), _{2} subíndice, ^{T} superíndice,
  // #...# color de acento, `...` monoespaciada.
  function trozos(s) {
    var out = [], m = false, a = false, k = false, lvl = 0, buf = "", i, c;
    function flush() { if (buf) { out.push({ t: buf, m: m, a: a, k: k, lvl: lvl }); buf = ""; } }
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (c === "*") { flush(); m = !m; }
      else if (c === "#") { flush(); a = !a; }
      else if (c === "`") { flush(); k = !k; }
      else if ((c === "_" || c === "^") && s.charAt(i + 1) === "{") { flush(); lvl = c === "_" ? -1 : 1; i++; }
      else if (c === "}" && lvl !== 0) { flush(); lvl = 0; }
      else buf += c;
    }
    flush();
    return out;
  }

  // Texto con el mini-marcado. o: { f fuente, s tamaño, c color, c2 acento, a ancla, w peso, ls tracking,
  //   it cursiva, rot grados, halo color, hw ancho del halo, ms escala de las variables, ks tamaño mono }
  function tx(parent, x, y, s, o) {
    o = o || {};
    var fs = o.s || 13, cur = 0;
    var t = el(parent, "text", {
      x: r2(x), y: r2(y), "font-family": o.f || SANS, "font-size": fs, fill: o.c,
      "text-anchor": o.a || "start", "font-weight": o.w, "letter-spacing": o.ls,
      "font-style": o.it ? "italic" : null, style: "white-space:pre"
    });
    t.setAttributeNS(XML, "xml:space", "preserve");
    if (o.rot) t.setAttribute("transform", "rotate(" + o.rot + " " + r2(x) + " " + r2(y) + ")");
    if (o.halo) {
      t.setAttribute("stroke", o.halo);
      t.setAttribute("stroke-width", o.hw || 4);
      t.setAttribute("stroke-linejoin", "round");
      t.setAttribute("paint-order", "stroke");
    }
    trozos(String(s)).forEach(function (z) {
      var ts = el(t, "tspan", null, z.t), size = fs;
      var destino = z.lvl < 0 ? fs * 0.27 : z.lvl > 0 ? -fs * 0.4 : 0;
      if (destino !== cur) { ts.setAttribute("dy", r2(destino - cur)); cur = destino; }
      if (z.m) {
        ts.setAttribute("font-family", SERIF);
        ts.setAttribute("font-style", /[A-Za-z]/.test(z.t) ? "italic" : "normal");
        if (o.ms) size = fs * o.ms;
        if (o.mw) ts.setAttribute("font-weight", o.mw);
        if (o.ls) ts.setAttribute("letter-spacing", 0);
      }
      if (z.k) { ts.setAttribute("font-family", MONO); if (o.ks) size = o.ks; }
      if (z.lvl) size = Math.max(11, size * 0.7);
      if (size !== fs) ts.setAttribute("font-size", r2(size));
      if (z.a && o.c2) ts.setAttribute("fill", o.c2);
    });
    return t;
  }

  // Ancho real de un <text>. Si el svg no está en el documento (o está oculto) se mide una copia
  // en un svg auxiliar invisible; solo sin motor de layout se cae a una estimación.
  var banco = null;
  function medir(t) {
    var w = 0, c;
    try { w = t.getComputedTextLength(); } catch (e) { w = 0; }
    if (w > 0) return w;
    try {
      if (!banco) banco = el(null, "svg", { width: 10, height: 10, "aria-hidden": "true", style: "position:absolute;left:-9999px;top:-9999px;visibility:hidden" });
      (document.body || document.documentElement).appendChild(banco);
      c = banco.appendChild(t.cloneNode(true));
      c.removeAttribute("transform");
      w = c.getComputedTextLength();
      banco.removeChild(c);
      banco.parentNode.removeChild(banco);
    } catch (e2) { w = 0; }
    if (w > 0) return w;
    return t.textContent.length * parseFloat(t.getAttribute("font-size")) * 0.58;
  }

  // Renglón de piezas en fila: cadenas o { t, o } (texto), { gap: n } (espacio) y { w, d(g, x, y) } (glifo dibujado).
  function fila(parent, x, y, items, ancla, base) {
    var g = el(parent, "g"), anchos = [], nodos = [], total = 0, cx, x0;
    items.forEach(function (it) {
      var w, nodo = null;
      if (typeof it === "string") it = { t: it };
      if (it.gap != null) w = it.gap;
      else if (it.d) w = it.w;
      else { nodo = tx(g, 0, y, it.t, mezcla(base || {}, it.o || {})); w = medir(nodo); }
      anchos.push(w); nodos.push(nodo); total += w;
    });
    cx = ancla === "end" ? x - total : ancla === "middle" ? x - total / 2 : x;
    x0 = cx;
    items.forEach(function (it, i) {
      if (nodos[i]) nodos[i].setAttribute("x", r2(cx));
      else if (it.d) it.d(g, cx, y);
      cx += anchos[i];
    });
    return { x0: x0, x1: cx, w: total, g: g };
  }

  // Camino por puntos con esquinas redondeadas de radio r.
  function ruta(pts, r) {
    var d = "M" + pt(pts[0]), i, a, b, c, l1, l2, rr;
    for (i = 1; i < pts.length - 1; i++) {
      a = pts[i - 1]; b = pts[i]; c = pts[i + 1];
      l1 = Math.hypot(a[0] - b[0], a[1] - b[1]);
      l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      rr = Math.min(r || 0, l1 / 2, l2 / 2);
      if (rr > 0.01) {
        d += "L" + pt([b[0] + (a[0] - b[0]) * rr / l1, b[1] + (a[1] - b[1]) * rr / l1]);
        d += "Q" + pt(b) + " " + pt([b[0] + (c[0] - b[0]) * rr / l2, b[1] + (c[1] - b[1]) * rr / l2]);
      } else d += "L" + pt(b);
    }
    return d + "L" + pt(pts[pts.length - 1]);
  }

  // Punta de flecha maciza con el vértice en (x, y) apuntando en el ángulo ang.
  function punta(parent, x, y, ang, largo, semi, color) {
    var c = Math.cos(ang), s = Math.sin(ang), bx = x - largo * c, by = y - largo * s;
    return el(parent, "polygon", {
      points: pt([x, y]) + " " + pt([bx - semi * s, by + semi * c]) + " " + pt([bx + semi * s, by - semi * c]),
      fill: color
    });
  }

  // Arista: polilínea con esquinas redondeadas y, si o.punta = [largo, semiancho], flecha al final.
  function cable(parent, pts, o) {
    var p = pts.map(function (q) { return q.slice(); }), n = p.length, a, b, ang, L;
    if (o.punta) {
      a = p[n - 2]; b = p[n - 1];
      ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      L = o.punta[0] - 1;
      p[n - 1] = [b[0] - L * Math.cos(ang), b[1] - L * Math.sin(ang)];
    }
    el(parent, "path", {
      d: ruta(p, o.r || 0), fill: "none", stroke: o.c, "stroke-width": o.sw || 1.5,
      "stroke-linecap": o.cap || "butt", "stroke-linejoin": "round", "stroke-dasharray": o.dash
    });
    if (o.punta) punta(parent, pts[n - 1][0], pts[n - 1][1], ang, o.punta[0], o.punta[1], o.c);
  }

  // ⊙, ⊕ y ⊗ dibujados: no dependen de que la fuente tenga el glifo.
  function odot(parent, x, y, r, color, sw, fondo) {
    el(parent, "circle", { cx: x, cy: y, r: r, fill: fondo || "none", stroke: color, "stroke-width": sw });
    el(parent, "circle", { cx: x, cy: y, r: Math.max(1.2, r * 0.19), fill: color });
  }
  function oplus(parent, x, y, r, color, sw, fondo, trazo) {
    var k = r * 0.5;
    el(parent, "circle", { cx: x, cy: y, r: r, fill: fondo || "none", stroke: color, "stroke-width": sw });
    el(parent, "path", { d: "M" + r2(x - k) + " " + y + "H" + r2(x + k) + "M" + x + " " + r2(y - k) + "V" + r2(y + k), stroke: trazo || color, "stroke-width": sw, "stroke-linecap": "round", fill: "none" });
  }
  function otimes(parent, x, y, r, color, sw, fondo) {
    var k = r * 0.42;
    el(parent, "circle", { cx: x, cy: y, r: r, fill: fondo || "none", stroke: color, "stroke-width": sw });
    el(parent, "path", { d: "M" + r2(x - k) + " " + r2(y - k) + "L" + r2(x + k) + " " + r2(y + k) + "M" + r2(x - k) + " " + r2(y + k) + "L" + r2(x + k) + " " + r2(y - k), stroke: color, "stroke-width": sw, "stroke-linecap": "round", fill: "none" });
  }

  // La ecuación del grafo, con ⊙ dibujado. o: estilo de tx; o.c2 colorea W, V y W2.
  function formula(parent, x, y, o, ancla) {
    var fs = o.s, r = fs * 0.3;
    return fila(parent, x, y, [
      "FFN(*x*) = (SiLU(*x*#*W*#)",
      { gap: fs * 0.3 },
      { w: 2 * r, d: function (g, gx, gy) { odot(g, gx + r, gy - fs * 0.31, r, o.c, Math.max(1, fs * 0.062)); } },
      { gap: fs * 0.3 },
      "*x*#*V*#) #*W_{2}*#"
    ], ancla || "start", mezcla({ f: SERIF }, o));
  }

  /* ================================================================== 13. Plano técnico
   * Tensor  = línea de flujo; su shape va en una cadena de cotas sobre el dibujo.
   * Linear  = pieza rayada (el rayado de sección marca "hay material": pesos). El trapecio se
   *           abre o se cierra según la dimensión crezca o se reduzca.
   * Fija    = pieza sin rayar (SiLU en una ranura, ⊙ y ⊕ en un círculo).
   * Nombres = recuadros de referencia (x, h, y), como los datums de un plano.                */
  function renderPlano(svg) {
    var ID = "plano-tecnico", g = raiz(svg, ID);
    var BG = "#0f3468", CUERPO = "#143e7c", OBJ = "#edf4ff", CY = "#8adaf7", DIM = "#a9c5ea";
    var defs = el(g, "defs");
    var pr = el(defs, "pattern", { id: ID + "-reticula", x: 12, y: 12, width: 50, height: 50, patternUnits: "userSpaceOnUse" });
    el(pr, "path", { d: "M10 0V50M20 0V50M30 0V50M40 0V50M0 10H50M0 20H50M0 30H50M0 40H50", fill: "none", stroke: "#ffffff", "stroke-opacity": 0.05, "stroke-width": 0.6 });
    el(pr, "path", { d: "M0 0V50M0 0H50", fill: "none", stroke: "#ffffff", "stroke-opacity": 0.12, "stroke-width": 0.8 });
    var ph = el(defs, "pattern", { id: ID + "-rayado", width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
    el(ph, "line", { x1: 3, y1: 0, x2: 3, y2: 6, stroke: OBJ, "stroke-opacity": 0.42, "stroke-width": 0.9 });
    var RAYADO = "url(#" + ID + "-rayado)";

    el(g, "rect", { x: 0, y: 0, width: 760, height: 460, rx: 14, fill: BG });
    el(g, "rect", { x: 12, y: 12, width: 736, height: 436, fill: "url(#" + ID + "-reticula)" });
    el(g, "rect", { x: 12, y: 12, width: 736, height: 436, fill: "none", stroke: OBJ, "stroke-width": 1.3 });

    var SW = 1.6, PUNTA = [9, 3.2];
    var ROT = { s: 11, c: CY, ls: 1.6, w: 600 };
    function flujo(pts) { cable(g, pts, { c: OBJ, sw: SW, punta: PUNTA }); }
    // pieza rayada (tiene pesos) a partir de sus vértices
    function pieza(p, pts, grosor) {
      var s = pts.map(pt).join(" ");
      el(p, "polygon", { points: s, fill: CUERPO });
      el(p, "polygon", { points: s, fill: RAYADO });
      el(p, "polygon", { points: s, fill: "none", stroke: OBJ, "stroke-width": grosor || SW, "stroke-linejoin": "miter" });
    }
    function trapecio(cx, cy, izq, der) {
      pieza(g, [[cx - 32, cy - izq], [cx + 32, cy - der], [cx + 32, cy + der], [cx - 32, cy + izq]]);
    }
    function referencia(cx, cy, lado, letra, fs) {
      el(g, "rect", { x: cx - lado / 2, y: cy - lado / 2, width: lado, height: lado, fill: CUERPO, stroke: OBJ, "stroke-width": 1.2 });
      tx(g, cx, cy + fs * 0.3, "*" + letra + "*", { f: SERIF, s: fs, c: OBJ, a: "middle" });
    }

    // encabezado: ecuación a la izquierda, notas generales a la derecha
    tx(g, 28, 36, "ECUACIÓN", ROT);
    formula(g, 28, 60, { s: 18, c: OBJ });
    tx(g, 557, 36, "NOTAS", ROT);
    ["1. Rayado: Linear, tiene pesos.", "2. Sin rayar: operación fija.", "3. Cota: shape del tensor."].forEach(function (s, i) {
      tx(g, 557, 52 + i * 15, s, { s: 11.5, c: DIM });
    });

    var yU = 166, yM = 216, yL = 266, xLin = 215, xSilu = 360, xMul = 500, xW2 = 600, xIn = 51, xOut = 709;

    // cadena de cotas: el shape cambia justo en las piezas Linear
    var yC = 116;
    [[xIn, yM - 16], [xLin, yU - 29], [xW2, yM - 29], [xOut, yM - 16]].forEach(function (e) {
      el(g, "line", { x1: e[0], y1: yC - 9, x2: e[0], y2: e[1], stroke: CY, "stroke-width": 0.8, "stroke-opacity": 0.75 });
    });
    [[xIn, xLin, "[T, 2048]"], [xLin, xW2, "[T, 8192]"], [xW2, xOut, "[T, 2048]"]].forEach(function (c) {
      el(g, "line", { x1: c[0] + 7, y1: yC, x2: c[1] - 7, y2: yC, stroke: CY, "stroke-width": 0.9 });
      punta(g, c[0], yC, Math.PI, 9, 2.3, CY);
      punta(g, c[1], yC, 0, 9, 2.3, CY);
      tx(g, (c[0] + c[1]) / 2, yC - 6, c[2], { f: MONO, s: 11.5, c: CY, a: "middle" });
    });

    // flujo
    flujo([[62, yM], [130, yM], [130, yU], [xLin - 32, yU]]);
    flujo([[130, yM], [130, yL], [xLin - 32, yL]]);
    el(g, "circle", { cx: 130, cy: yM, r: 3, fill: OBJ });
    flujo([[xLin + 32, yU], [xSilu - 42, yU]]);
    flujo([[xSilu + 42, yU], [xMul, yU], [xMul, yM - 13]]);
    flujo([[xLin + 32, yL], [xMul, yL], [xMul, yM + 13]]);
    flujo([[xMul + 13, yM], [xW2 - 32, yM]]);
    flujo([[xW2 + 32, yM], [xOut - 11, yM]]);

    // piezas
    trapecio(xLin, yU, 16, 27);
    trapecio(xLin, yL, 16, 27);
    trapecio(xW2, yM, 27, 16);
    tx(g, xLin, yU + 6, "*W*", { f: SERIF, s: 18, c: OBJ, a: "middle", halo: CUERPO, hw: 5 });
    tx(g, xLin, yL + 6, "*V*", { f: SERIF, s: 18, c: OBJ, a: "middle", halo: CUERPO, hw: 5 });
    tx(g, xW2 - 1, yM + 6, "*W_{2}*", { f: SERIF, s: 18, c: OBJ, a: "middle", halo: CUERPO, hw: 5 });
    [[xLin, yU + 42], [xLin, yL + 42], [xW2, yM + 42]].forEach(function (p) {
      tx(g, p[0], p[1], "Linear", { s: 11.5, c: DIM, a: "middle" });
    });
    el(g, "rect", { x: xSilu - 42, y: yU - 16, width: 84, height: 32, rx: 16, fill: CUERPO, stroke: OBJ, "stroke-width": SW });
    tx(g, xSilu, yU + 4.5, "SiLU", { s: 13, c: OBJ, a: "middle", w: 500 });
    odot(g, xMul, yM, 13, OBJ, SW, CUERPO);

    // referencias de tensor
    referencia(xIn, yM, 22, "x", 15);
    referencia(xOut, yM, 22, "y", 15);
    el(g, "line", { x1: 540, y1: yM - 22, x2: 540, y2: yM, stroke: OBJ, "stroke-width": 1 });
    referencia(540, yM - 31, 18, "h", 13);

    // franja inferior: detalles y cajetín
    var yB = 340, xT = 548;
    el(g, "line", { x1: 12, y1: yB, x2: 748, y2: yB, stroke: OBJ, "stroke-width": 1.3 });
    el(g, "line", { x1: xT, y1: yB, x2: xT, y2: 448, stroke: OBJ, "stroke-width": 1.3 });
    [146, 280, 414].forEach(function (x) {
      el(g, "line", { x1: x, y1: yB, x2: x, y2: 448, stroke: OBJ, "stroke-width": 0.8, "stroke-opacity": 0.55 });
    });
    function detalle(x0, letra, nombre) {
      fila(g, x0 + 10, yB + 18, [{ t: letra, o: { c: CY, w: 700 } }, { gap: 7 }, { t: nombre, o: { c: DIM, ls: 0.7 } }], "start", { s: 11 });
    }
    var yG = 406, c;
    function fino(pts, conPunta) { cable(g, pts, { c: OBJ, sw: 1.3, punta: conPunta === false ? null : [7, 2.6] }); }

    // A. suma residual
    detalle(12, "A", "SUMA RESIDUAL");
    c = 79;
    fino([[c - 55, yG + 4], [c - 23, yG + 4]]);
    fino([[c - 1, yG + 4], [c + 17, yG + 4]]);
    fino([[c + 35, yG + 4], [c + 55, yG + 4]]);
    fino([[c - 39, yG + 4], [c - 39, yG - 22], [c + 26, yG - 22], [c + 26, yG - 5]]);
    el(g, "circle", { cx: c - 39, cy: yG + 4, r: 2.6, fill: OBJ });
    pieza(g, [[c - 23, yG - 7], [c - 1, yG - 7], [c - 1, yG + 15], [c - 23, yG + 15]], 1.3);
    tx(g, c - 12, yG + 8.5, "*f*", { f: SERIF, s: 13, c: OBJ, a: "middle", halo: CUERPO, hw: 4 });
    oplus(g, c + 26, yG + 4, 9, OBJ, 1.3, CUERPO);

    // B. RMSNorm: barras dobles de norma, rayado por la ganancia aprendida
    detalle(146, "B", "RMSNORM");
    c = 213;
    fino([[c - 57, yG], [c - 38, yG]]);
    fino([[c + 38, yG], [c + 57, yG]]);
    pieza(g, [[c - 38, yG - 16], [c + 38, yG - 16], [c + 38, yG + 16], [c - 38, yG + 16]], 1.3);
    el(g, "path", { d: "M" + (c - 33.5) + " " + (yG - 16) + "V" + (yG + 16) + "M" + (c + 33.5) + " " + (yG - 16) + "V" + (yG + 16), stroke: OBJ, "stroke-width": 1.1, fill: "none" });
    tx(g, c, yG + 4, "RMSNorm", { s: 11.5, c: OBJ, a: "middle", w: 500, halo: CUERPO, hw: 4 });

    // C. atención: subconjunto con tres entradas
    detalle(280, "C", "ATENCIÓN");
    c = 352;
    [["q", -14], ["k", 0], ["v", 14]].forEach(function (e) {
      tx(g, c - 52, yG + e[1] + 4, "*" + e[0] + "*", { f: SERIF, s: 12.5, c: OBJ, a: "middle" });
      fino([[c - 44, yG + e[1]], [c - 24, yG + e[1]]]);
    });
    pieza(g, [[c - 24, yG - 23], [c + 26, yG - 23], [c + 26, yG + 23], [c - 24, yG + 23]], 2.2);
    tx(g, c + 1, yG + 4, "Attn", { s: 12, c: OBJ, a: "middle", w: 500, halo: CUERPO, hw: 4 });
    fino([[c + 26, yG], [c + 50, yG]]);

    // D. embedding: tabla de la que se lee una fila
    detalle(414, "D", "EMBEDDING");
    c = 481;
    pieza(g, [[c - 20, yG - 22], [c + 22, yG - 22], [c + 22, yG + 22], [c - 20, yG + 22]], 1.3);
    el(g, "rect", { x: c - 20, y: yG, width: 42, height: 11, fill: CY, "fill-opacity": 0.6, stroke: OBJ, "stroke-width": 1 });
    el(g, "path", { d: "M" + (c - 20) + " " + (yG - 11) + "H" + (c + 22) + "M" + (c - 20) + " " + (yG + 11) + "H" + (c + 22), stroke: OBJ, "stroke-width": 1, fill: "none" });
    tx(g, c - 50, yG + 9.5, "*t*", { f: SERIF, s: 12.5, c: OBJ, a: "middle" });
    fino([[c - 42, yG + 5.5], [c - 20, yG + 5.5]]);
    fino([[c + 22, yG + 5.5], [c + 50, yG + 5.5]]);
    tx(g, c + 30, yG - 10, "*E*", { f: SERIF, s: 12.5, c: OBJ });

    // cajetín
    var xS = 672;
    el(g, "path", { d: "M" + xT + " 376H748M" + xT + " 412H748M" + xS + " 376V448", stroke: OBJ, "stroke-width": 0.8, "stroke-opacity": 0.7, fill: "none" });
    function celda(x, y, rotulo, valor, peso) {
      tx(g, x, y + 13, rotulo, { s: 11, c: DIM, ls: 0.9 });
      tx(g, x, y + 28, valor, { s: 12.5, c: OBJ, w: peso || 500 });
    }
    celda(xT + 9, yB, "TÍTULO", "Feed-forward SwiGLU", 600);
    celda(xT + 9, 376, "MODELO", "Llama 3.2 (1B)");
    celda(xS + 8, 376, "HOJA", "13 / 20");
    celda(xT + 9, 412, "ESCALA", "sin escala");
    celda(xS + 8, 412, "REV.", "A");
  }

  /* ================================================================== 14. Mapa de metro
   * Línea        = un camino de datos (color = por dónde viaja el tensor).
   * Estación     = una operación: cuadrada si tiene pesos (Linear), redonda si es fija (SiLU),
   *                rombo si normaliza.
   * Transbordo   = donde dos caminos se combinan (⊙, +): anillo grande.
   * Zona         = shape del tensor; las estaciones Linear quedan sobre la frontera de zona.
   * Terminales   = tensores con nombre (barra); los intermedios (h) son una marca sobre la línea. */
  function renderMetro(svg) {
    var ID = "mapa-metro", g = raiz(svg, ID);
    var BG = "#f6f3ec", ZONA = "#ebe5d6", INK = "#1b2333", RED = "#d9482b", BLUE = "#1a6eb5", GRIS = "#6b7180";
    var LW = 7;
    el(g, "defs");
    el(g, "rect", { x: 0, y: 0, width: 760, height: 460, rx: 14, fill: BG });

    function linea(pts, color, o) {
      el(g, "path", mezcla({ d: ruta(pts, 14), fill: "none", stroke: color, "stroke-width": LW, "stroke-linecap": "round", "stroke-linejoin": "round" }, o || {}));
    }
    function cuadrada(p, x, y, l) { el(p, "rect", { x: x - l / 2, y: y - l / 2, width: l, height: l, rx: 3.5, fill: "#ffffff", stroke: INK, "stroke-width": 2.6 }); }
    function redonda(p, x, y, r) { el(p, "circle", { cx: x, cy: y, r: r, fill: "#ffffff", stroke: INK, "stroke-width": 2.6 }); }
    function rombo(p, x, y, l) { el(p, "rect", { x: x - l / 2, y: y - l / 2, width: l, height: l, rx: 2.5, fill: "#ffffff", stroke: INK, "stroke-width": 2.6, transform: "rotate(45 " + x + " " + y + ")" }); }
    function anillo(p, x, y, r, signo) {
      el(p, "circle", { cx: x, cy: y, r: r, fill: "#ffffff", stroke: INK, "stroke-width": 3.4 });
      if (signo === "+") el(p, "path", { d: "M" + (x - r * 0.45) + " " + y + "H" + (x + r * 0.45) + "M" + x + " " + (y - r * 0.45) + "V" + (y + r * 0.45), stroke: INK, "stroke-width": 2.2, "stroke-linecap": "round", fill: "none" });
      else el(p, "circle", { cx: x, cy: y, r: r * 0.22, fill: INK });
    }

    // encabezado
    fila(g, 36, 43, [{ t: "FFN SwiGLU", o: { w: 700, c: INK } }, { gap: 9 }, { t: "Llama 3.2 (1B)", o: { c: GRIS } }], "start", { s: 17 });
    formula(g, 36, 66, { s: 15.5, c: INK });

    // clave de líneas y de estaciones
    var CL = { s: 11.5, c: INK };
    function muestra(color) { return { w: 24, d: function (p, x, y) { el(p, "line", { x1: x + 3, y1: y - 4, x2: x + 21, y2: y - 4, stroke: color, "stroke-width": 6, "stroke-linecap": "round" }); } }; }
    fila(g, 724, 41, [muestra(RED), { gap: 6 }, "Línea compuerta", { gap: 18 }, muestra(BLUE), { gap: 6 }, "Línea principal"], "end", CL);
    fila(g, 724, 64, [
      { w: 13, d: function (p, x, y) { cuadrada(p, x + 6.5, y - 4, 10.5); } }, { gap: 6 }, "Linear (pesos)", { gap: 14 },
      { w: 12, d: function (p, x, y) { redonda(p, x + 6, y - 4, 4.8); } }, { gap: 6 }, "función fija", { gap: 14 },
      { w: 16, d: function (p, x, y) { anillo(p, x + 8, y - 4, 6.4); } }, { gap: 6 }, "combina"
    ], "end", CL);

    // zonas: el shape del tensor
    var xW = 220, xW2 = 600, yTop = 82, yBot = 330;
    el(g, "rect", { x: xW, y: yTop, width: xW2 - xW, height: yBot - yTop, rx: 5, fill: ZONA });
    [[(36 + xW) / 2, "[T, 2048]"], [(xW + xW2) / 2, "[T, 8192]"], [(xW2 + 724) / 2, "[T, 2048]"]].forEach(function (z) {
      fila(g, z[0], yBot - 9, [{ t: "ZONA", o: { s: 11, ls: 1.5, c: GRIS, w: 600 } }, { gap: 7 }, { t: z[1], o: { f: MONO, s: 11.5, c: INK } }], "middle");
    });

    // líneas
    var y0 = 206, yU = 152, yL = 260, xA = 72, xF = 118, xMul = 500, xEnd = 688, d = 4;
    linea([[xA, y0 - d], [xF, y0 - d], [xF + (y0 - d - yU), yU], [xMul - (y0 - yU), yU], [xMul, y0]], RED);
    linea([[xA, y0 + d], [xF, y0 + d], [xF + (yL - y0 - d), yL], [xMul - (yL - y0), yL], [xMul, y0], [xEnd, y0]], BLUE);

    // terminales y marca del tensor intermedio
    el(g, "rect", { x: xA - 6, y: y0 - 15, width: 6, height: 30, rx: 2, fill: INK });
    el(g, "rect", { x: xEnd, y: y0 - 15, width: 6, height: 30, rx: 2, fill: INK });
    tx(g, xA - 22, y0 + 6.5, "*x*", { f: SERIF, s: 21, c: INK, a: "middle" });
    tx(g, xEnd + 22, y0 + 6.5, "*y*", { f: SERIF, s: 21, c: INK, a: "middle" });
    el(g, "rect", { x: 549, y: y0 - 10, width: 3, height: 20, rx: 1.2, fill: INK });
    tx(g, 550.5, y0 + 28, "*h*", { f: SERIF, s: 17, c: INK, a: "middle" });

    // estaciones
    var EST = { s: 13.5, c: INK, w: 600, ms: 1.12 };
    cuadrada(g, xW, yU, 15);
    cuadrada(g, xW, yL, 15);
    redonda(g, 348, yU, 6.6);
    cuadrada(g, xW2, y0, 15);
    anillo(g, xMul, y0, 12.5);
    tx(g, xW + 9, yU - 14, "Linear *W*", mezcla(EST, { rot: -45 }));
    tx(g, 348 + 8, yU - 13, "SiLU", mezcla(EST, { rot: -45 }));
    tx(g, xW + 10, yL + 17, "Linear *V*", mezcla(EST, { rot: 45 }));
    tx(g, xW2 + 9, y0 - 14, "Linear *W_{2}*", mezcla(EST, { rot: -45 }));
    fila(g, xMul + 9, y0 - 21, ["Producto", { gap: 6 }, { w: 12, d: function (p, x, y) { odot(p, x + 6, y - 4.6, 5.6, INK, 1.4); } }], "start", EST);

    // tira: el resto de la red
    var yR = 342, yG = 399, cx;
    el(g, "line", { x1: 36, y1: yR, x2: 724, y2: yR, stroke: INK, "stroke-opacity": 0.16, "stroke-width": 1 });
    tx(g, 36, yR + 20, "EL RESTO DE LA RED", { s: 11, ls: 1.5, c: GRIS, w: 600 });
    function nombre(x, s) { tx(g, x, 441, s, { s: 12.5, c: INK, w: 600, a: "middle" }); }
    function tramo(pts, color, o) { el(g, "path", mezcla({ d: ruta(pts, 9), fill: "none", stroke: color, "stroke-width": 6, "stroke-linecap": "round", "stroke-linejoin": "round" }, o || {})); }

    // suma residual: la rama sale de la línea y vuelve a ella en un transbordo +
    cx = 122;
    tramo([[cx - 62, yG + 8], [cx - 44, yG + 8], [cx - 24, yG - 12], [cx + 12, yG - 12], [cx + 32, yG + 8]], RED);
    tramo([[cx - 62, yG + 8], [cx + 62, yG + 8]], BLUE);
    cuadrada(g, cx - 6, yG - 12, 13);
    anillo(g, cx + 32, yG + 8, 10.5, "+");
    nombre(cx, "Suma residual");

    // RMSNorm: estación en rombo
    cx = 294;
    tramo([[cx - 52, yG], [cx + 52, yG]], BLUE);
    rombo(g, cx, yG, 13.5);
    nombre(cx, "RMSNorm");

    // atención: estación central donde entran q, k y v
    cx = 466;
    [["q", -14, RED], ["k", 0, GRIS], ["v", 14, BLUE]].forEach(function (e) {
      tramo([[cx - 44, yG + e[1]], [cx - 4, yG + e[1]]], e[2]);
      tx(g, cx - 58, yG + e[1] + 4, "*" + e[0] + "*", { f: SERIF, s: 12.5, c: INK, a: "middle" });
    });
    tramo([[cx + 4, yG], [cx + 56, yG]], BLUE);
    el(g, "rect", { x: cx - 9, y: yG - 24, width: 18, height: 48, rx: 9, fill: "#ffffff", stroke: INK, "stroke-width": 3 });
    nombre(cx, "Atención");

    // embedding: cochera de la que sale la línea; los ids llegan por una vía punteada
    cx = 638;
    tramo([[cx - 56, yG], [cx - 20, yG]], INK, { "stroke-width": 2.4, "stroke-dasharray": "0.1 6.4" });
    tramo([[cx + 14, yG], [cx + 58, yG]], BLUE);
    el(g, "rect", { x: cx - 13, y: yG - 13, width: 26, height: 26, rx: 5, fill: INK });
    tx(g, cx, yG + 5, "*E*", { f: SERIF, s: 14.5, c: "#ffffff", a: "middle" });
    tx(g, cx - 38, yG - 10, "ids", { f: MONO, s: 11, c: GRIS, a: "middle" });
    nombre(cx, "Embedding");
  }

  /* ================================================================== 15. Tarjetas editoriales
   * Tarjeta con color  = lo que se aprende (Linear: W, V, W2; también Attn, Embedding, la ganancia de RMSNorm).
   * Tarjeta blanca     = operación fija (SiLU).
   * Círculo            = operación elemento a elemento (⊙, ⊕).
   * Tensor             = letra cursiva sobre el hilo, con su shape en monoespaciada.
   * Notas al margen    = lo que el dibujo no dice solo, con una línea guía fina.                */
  function renderTarjetas(svg) {
    var ID = "tarjetas-editoriales", g = raiz(svg, ID);
    var BG = "#fbfaf7", HAIR = "#dcd9d1", INK = "#22252c", GRIS = "#6d727c", HILO = "#8d919b";
    var ACC = "#5843c7", TINTE = "#f2effd", ACCH = "#cdc5f3";
    var defs = el(g, "defs");
    var f = el(defs, "filter", { id: ID + "-sombra", x: "-30%", y: "-50%", width: "160%", height: "220%" });
    el(f, "feGaussianBlur", { stdDeviation: 4 });
    el(g, "rect", { x: 0.5, y: 0.5, width: 759, height: 459, rx: 14, fill: BG, stroke: "#e7e4dc", "stroke-width": 1 });

    var VERS = { s: 11, ls: 1.5, c: GRIS, w: 600 };
    var PUNTA = [7, 2.7];
    function hilo(pts, conPunta) { cable(g, pts, { c: HILO, sw: 1.2, r: 10, punta: conPunta === false ? null : PUNTA }); }
    // tarjeta: con = true si tiene parámetros aprendidos
    function tarjeta(p, x, y, w, h, con, o) {
      o = o || {};
      if (!o.plana) el(p, "rect", { x: x + 2, y: y + 4, width: w - 4, height: h - 2, rx: 8, fill: "#2b2452", "fill-opacity": 0.13, filter: "url(#" + ID + "-sombra)" });
      el(p, "rect", { x: x, y: y, width: w, height: h, rx: 8, fill: con ? TINTE : "#ffffff", stroke: con ? ACCH : HAIR, "stroke-width": 1 });
      if (con) el(p, "path", { d: "M" + (x + 4) + " " + r2(y + 1.07) + "A8 8 0 0 0 " + x + " " + (y + 8) + "V" + (y + h - 8) + "A8 8 0 0 0 " + (x + 4) + " " + r2(y + h - 1.07) + "Z", fill: ACC });
    }
    function forma(x, y, s) { tx(g, x, y, s, { f: MONO, s: 11, c: GRIS, a: "middle" }); }
    function nota(x, y, lineas, ancla) {
      lineas.forEach(function (s, i) { tx(g, x, y + i * 16, s, { f: SERIF, s: 12.5, c: GRIS, it: true, a: ancla || "start", c2: ACC }); });
    }
    function guia(pts) {
      el(g, "path", { d: ruta(pts, 0), fill: "none", stroke: HILO, "stroke-width": 0.8 });
      el(g, "circle", { cx: pts[0][0], cy: pts[0][1], r: 2, fill: GRIS });
    }

    // encabezado
    tx(g, 40, 41, "FEED-FORWARD SWIGLU  ·  LLAMA 3.2 (1B)", VERS);
    formula(g, 40, 69, { s: 20, c: INK, c2: ACC });
    var clave = fila(g, 720, 41, [{ w: 12, d: function (p, x, y) { el(p, "rect", { x: x, y: y - 9.5, width: 11, height: 11, rx: 2.5, fill: TINTE, stroke: ACCH }); el(p, "rect", { x: x, y: y - 9.5, width: 3, height: 11, rx: 1.2, fill: ACC }); } }, { gap: 7 }, "con color: se aprende (pesos)"], "end", { s: 11.5, c: GRIS });
    fila(g, clave.x0, 60, [{ w: 12, d: function (p, x, y) { el(p, "rect", { x: x, y: y - 9.5, width: 11, height: 11, rx: 2.5, fill: "#ffffff", stroke: HAIR }); } }, { gap: 7 }, "en blanco: operación fija"], "start", { s: 11.5, c: GRIS });

    var yU = 150, yM = 206, yL = 262, H = 50;
    var xS = 132, xC = 160, wC = 84, xA = 316, wA = 94, xMul = 456, xW2 = 544;

    // hilos
    hilo([[60, yM], [xS, yM]], false);
    hilo([[xS, yM], [xS, yU], [xC, yU]]);
    hilo([[xS, yM], [xS, yL], [xC, yL]]);
    el(g, "circle", { cx: xS, cy: yM, r: 2.4, fill: HILO });
    hilo([[xC + wC, yU], [xA, yU]]);
    hilo([[xA + wA, yU], [xMul, yU], [xMul, yM - 13]]);
    hilo([[xC + wC, yL], [xMul, yL], [xMul, yM + 13]]);
    hilo([[xMul + 13, yM], [xW2, yM]]);
    hilo([[xW2 + wC, yM], [698, yM]]);

    // tarjetas
    function lineal(x, y, simbolo) {
      tarjeta(g, x, y - H / 2, wC, H, true);
      tx(g, x + wC / 2 + 2, y - 8, "LINEAR", mezcla(VERS, { a: "middle", c: ACC, ls: 1.4 }));
      tx(g, x + wC / 2 + 2, y + 15, "*" + simbolo + "*", { f: SERIF, s: 21, c: ACC, a: "middle" });
    }
    lineal(xC, yU, "W");
    lineal(xC, yL, "V");
    lineal(xW2, yM, "W_{2}");
    tarjeta(g, xA, yU - H / 2, wA, H, false);
    tx(g, xA + wA / 2, yU - 8, "ACTIVACIÓN", mezcla(VERS, { a: "middle", ls: 0.6 }));
    tx(g, xA + wA / 2, yU + 14, "SiLU", { s: 15.5, c: INK, a: "middle", w: 600 });
    el(g, "circle", { cx: xMul, cy: yM + 2.5, r: 13, fill: "#2b2452", "fill-opacity": 0.13, filter: "url(#" + ID + "-sombra)" });
    odot(g, xMul, yM, 13, INK, 1.2, "#ffffff");

    // tensores y shapes
    tx(g, 47, yM + 6, "*x*", { f: SERIF, s: 21, c: INK, a: "middle" });
    tx(g, 712, yM + 6, "*y*", { f: SERIF, s: 21, c: INK, a: "middle" });
    forma(96, yM - 9, "[T, 2048]");
    forma((xC + wC + xA) / 2, yU - 9, "[T, 8192]");
    forma(336, yL - 9, "[T, 8192]");
    forma((xMul + 13 + xW2) / 2, yM - 9, "[T, 8192]");
    tx(g, (xMul + 13 + xW2) / 2, yM + 21, "*h*", { f: SERIF, s: 17, c: INK, a: "middle" });
    forma((xW2 + wC + 698) / 2, yM - 9, "[T, 2048]");

    // notas al margen
    guia([[xA + wA / 2, yU - H / 2], [xA + wA / 2, 108]]);
    nota(xA + wA / 2, 101, ["solo la rama #*W*# pasa por la activación"], "middle");
    guia([[xW2 + 30, yM - H / 2], [xW2 + 30, 150]]);
    nota(xW2 + 4, 126, ["#*W_{2}*# comprime de vuelta", "al ancho del modelo"]);
    guia([[xMul + 9.5, yM + 9.5], [490, 262]]);
    nota(496, 270, ["elemento a elemento: ambas", "ramas traen el mismo shape"]);

    // tira: el resto del sistema
    var yR = 316, yG = 378, cx;
    el(g, "line", { x1: 40, y1: yR, x2: 720, y2: yR, stroke: HAIR, "stroke-width": 1 });
    tx(g, 40, yR + 21, "EL RESTO DEL SISTEMA, EN LA MISMA NOTACIÓN", VERS);
    function pie(x, titulo, texto) {
      tx(g, x, 422, titulo, mezcla(VERS, { a: "middle", c: INK }));
      tx(g, x, 438, texto, { s: 11.5, c: GRIS, a: "middle" });
    }
    function rotulo(x, y, s) { tx(g, x, y, s, { s: 13, c: INK, a: "middle", w: 500 }); }

    // suma residual
    cx = 125;
    hilo([[cx - 64, yG + 6], [cx - 24, yG + 6]]);
    hilo([[cx + 4, yG + 6], [cx + 22, yG + 6]]);
    hilo([[cx + 44, yG + 6], [cx + 66, yG + 6]]);
    hilo([[cx - 46, yG + 6], [cx - 46, yG - 20], [cx + 33, yG - 20], [cx + 33, yG - 5]]);
    el(g, "circle", { cx: cx - 46, cy: yG + 6, r: 2.4, fill: HILO });
    tarjeta(g, cx - 24, yG - 7, 28, 26, true, { plana: true });
    tx(g, cx - 8, yG + 11, "*f*", { f: SERIF, s: 15, c: ACC, a: "middle" });
    oplus(g, cx + 33, yG + 6, 11, INK, 1.2, "#ffffff");
    pie(cx, "SUMA RESIDUAL", "el atajo se suma");

    // RMSNorm
    cx = 295;
    hilo([[cx - 66, yG], [cx - 44, yG]]);
    hilo([[cx + 44, yG], [cx + 66, yG]]);
    tarjeta(g, cx - 44, yG - 16, 88, 32, true);
    rotulo(cx + 2, yG + 4.5, "RMSNorm");
    pie(cx, "NORMALIZACIÓN", "aprende la ganancia");

    // atención
    cx = 465;
    hilo([[cx - 66, yG], [cx - 44, yG]]);
    hilo([[cx + 44, yG], [cx + 66, yG]]);
    el(g, "rect", { x: cx - 36, y: yG - 24, width: 88, height: 32, rx: 8, fill: TINTE, stroke: ACCH, "stroke-width": 1 });
    el(g, "rect", { x: cx - 40, y: yG - 20, width: 88, height: 32, rx: 8, fill: TINTE, stroke: ACCH, "stroke-width": 1 });
    tarjeta(g, cx - 44, yG - 16, 88, 32, true);
    rotulo(cx + 2, yG + 4.5, "Atención");
    pie(cx, "ATENCIÓN", "bloque compuesto");

    // embedding
    cx = 635;
    tx(g, cx - 73, yG + 4, "ids", { f: MONO, s: 11, c: GRIS, a: "middle" });
    hilo([[cx - 58, yG], [cx - 40, yG]]);
    hilo([[cx + 52, yG], [cx + 74, yG]]);
    tarjeta(g, cx - 40, yG - 16, 92, 32, true);
    rotulo(cx + 8, yG + 4.5, "Embedding");
    pie(cx, "EMBEDDING", "tabla: id → fila");
  }

  /* ================================================================== 16. Esquema de circuito
   * Cable       = tensor; la barra oblicua con el shape es la marca de ancho de bus.
   * L (triáng.) = Linear: un amplificador, la ganancia es la matriz de pesos.
   * U (caja)    = función fija (SiLU) o integrado con pines (atención).
   * X (círculo) = multiplicador; S = sumador; N = ganancia variable (RMSNorm); E = memoria (embedding).
   * Punto       = toma: la misma señal va a dos sitios. Banderas = puertos de entrada y salida. */
  function renderCircuito(svg) {
    var ID = "esquema-circuito", g = raiz(svg, ID);
    var BG = "#f3f5f7", PUNTO = "#c9d0d8", WIRE = "#15614f", COMP = "#9a2e2a", BODY = "#fff7e2", INK = "#1c232d", GRIS = "#67707b";
    var defs = el(g, "defs");
    var pp = el(defs, "pattern", { id: ID + "-puntos", x: 10, y: 10, width: 20, height: 20, patternUnits: "userSpaceOnUse" });
    el(pp, "circle", { cx: 10, cy: 10, r: 0.85, fill: PUNTO });
    el(g, "rect", { x: 0.5, y: 0.5, width: 759, height: 459, rx: 14, fill: BG, stroke: "#dfe4ea", "stroke-width": 1 });
    el(g, "rect", { x: 20, y: 90, width: 720, height: 230, fill: "url(#" + ID + "-puntos)" });

    var SW = 1.5, SC = 1.6;
    var REF = { f: MONO, s: 11.5, c: COMP, w: 700, halo: BG, hw: 3 };
    function hiloC(pts) { el(g, "path", { d: ruta(pts, 0), fill: "none", stroke: WIRE, "stroke-width": SW, "stroke-linejoin": "miter", "stroke-linecap": "square" }); }
    function toma(x, y) { el(g, "circle", { cx: x, cy: y, r: 3.3, fill: WIRE }); }
    function bus(x, y, s, yTexto) {
      el(g, "line", { x1: x - 4, y1: y + 6.5, x2: x + 4, y2: y - 6.5, stroke: WIRE, "stroke-width": 1.3, "stroke-linecap": "round" });
      if (s) tx(g, x, yTexto != null ? yTexto : y - 12, s, { f: MONO, s: 11, c: WIRE, a: "middle", halo: BG, hw: 3 });
    }
    function amp(p, x, y, w, semi) { el(p, "polygon", { points: pt([x, y - semi]) + " " + pt([x + w, y]) + " " + pt([x, y + semi]), fill: BODY, stroke: COMP, "stroke-width": SC, "stroke-linejoin": "round" }); }
    function caja(p, x, y, w, h) { el(p, "rect", { x: x, y: y, width: w, height: h, fill: BODY, stroke: COMP, "stroke-width": SC }); }
    function puerto(x, y, w, letra) {
      el(g, "polygon", { points: pt([x, y - 10]) + " " + pt([x + w - 10, y - 10]) + " " + pt([x + w, y]) + " " + pt([x + w - 10, y + 10]) + " " + pt([x, y + 10]), fill: "#ffffff", stroke: WIRE, "stroke-width": SW, "stroke-linejoin": "round" });
      tx(g, x + (w - 5) / 2, y + 5, "*" + letra + "*", { f: SERIF, s: 15.5, c: INK, a: "middle" });
    }

    // encabezado
    tx(g, 36, 41, "ESQUEMA  ·  FEED-FORWARD SWIGLU  ·  LLAMA 3.2 (1B)", { s: 11, ls: 1.4, c: GRIS, w: 600 });
    formula(g, 36, 68, { s: 18, c: INK });
    // clave de designadores
    var CL = { s: 11.5, c: GRIS };
    function clave(x, y, letra, texto) { tx(g, x, y, letra, REF); tx(g, x + 14, y, texto, CL); }
    clave(512, 41, "L", "Linear (pesos)");
    clave(632, 41, "U", "función fija");
    tx(g, 512, 62, "X", REF);
    fila(g, 526, 62, ["producto", { gap: 5 }, { w: 10, d: function (p, x, y) { odot(p, x + 5, y - 4, 4.6, GRIS, 1.1); } }], "start", CL);
    el(g, "line", { x1: 632, y1: 64.5, x2: 639, y2: 52.5, stroke: WIRE, "stroke-width": 1.3, "stroke-linecap": "round" });
    tx(g, 646, 62, "ancho del bus", CL);

    var yU = 150, yM = 206, yL = 262;
    var xJ = 136, xL = 178, wL = 56, sL = 28, xU = 318, wU = 72, xX = 474, xL3 = 566, xP = 694;

    // cables
    hiloC([[64, yM], [xJ, yM]]);
    hiloC([[xJ, yM], [xJ, yU], [xL, yU]]);
    hiloC([[xJ, yM], [xJ, yL], [xL, yL]]);
    hiloC([[xL + wL, yU], [xU, yU]]);
    hiloC([[xU + wU, yU], [xX, yU], [xX, yM - 13]]);
    hiloC([[xL + wL, yL], [xX, yL], [xX, yM + 13]]);
    hiloC([[xX + 13, yM], [xL3, yM]]);
    hiloC([[xL3 + wL, yM], [xP, yM]]);
    toma(xJ, yM);
    bus(100, yM, "[T, 2048]");
    bus((xL + wL + xU) / 2, yU, "[T, 8192]");
    bus((xU + wU + xX) / 2, yU, "[T, 8192]");
    bus(338, yL, "[T, 8192]");
    bus((xX + 13 + xL3) / 2, yM, "[T, 8192]");
    bus((xL3 + wL + xP) / 2, yM, "[T, 2048]");
    tx(g, (xX + 13 + xL3) / 2, yM + 22, "*h*", { f: SERIF, s: 16, c: INK, a: "middle" });

    // puertos
    puerto(36, yM, 28, "x");
    puerto(xP, yM, 30, "y");

    // L1, L2: Linear como amplificador
    amp(g, xL, yU, wL, sL);
    tx(g, xL + 19, yU + 5.5, "*W*", { f: SERIF, s: 16.5, c: INK, a: "middle" });
    tx(g, xL, yU - sL - 7, "L1", REF);
    amp(g, xL, yL, wL, sL);
    tx(g, xL + 19, yL + 5.5, "*V*", { f: SERIF, s: 16.5, c: INK, a: "middle" });
    tx(g, xL, yL - sL - 7, "L2", REF);

    // U1: SiLU, caja de función con su curva
    caja(g, xU, yU - 27, wU, 54);
    var pts = [], i, xx, fx;
    for (i = 0; i <= 28; i++) {
      xx = -4.6 + i * 0.25;
      fx = xx / (1 + Math.exp(-xx));
      pts.push([xU + 16 + (xx + 4.6) / 7 * 40, yU + 1 - fx * 8.6]);
    }
    el(g, "path", { d: "M" + (xU + 14) + " " + (yU + 1) + "H" + (xU + 58) + "M" + r2(xU + 16 + 4.6 / 7 * 40) + " " + (yU - 21) + "V" + (yU + 6), fill: "none", stroke: COMP, "stroke-opacity": 0.35, "stroke-width": 0.9 });
    el(g, "path", { d: ruta(pts, 0), fill: "none", stroke: COMP, "stroke-width": 1.6, "stroke-linejoin": "round", "stroke-linecap": "round" });
    tx(g, xU + wU / 2, yU + 21, "SiLU", { s: 12, c: INK, a: "middle", w: 600 });
    tx(g, xU, yU - 34, "U1", REF);

    // X1: multiplicador
    otimes(g, xX, yM, 13, COMP, SC, BODY);
    tx(g, xX - 17, yM - 13, "X1", mezcla(REF, { a: "end" }));

    // L3
    amp(g, xL3, yM, wL, sL);
    tx(g, xL3 + 19, yM + 4.5, "*W_{2}*", { f: SERIF, s: 15, c: INK, a: "middle" });
    tx(g, xL3, yM - sL - 7, "L3", REF);

    // tira: resto de la biblioteca de símbolos
    var yR = 328, yG = 390, cx;
    el(g, "line", { x1: 36, y1: yR, x2: 724, y2: yR, stroke: INK, "stroke-opacity": 0.14, "stroke-width": 1 });
    tx(g, 36, yR + 19, "EL RESTO DE LA BIBLIOTECA DE SÍMBOLOS", { s: 11, ls: 1.4, c: GRIS, w: 600 });
    function pie(x, titulo, texto) {
      tx(g, x, 430, titulo, { s: 12.5, c: INK, w: 600, a: "middle" });
      tx(g, x, 444, texto, { s: 11, c: GRIS, a: "middle" });
    }
    function pin(x, y, s, ancla) { tx(g, x, y + 4, s, { f: MONO, s: 11, c: INK, a: ancla || "start" }); }

    // S1: sumador con atajo
    cx = 122;
    hiloC([[cx - 62, yG + 8], [cx - 22, yG + 8]]);
    hiloC([[cx + 4, yG + 8], [cx + 21, yG + 8]]);
    hiloC([[cx + 43, yG + 8], [cx + 62, yG + 8]]);
    hiloC([[cx - 42, yG + 8], [cx - 42, yG - 18], [cx + 32, yG - 18], [cx + 32, yG - 3]]);
    toma(cx - 42, yG + 8);
    caja(g, cx - 22, yG - 3, 26, 22);
    tx(g, cx - 9, yG + 12.5, "*f*", { f: SERIF, s: 14, c: INK, a: "middle" });
    oplus(g, cx + 32, yG + 8, 11, COMP, SC, BODY);
    tx(g, cx + 46, yG - 6, "S1", REF);
    pie(cx, "Suma residual", "unión sumadora");

    // N1: RMSNorm como amplificador de ganancia variable
    cx = 294;
    hiloC([[cx - 56, yG], [cx - 22, yG]]);
    hiloC([[cx + 22, yG], [cx + 56, yG]]);
    amp(g, cx - 22, yG, 44, 22);
    cable(g, [[cx - 24, yG + 21], [cx + 15, yG - 21]], { c: COMP, sw: 1.3, punta: [7, 2.6] });
    tx(g, cx - 22, yG - 28, "N1", REF);
    pie(cx, "RMSNorm", "ganancia variable");

    // U2: atención como integrado con pines
    cx = 466;
    caja(g, cx - 26, yG - 24, 60, 48);
    [["Q", -13], ["K", 0], ["V", 13]].forEach(function (e) {
      hiloC([[cx - 50, yG + e[1]], [cx - 26, yG + e[1]]]);
      pin(cx - 21, yG + e[1], e[0]);
    });
    hiloC([[cx + 34, yG], [cx + 58, yG]]);
    tx(g, cx + 12, yG + 4.5, "Attn", { s: 12, c: INK, a: "middle", w: 600 });
    tx(g, cx - 26, yG - 30, "U2", REF);
    pie(cx, "Atención", "integrado de tres entradas");

    // E1: embedding como memoria
    cx = 638;
    caja(g, cx - 28, yG - 20, 58, 40);
    hiloC([[cx - 54, yG], [cx - 28, yG]]);
    hiloC([[cx + 30, yG], [cx + 56, yG]]);
    pin(cx - 23, yG, "id");
    tx(g, cx + 12, yG + 5.5, "*E*", { f: SERIF, s: 16, c: INK, a: "middle" });
    tx(g, cx - 28, yG - 26, "E1", REF);
    pie(cx, "Embedding", "memoria: id → fila");
  }

  /* ------------------------------------------------------------------ registro */

  window.NOTACIONES.push({
    n: 13,
    id: "plano-tecnico",
    nombre: "Plano técnico",
    convencion: "Dibujo técnico de ingeniería: cadena de cotas, rayado de sección, recuadros de referencia y cajetín.",
    enfatiza: "Dónde cambia el shape (las cotas cortan justo en cada Linear) y qué piezas tienen pesos (las rayadas).",
    render: renderPlano
  });
  window.NOTACIONES.push({
    n: 14,
    id: "mapa-metro",
    nombre: "Mapa de metro",
    convencion: "Mapas de transporte al estilo de Harry Beck: líneas de color a 0 y 45 grados, estaciones, transbordos y zonas.",
    enfatiza: "El recorrido de cada camino de datos y el punto donde se juntan; las zonas dan el shape de un vistazo.",
    render: renderMetro
  });
  window.NOTACIONES.push({
    n: 15,
    id: "tarjetas-editoriales",
    nombre: "Tarjetas editoriales",
    convencion: "Figuras de artículos interactivos al estilo de Distill: tarjetas suaves, versalitas, un solo acento y notas al margen.",
    enfatiza: "Qué se aprende (lo único con color) frente a qué es fijo, con la explicación escrita junto a la pieza.",
    render: renderTarjetas
  });
  window.NOTACIONES.push({
    n: 16,
    id: "esquema-circuito",
    nombre: "Esquema de circuito",
    convencion: "Esquemáticos electrónicos: símbolos tipo IEEE, designadores de referencia (L1, U1, X1), tomas y marca de ancho de bus.",
    enfatiza: "Cada componente tiene un identificador único que se puede citar en el texto, y el cableado exacto entre ellos.",
    render: renderCircuito
  });
})();
