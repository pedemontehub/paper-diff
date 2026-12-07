/*
 * Notaciones para el grafo computacional: opciones 1 a 4.
 *
 * Cada opción dibuja el mismo grafo de referencia, la FFN SwiGLU de Llama 3.2 (1B),
 *     FFN(x) = ( SiLU(x W) ⊙ (x V) ) W2        x: [T, 2048]   W, V: 2048 → 8192   W2: 8192 → 2048
 * y una tira con el resto del sistema: suma residual, RMSNorm, atención y embedding.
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
  var BACK = 2; // la punta de flecha sobresale 2 px del trazo, así el trazo nunca asoma por la punta
  var CELDAS = [116, 292, 468, 644]; // centros de las cuatro celdas de la tira

  /* ---------- utilidades ---------- */

  function el(parent, tag, attrs, text) {
    var e = document.createElementNS(NS, tag), k;
    for (k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function merge(a, b) {
    var o = {}, k;
    for (k in a) o[k] = a[k];
    for (k in b) o[k] = b[k];
    return o;
  }
  function fx(p) { return +p[0].toFixed(2) + "," + +p[1].toFixed(2); }

  // Grupo raíz de la opción: si se vuelve a llamar render() sobre el mismo svg, reemplaza el anterior.
  function raiz(svg, id) {
    var viejo = svg.querySelector('g[data-notacion="' + id + '"]');
    if (viejo) viejo.parentNode.removeChild(viejo);
    return el(svg, "g", { "data-notacion": id, "text-rendering": "geometricPrecision" });
  }
  function lamina(g, fondo, borde) {
    el(g, "rect", { x: 0.5, y: 0.5, width: 759, height: 459, rx: 14, fill: fondo, stroke: borde, "stroke-width": 1 });
  }

  // Mini-marcado de matemática: *x* cursiva, _{2} subíndice, ^{T} superíndice.
  function parse(s) {
    var out = [], it = false, lvl = 0, buf = "", i, c;
    function flush() { if (buf) { out.push({ t: buf, i: it, lvl: lvl }); buf = ""; } }
    for (i = 0; i < s.length; i++) {
      c = s[i];
      if (c === "*") { flush(); it = !it; }
      else if ((c === "_" || c === "^") && s[i + 1] === "{") { flush(); lvl = c === "_" ? -1 : 1; i++; }
      else if (c === "}" && lvl !== 0) { flush(); lvl = 0; }
      else buf += c;
    }
    flush();
    return out;
  }
  // Texto con sub y superíndices por <tspan dy>. s: { font, size, fill, anchor, weight, track, italic }
  function tx(parent, x, y, markup, s) {
    var fs = s.size || 13, cur = 0;
    var t = el(parent, "text", {
      x: x, y: y, "font-family": s.font || SANS, "font-size": fs, fill: s.fill,
      "text-anchor": s.anchor || "start", "font-weight": s.weight, "letter-spacing": s.track,
      "font-style": s.italic ? "italic" : null, style: "white-space:pre"
    });
    t.setAttributeNS(XML, "xml:space", "preserve");
    parse(markup).forEach(function (sg) {
      var ts = el(t, "tspan", {}, sg.t);
      var target = sg.lvl < 0 ? fs * 0.26 : sg.lvl > 0 ? -fs * 0.38 : 0;
      if (target !== cur) { ts.setAttribute("dy", (target - cur).toFixed(2)); cur = target; }
      if (sg.lvl) ts.setAttribute("font-size", Math.max(11, fs * 0.72).toFixed(1));
      if (sg.i) ts.setAttribute("font-style", "italic");
    });
    return t;
  }
  // Ancho real del texto. Si el svg todavía no está en el documento (o está oculto), se mide
  // una copia en un svg auxiliar invisible; solo sin motor de layout se cae a una estimación.
  var banco = null;
  function ancho(t, markup, s) {
    var w = 0, c;
    try { w = t.getComputedTextLength(); } catch (e) { w = 0; }
    if (!(w > 0)) {
      try {
        if (!banco) banco = el(null, "svg", { width: 10, height: 10, "aria-hidden": "true", style: "position:absolute;left:-9999px;top:-9999px;visibility:hidden" });
        (document.body || document.documentElement).appendChild(banco);
        c = banco.appendChild(t.cloneNode(true));
        w = c.getComputedTextLength();
        banco.removeChild(c);
        banco.parentNode.removeChild(banco);
      } catch (e) { w = 0; }
    }
    if (!(w > 0)) {
      var n = markup.replace(/[_^]\{/g, "").replace(/[*}]/g, "").length;
      w = n * s.size * (s.font === MONO ? 0.6 : s.font === SERIF ? 0.46 : 0.52);
    }
    return w;
  }
  // ⊙ dibujado (no depende de que la fuente tenga el glifo).
  function odot(parent, x, y, r, color, sw, fondo) {
    el(parent, "circle", { cx: x, cy: y, r: r, fill: fondo || "none", stroke: color, "stroke-width": sw });
    el(parent, "circle", { cx: x, cy: y, r: Math.max(1.3, r * 0.2), fill: color });
  }
  // ⊕ dibujado.
  function oplus(parent, x, y, r, color, sw, fondo) {
    var k = r * 0.52;
    el(parent, "circle", { cx: x, cy: y, r: r, fill: fondo || "none", stroke: color, "stroke-width": sw });
    el(parent, "path", { d: "M" + (x - k) + "," + y + " H" + (x + k) + " M" + x + "," + (y - k) + " V" + (y + k), stroke: color, "stroke-width": sw, fill: "none" });
  }
  // Renglón: trozos de texto y glifos dibujados en fila. Un glifo es { odot: 1 } (⊙), { gap: n }
  // o { w: ancho, draw: function (g, x) {...} } (se dibuja con la línea base en y = 0).
  // s.anchor alinea el renglón entero; s.maxw lo encoge si no entra.
  function flow(parent, x, y, items, s) {
    var g = el(parent, "g", {}), cx = 0, fs = s.size, st = merge(s, { anchor: "start" });
    items.forEach(function (it) {
      if (typeof it === "string") { cx += ancho(tx(g, cx, 0, it, st), it, s); return; }
      if (it.odot) {
        var r = fs * 0.32, pad = fs * 0.27;
        odot(g, cx + pad + r, -fs * 0.31, r, s.fill, Math.max(0.9, fs * 0.065));
        cx += 2 * (pad + r);
      } else if (it.draw) {
        it.draw(g, cx);
        cx += it.w;
      } else if (it.gap) cx += it.gap;
    });
    var k = s.maxw && cx > s.maxw ? s.maxw / cx : 1, w = cx * k;
    var off = s.anchor === "middle" ? -w / 2 : s.anchor === "end" ? -w : 0;
    g.setAttribute("transform", "translate(" + (x + off).toFixed(2) + "," + y + ")" + (k < 1 ? " scale(" + k.toFixed(4) + ")" : ""));
    return w;
  }
  function marker(defs, id, color, len, wid, stealth) {
    var m = el(defs, "marker", {
      id: id, markerUnits: "userSpaceOnUse", markerWidth: len, markerHeight: wid,
      viewBox: "0 0 " + len + " " + wid, refX: len - BACK, refY: wid / 2, orient: "auto"
    });
    el(m, "path", {
      d: "M0,0 L" + len + "," + wid / 2 + " L0," + wid + (stealth ? " L" + len * 0.3 + "," + wid / 2 : "") + " Z",
      fill: color
    });
  }
  // Polilínea con esquinas redondeadas (s.r) y punta opcional (s.arrow = id del marker).
  // El último punto es donde toca la punta.
  function wire(parent, pts, s) {
    var P = pts.map(function (p) { return [p[0], p[1]]; }), n = P.length, i, d;
    if (s.arrow) {
      var a = P[n - 2], b = P[n - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      b[0] -= (b[0] - a[0]) / L * BACK;
      b[1] -= (b[1] - a[1]) / L * BACK;
    }
    d = "M" + fx(P[0]);
    for (i = 1; i < n; i++) {
      if (s.r && i < n - 1) {
        var A = P[i - 1], B = P[i + 1], Q = P[i];
        var l1 = Math.hypot(A[0] - Q[0], A[1] - Q[1]), l2 = Math.hypot(B[0] - Q[0], B[1] - Q[1]);
        var rr = Math.min(s.r, l1 / 2, l2 / 2);
        d += " L" + fx([Q[0] + (A[0] - Q[0]) / l1 * rr, Q[1] + (A[1] - Q[1]) / l1 * rr]) +
             " Q" + fx(Q) + " " + fx([Q[0] + (B[0] - Q[0]) / l2 * rr, Q[1] + (B[1] - Q[1]) / l2 * rr]);
      } else d += " L" + fx(P[i]);
    }
    return el(parent, "path", {
      d: d, fill: "none", stroke: s.stroke, "stroke-width": s.sw, "stroke-linejoin": "round",
      "marker-end": s.arrow ? "url(#" + s.arrow + ")" : null
    });
  }
  // Arista recta entre dos nodos circulares, de borde a borde.
  function link(parent, a, b, ra, rb, s) {
    var L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    return wire(parent, [[a[0] + ux * ra, a[1] + uy * ra], [b[0] - ux * rb, b[1] - uy * rb]], s);
  }
  // Encabezado común: de qué modelo es el grafo y su fórmula.
  function encabezado(g, gris, tinta) {
    tx(g, 28, 36, "Feed-forward SwiGLU · Llama 3.2 (1B)", { size: 11.5, fill: gris, track: "0.02em" });
    flow(g, 28, 60, ["FFN(*x*) = (SiLU(*xW*)", { odot: 1 }, "*xV*) *W*_{2}"], { font: SERIF, size: 17, fill: tinta });
  }
  // Separador de la tira, con su rótulo centrado sobre la línea.
  function separador(g, y, fondo, regla, gris) {
    el(g, "path", { d: "M28," + y + " H732", stroke: regla, "stroke-width": 1 });
    el(g, "rect", { x: 296, y: y - 8, width: 168, height: 16, fill: fondo });
    tx(g, 380, y + 4, "RESTO DEL SISTEMA", { size: 11, fill: gris, anchor: "middle", track: "0.14em" });
  }

  /* =====================================================================
   * 1. Goodfellow: cada nodo es una variable; la operación se anota junto
   *    al nodo que produce; las aristas no llevan rótulo.
   * ===================================================================== */
  function renderGoodfellow(svg) {
    var ID = "goodfellow";
    var C = { fondo: "#FAF7F0", borde: "#E5DCC9", tinta: "#26221C", gris: "#786F61", acento: "#9B3A26", sombra: "#E9DFC8", nodo: "#FFFFFF", regla: "#D8CEB9" };
    var g = raiz(svg, ID), defs = el(g, "defs", {});
    marker(defs, ID + "-flecha", C.tinta, 9, 6.6);
    marker(defs, ID + "-flecha-ch", C.tinta, 7.5, 5.6);
    lamina(g, C.fondo, C.borde);
    encabezado(g, C.gris, C.tinta);

    // grafo principal: el mismo motivo para cada matmul (dato abajo a la izquierda, parámetro arriba)
    var R = 20, E = { stroke: C.tinta, sw: 1.25, arrow: ID + "-flecha" };
    var N = {
      W: [60, 112], x: [60, 196], V: [60, 280], u1: [170, 154], u2: [170, 238],
      a: [280, 154], h: [390, 196], W2: [390, 112], y: [500, 154]
    };
    var nombre = { W: "*W*", x: "*x*", V: "*V*", u1: "*u*^{(1)}", u2: "*u*^{(2)}", a: "*a*", h: "*h*", W2: "*W*_{2}", y: "*y*" };
    [["W", "u1"], ["x", "u1"], ["x", "u2"], ["V", "u2"], ["u1", "a"], ["a", "h"], ["u2", "h"], ["h", "y"], ["W2", "y"]]
      .forEach(function (e) { link(g, N[e[0]], N[e[1]], R, R, E); });
    Object.keys(N).forEach(function (k) {
      var p = N[k], param = k === "W" || k === "V" || k === "W2";
      el(g, "circle", { cx: p[0], cy: p[1], r: R, fill: param ? C.sombra : C.nodo, stroke: C.tinta, "stroke-width": 1.25 });
      tx(g, p[0], p[1] + 5.5, nombre[k], { font: SERIF, size: 17, fill: C.tinta, anchor: "middle" });
    });
    var op = { font: SERIF, size: 13, fill: C.acento, anchor: "middle", italic: 1 };
    tx(g, 170, 154 - R - 9, "matmul", op);
    tx(g, 280, 154 - R - 9, "SiLU", op);
    tx(g, 500, 154 - R - 9, "matmul", op);
    tx(g, 170, 238 + R + 18, "matmul", op);
    odot(g, 390, 196 + R + 14, 6, C.acento, 1.2);

    // tabla de variables: en esta notación los shapes viven fuera del grafo
    var px = 560;
    tx(g, px, 104, "VARIABLES", { size: 11, fill: C.gris, track: "0.14em" });
    [["*x*", "[T, 2048]"], ["*W*, *V*", "[2048, 8192]"], ["*u*^{(1)}, *u*^{(2)}, *a*, *h*", "[T, 8192]"],
      ["*W*_{2}", "[8192, 2048]"], ["*y*", "[T, 2048]"]].forEach(function (r, i) {
      var yy = 130 + i * 23;
      tx(g, px, yy, r[0], { font: SERIF, size: 15, fill: C.tinta });
      tx(g, 732, yy, r[1], { font: MONO, size: 11.5, fill: C.gris, anchor: "end" });
    });
    el(g, "path", { d: "M" + px + ",238 H732", stroke: C.regla, "stroke-width": 1 });
    var clave = { size: 11.5, fill: C.tinta };
    el(g, "circle", { cx: px + 7, cy: 254, r: 6.5, fill: C.nodo, stroke: C.tinta, "stroke-width": 1.1 });
    tx(g, px + 24, 258, "variable (tensor)", clave);
    el(g, "circle", { cx: px + 7, cy: 274, r: 6.5, fill: C.sombra, stroke: C.tinta, "stroke-width": 1.1 });
    tx(g, px + 24, 278, "parámetro", clave);
    tx(g, px + 7, 298, "op", { font: SERIF, size: 13, fill: C.acento, anchor: "middle", italic: 1 });
    tx(g, px + 24, 298, "operación que lo produce", clave);

    // tira: el resto del sistema con la misma regla (hojas → nodo anotado)
    separador(g, 330, C.fondo, C.regla, C.gris);
    var r = 11, e2 = { stroke: C.tinta, sw: 1.1, arrow: ID + "-flecha-ch" };
    var op2 = { font: SERIF, size: 13, fill: C.acento, italic: 1 };
    function mini(i, titulo, nodos, aristas) {
      var cx = CELDAS[i];
      tx(g, cx, 356, titulo, { size: 11.5, fill: C.tinta, anchor: "middle", weight: 600 });
      var P = nodos.map(function (n) { return [cx + n[0], 404 + n[1]]; });
      aristas.forEach(function (a) { link(g, P[a[0]], P[a[1]], r, r, e2); });
      nodos.forEach(function (n, j) {
        el(g, "circle", { cx: P[j][0], cy: P[j][1], r: r, fill: n[3] ? C.sombra : C.nodo, stroke: C.tinta, "stroke-width": 1.1 });
        tx(g, P[j][0], P[j][1] + 4.3, n[2], { font: SERIF, size: 13, fill: C.tinta, anchor: "middle" });
      });
      return cx;
    }
    var cx = mini(0, "Suma residual", [[-50, 18, "*x*"], [-2, -16, "*z*"], [46, 18, "*y*"]], [[0, 1], [1, 2], [0, 2]]);
    tx(g, cx - 19, 404 - 16 - 6, "f", merge(op2, { anchor: "end" }));
    tx(g, cx + 63, 404 + 18 + 5.5, "+", { font: SERIF, size: 17, fill: C.acento });
    cx = mini(1, "RMSNorm", [[-62, -16, "*x*"], [-62, 16, "*g*", 1], [-4, 0, "*y*"]], [[0, 2], [1, 2]]);
    tx(g, cx + 14, 408.3, "RMSNorm", op2);
    cx = mini(2, "Atención", [[-52, -16, "*x*"], [-52, 16, "θ", 1], [6, 0, "*a*"]], [[0, 2], [1, 2]]);
    tx(g, cx + 24, 408.3, "attn", op2);
    cx = mini(3, "Embedding", [[-58, -16, "*t*"], [-58, 16, "*E*", 1], [0, 0, "*e*"]], [[0, 2], [1, 2]]);
    tx(g, cx + 18, 408.3, "lookup", op2);
  }

  /* =====================================================================
   * 2. Paper TikZ: trazo fino negro, matemática en serif, parámetros como
   *    cuadrados pequeños; el tensor es la flecha.
   * ===================================================================== */
  function renderTikz(svg) {
    var ID = "paper-tikz";
    var C = { fondo: "#FFFFFF", borde: "#DCDCDC", tinta: "#111111", gris: "#555555", tinte: "#E3EBF6", tinteOsc: "#B7C9E4", grisF: "#F2F2F2" };
    var g = raiz(svg, ID), defs = el(g, "defs", {});
    marker(defs, ID + "-stealth", C.tinta, 8.5, 5.6, true);
    lamina(g, C.fondo, C.borde);

    var LW = 0.9, yT = 76, yC = 142, yB = 208;
    var F = { stroke: C.tinta, sw: LW, r: 2.5, arrow: ID + "-stealth" }, L = { stroke: C.tinta, sw: LW, r: 2.5 };
    var mat = { font: SERIF, size: 15, fill: C.tinta, anchor: "middle" };
    var sh = { font: SERIF, size: 12, fill: C.gris, anchor: "middle" };
    function cuadro(cx, cy, s, lado) {
      var h = (lado || 34) / 2;
      el(g, "rect", { x: cx - h, y: cy - h, width: 2 * h, height: 2 * h, fill: C.tinte, stroke: C.tinta, "stroke-width": LW });
      tx(g, cx, cy + (lado ? 4.2 : 5), s, lado ? merge(mat, { size: 13 }) : mat);
    }
    function pildora(cx, cy, w, h, s) {
      el(g, "rect", { x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: h / 2, fill: C.fondo, stroke: C.tinta, "stroke-width": LW });
      tx(g, cx, cy + 4.3, s, { font: SERIF, size: 13, fill: C.tinta, anchor: "middle" });
    }

    // figura principal
    tx(g, 42, yC + 5.5, "*x*", merge(mat, { size: 17 }));
    wire(g, [[56, yC], [124, yC]], L);
    wire(g, [[124, yC], [124, yT], [182, yT]], F);
    wire(g, [[124, yC], [124, yB], [182, yB]], F);
    el(g, "circle", { cx: 124, cy: yC, r: 2.3, fill: C.tinta });
    cuadro(199, yT, "*W*");
    cuadro(199, yB, "*V*");
    wire(g, [[216, yT], [318, yT]], F);
    pildora(342, yT, 48, 24, "SiLU");
    wire(g, [[366, yT], [478, yT], [478, yC - 13]], F);
    wire(g, [[216, yB], [478, yB], [478, yC + 13]], F);
    odot(g, 478, yC, 13, C.tinta, LW, C.fondo);
    wire(g, [[491, yC], [572, yC]], F);
    cuadro(589, yC, "*W*_{2}");
    wire(g, [[606, yC], [694, yC]], F);
    tx(g, 708, yC + 5.5, "*y*", merge(mat, { size: 17 }));
    tx(g, 90, yC + 18, "[*T*, 2048]", sh);
    tx(g, 267, yT + 18, "[*T*, 8192]", sh);
    tx(g, 267, yB + 18, "[*T*, 8192]", sh);
    tx(g, 531, yC - 8, "*h*", mat);
    tx(g, 531, yC + 18, "[*T*, 8192]", sh);
    tx(g, 650, yC + 18, "[*T*, 2048]", sh);

    // pie de figura, como en un paper
    flow(g, 380, 260, ["Figura 1: FFN SwiGLU de Llama 3.2 (1B),  *y* = (SiLU(*xW*)", { odot: 1 }, "*xV*) *W*_{2}."],
      { font: SERIF, size: 13.5, fill: C.tinta, anchor: "middle", maxw: 690 });
    flow(g, 380, 279, ["Cuadrado: parámetro · píldora: activación · círculo: operación elemento a elemento · flecha: tensor"],
      { font: SERIF, size: 12, fill: C.gris, anchor: "middle", maxw: 690 });

    // subfiguras (a)–(d): el resto del sistema
    var cy = 358, cx, sub = { font: SERIF, size: 12.5, fill: C.tinta, anchor: "middle" }, ySub = 422;
    // (a) suma residual
    cx = CELDAS[0];
    wire(g, [[cx - 40, cy], [cx - 40, cy - 27], [cx + 37, cy - 27], [cx + 37, cy - 11]], F);
    wire(g, [[cx - 64, cy], [cx - 17, cy]], F);
    el(g, "circle", { cx: cx - 40, cy: cy, r: 2.3, fill: C.tinta });
    el(g, "rect", { x: cx - 17, y: cy - 10, width: 26, height: 20, rx: 10, fill: C.fondo, stroke: C.tinta, "stroke-width": LW });
    tx(g, cx - 4, cy + 4.3, "*f*", { font: SERIF, size: 13, fill: C.tinta, anchor: "middle" });
    wire(g, [[cx + 9, cy], [cx + 26, cy]], F);
    oplus(g, cx + 37, cy, 11, C.tinta, LW, C.fondo);
    wire(g, [[cx + 48, cy], [cx + 68, cy]], F);
    tx(g, cx, ySub, "(a) suma residual", sub);
    // (b) RMSNorm: la operación es una píldora; su ganancia g, un cuadrado que entra
    cx = CELDAS[1];
    wire(g, [[cx - 68, cy], [cx - 42, cy]], F);
    pildora(cx, cy, 84, 24, "RMSNorm");
    wire(g, [[cx + 42, cy], [cx + 68, cy]], F);
    cuadro(cx, cy - 39, "*g*", 20);
    wire(g, [[cx, cy - 29], [cx, cy - 12]], F);
    tx(g, cx, ySub, "(b) RMSNorm", sub);
    // (c) atención: bloque compuesto con tres entradas
    cx = CELDAS[2];
    el(g, "rect", { x: cx - 14, y: cy - 27, width: 56, height: 54, rx: 3, fill: C.grisF, stroke: C.tinta, "stroke-width": LW });
    tx(g, cx + 14, cy + 4.5, "Attn", { font: SERIF, size: 13, fill: C.tinta, anchor: "middle" });
    [["*q*", -17], ["*k*", 0], ["*v*", 17]].forEach(function (q) {
      wire(g, [[cx - 46, cy + q[1]], [cx - 14, cy + q[1]]], F);
      tx(g, cx - 55, cy + q[1] + 4, q[0], { font: SERIF, size: 12.5, fill: C.tinta, anchor: "middle" });
    });
    wire(g, [[cx + 42, cy], [cx + 68, cy]], F);
    tx(g, cx, ySub, "(c) atención", sub);
    // (d) embedding: tabla de parámetros con una fila elegida
    cx = CELDAS[3];
    tx(g, cx - 54, cy + 4.3, "*t*", { font: SERIF, size: 13.5, fill: C.tinta, anchor: "middle" });
    wire(g, [[cx - 46, cy], [cx - 18, cy]], F);
    el(g, "rect", { x: cx - 18, y: cy - 20, width: 36, height: 40, fill: C.tinte, stroke: "none" });
    el(g, "rect", { x: cx - 18, y: cy - 4, width: 36, height: 8, fill: C.tinteOsc });
    el(g, "path", { d: [-12, -4, 4, 12].map(function (d) { return "M" + (cx - 18) + "," + (cy + d) + " H" + (cx + 18); }).join(" "), stroke: C.tinta, "stroke-width": 0.5 });
    el(g, "rect", { x: cx - 18, y: cy - 20, width: 36, height: 40, fill: "none", stroke: C.tinta, "stroke-width": LW });
    tx(g, cx, cy - 27, "*E*", { font: SERIF, size: 13.5, fill: C.tinta, anchor: "middle" });
    wire(g, [[cx + 18, cy], [cx + 50, cy]], F);
    tx(g, cx, ySub, "(d) embedding", sub);
  }

  /* =====================================================================
   * 3. Bloques con ecuación: cada bloque dice qué es, qué calcula y qué
   *    shape sale. Azul = con parámetros, ámbar = sin parámetros.
   * ===================================================================== */
  function renderBloques(svg) {
    var ID = "bloques-ecuacion";
    var C = {
      fondo: "#F5F7FA", borde: "#DEE4EC", tinta: "#17202A", gris: "#5F6C7B", linea: "#3A4654", regla: "#D3DAE3", blanco: "#FFFFFF",
      azul: "#2C6CB8", azulT: "#1F5699", azulF: "#E2ECFA", ambar: "#BE8E2E", ambarT: "#84590B", ambarF: "#FAEFD4"
    };
    var g = raiz(svg, ID), defs = el(g, "defs", {});
    marker(defs, ID + "-flecha", C.linea, 8.5, 6.6);
    lamina(g, C.fondo, C.borde);
    encabezado(g, C.gris, C.tinta);

    // clave: color = tiene o no parámetros; al pie de cada bloque, el shape que sale
    function muestra(tipo) {
      return { w: 19, draw: function (gg, x) { el(gg, "rect", { x: x, y: -10, width: 12, height: 12, rx: 3.5, fill: C[tipo + "F"], stroke: C[tipo], "stroke-width": 1.2 }); } };
    }
    var kt = { size: 11.5, fill: C.gris, anchor: "end" };
    flow(g, 732, 36, [muestra("azul"), "con parámetros", { gap: 18 }, muestra("ambar"), "sin parámetros"], kt);
    flow(g, 732, 57, [{ w: 50, draw: function (gg, x) { tx(gg, x, 0, "[T, d]", { font: MONO, size: 11, fill: C.gris }); } }, "shape que sale del bloque"], kt);

    function bloque(x, y, w, h, tipo, titulo, eq, shape, eqSize) {
      el(g, "rect", { x: x, y: y, width: w, height: h, rx: 9, fill: C[tipo + "F"], stroke: C[tipo], "stroke-width": 1.3 });
      tx(g, x + 12, y + 20, titulo, { size: 11.5, fill: C[tipo + "T"], weight: 700, track: "0.02em" });
      flow(g, x + w / 2, y + (shape ? 42 : 46), eq, { font: SERIF, size: eqSize || 16, fill: C.tinta, anchor: "middle", maxw: w - 20 });
      if (shape) tx(g, x + w - 11, y + h - 9, shape, { font: MONO, size: 11, fill: C.gris, anchor: "end" });
    }
    function ficha(cx, cy, s) {
      el(g, "rect", { x: cx - 18, y: cy - 14, width: 36, height: 28, rx: 14, fill: C.blanco, stroke: C.linea, "stroke-width": 1.3 });
      tx(g, cx, cy + 5.3, s, { font: SERIF, size: 16, fill: C.tinta, anchor: "middle" });
    }

    var yT = 128, yC = 198, yB = 268, H = 70, Wd = 118, c1 = 120, c2 = 262, c3 = 418, c4 = 560;
    var F = { stroke: C.linea, sw: 1.4, r: 7, arrow: ID + "-flecha" };
    wire(g, [[76, yC], [102, yC], [102, yT], [c1, yT]], F);
    wire(g, [[76, yC], [102, yC], [102, yB], [c1, yB]], F);
    ficha(58, yC, "*x*");
    tx(g, 58, yC + 32, "[T, 2048]", { font: MONO, size: 11, fill: C.gris, anchor: "middle" });
    wire(g, [[c1 + Wd, yT], [c2, yT]], F);
    wire(g, [[c2 + Wd, yT], [399, yT], [399, yC - 14], [c3, yC - 14]], F);
    wire(g, [[c1 + Wd, yB], [399, yB], [399, yC + 14], [c3, yC + 14]], F);
    wire(g, [[c3 + Wd, yC], [c4, yC]], F);
    wire(g, [[c4 + Wd, yC], [696, yC]], F);
    bloque(c1, yT - H / 2, Wd, H, "azul", "Linear", ["*a* = *xW*"], "[T, 8192]");
    bloque(c1, yB - H / 2, Wd, H, "azul", "Linear", ["*b* = *xV*"], "[T, 8192]");
    bloque(c2, yT - H / 2, Wd, H, "ambar", "SiLU", ["*g* = *a* · σ(*a*)"], "[T, 8192]");
    bloque(c3, yC - H / 2, Wd, H, "ambar", "Producto", ["*h* = *g*", { odot: 1 }, "*b*"], "[T, 8192]");
    bloque(c4, yC - H / 2, Wd, H, "azul", "Linear", ["*y* = *hW*_{2}"], "[T, 2048]");
    ficha(714, yC, "*y*");

    // tira: los otros bloques del sistema, con su fórmula
    separador(g, 330, C.fondo, C.regla, C.gris);
    [["ambar", "Suma residual", ["*y* = *x* + *f*(*x*)"]],
      ["azul", "RMSNorm", ["*y* = *g*", { odot: 1 }, "*x* / rms(*x*)"]],
      ["azul", "Atención", ["softmax(*QK*^{T}/√*d*) *V*"]],
      ["azul", "Embedding", ["*e* = *E*[*t*]"]]].forEach(function (b, i) {
      bloque(28 + i * 180, 352, 164, 64, b[0], b[1], b[2], null, 15);
    });
  }

  /* =====================================================================
   * 4. Flujo de señal (DSP): la señal es un cable; el parámetro, una
   *    ganancia (triángulo); producto y suma, uniones circulares; la
   *    bifurcación, un punto de toma; el shape, la barra del bus.
   * ===================================================================== */
  function renderDsp(svg) {
    var ID = "flujo-senal";
    var C = { fondo: "#101B26", borde: "#1F2E3C", cable: "#DAE4EC", gris: "#8B9DAC", regla: "#273847", ambar: "#EDB45A", verde: "#6CCFC5" };
    var g = raiz(svg, ID), defs = el(g, "defs", {});
    marker(defs, ID + "-flecha", C.cable, 8.5, 6.4);
    lamina(g, C.fondo, C.borde);
    encabezado(g, C.gris, C.cable);

    var SW = 1.4, F = { stroke: C.cable, sw: SW, arrow: ID + "-flecha" }, L = { stroke: C.cable, sw: SW };
    var shp = { font: MONO, size: 11, fill: C.gris, anchor: "middle" };
    function ganancia(x, cy, len, hh, s, fs, dx) { // triángulo con la base en x
      el(g, "path", { d: "M" + x + "," + (cy - hh) + " L" + (x + len) + "," + cy + " L" + x + "," + (cy + hh) + " Z", fill: C.ambar, "fill-opacity": 0.13, stroke: C.ambar, "stroke-width": SW, "stroke-linejoin": "round" });
      tx(g, x + dx, cy + fs * 0.33, s, { font: SERIF, size: fs, fill: C.ambar, anchor: "middle" });
    }
    function caja(x, y, w, h) {
      el(g, "rect", { x: x, y: y, width: w, height: h, rx: 2, fill: C.verde, "fill-opacity": 0.1, stroke: C.verde, "stroke-width": SW });
    }
    function toma(x, y) { el(g, "circle", { cx: x, cy: y, r: 3.3, fill: C.cable }); }
    function borne(x, y) { el(g, "circle", { cx: x, cy: y, r: 4, fill: C.fondo, stroke: C.cable, "stroke-width": SW }); }
    function bus(x, y, s) { // barra de ancho de bus con el shape encima
      el(g, "path", { d: "M" + (x - 4) + "," + (y + 6) + " L" + (x + 4) + "," + (y - 6), stroke: C.cable, "stroke-width": 1.1 });
      if (s) tx(g, x, y - 14, s, shp);
    }

    // clave
    var kt = { size: 11, fill: C.gris, anchor: "end" };
    flow(g, 732, 36, [
      { w: 19, draw: function (gg, x) { el(gg, "path", { d: "M" + x + ",-10 L" + (x + 11) + ",-4 L" + x + ",2 Z", fill: C.ambar, "fill-opacity": 0.13, stroke: C.ambar, "stroke-width": 1.1, "stroke-linejoin": "round" }); } },
      "ganancia: parámetro", { gap: 20 },
      { w: 19, draw: function (gg, x) { el(gg, "rect", { x: x, y: -9.5, width: 11, height: 11, rx: 1.5, fill: C.verde, "fill-opacity": 0.1, stroke: C.verde, "stroke-width": 1.1 }); } },
      "caja: función no lineal"
    ], kt);
    flow(g, 732, 56, [
      { w: 25, draw: function (gg, x) { el(gg, "path", { d: "M" + x + ",-4 H" + (x + 17), stroke: C.cable, "stroke-width": 1.1 }); el(gg, "circle", { cx: x + 8.5, cy: -4, r: 2.8, fill: C.cable }); } },
      "toma: copia la señal", { gap: 20 },
      { w: 25, draw: function (gg, x) { el(gg, "path", { d: "M" + x + ",-4 H" + (x + 17) + " M" + (x + 5) + ",1 L" + (x + 12) + ",-9", stroke: C.cable, "stroke-width": 1.1, fill: "none" }); } },
      "barra: shape del cable"
    ], kt);

    // diagrama principal
    var yT = 134, yC = 200, yB = 266;
    tx(g, 38, yC + 5.5, "*x*", { font: SERIF, size: 17, fill: C.cable, anchor: "middle" });
    wire(g, [[60, yC], [140, yC]], L);
    bus(100, yC, "[T, 2048]");
    wire(g, [[140, yC], [140, yT], [208, yT]], F);
    wire(g, [[140, yC], [140, yB], [208, yB]], F);
    toma(140, yC);
    borne(56, yC);
    ganancia(208, yT, 54, 28, "*W*", 16, 19);
    ganancia(208, yB, 54, 28, "*V*", 16, 18);
    wire(g, [[262, yT], [352, yT]], F);
    bus(307, yT, "[T, 8192]");
    caja(352, yT - 24, 48, 48);
    // curva de SiLU(z) = z·σ(z), z ∈ [-4, 4], sobre sus ejes
    el(g, "path", { d: "M358," + (yT + 9) + " H394 M376," + (yT - 18) + " V" + (yT + 18), stroke: C.gris, "stroke-width": 0.8 });
    var pts = [], z;
    for (z = -4; z <= 4.001; z += 0.25) pts.push((376 + z * 4.4).toFixed(2) + "," + (yT + 9 - (z / (1 + Math.exp(-z))) * 5.6).toFixed(2));
    el(g, "path", { d: "M" + pts.join(" L"), fill: "none", stroke: C.verde, "stroke-width": 1.6, "stroke-linejoin": "round", "stroke-linecap": "round" });
    tx(g, 376, yT + 41, "SiLU", { size: 11.5, fill: C.cable, anchor: "middle" });
    wire(g, [[400, yT], [484, yT], [484, yC - 13]], F);
    wire(g, [[262, yB], [484, yB], [484, yC + 13]], F);
    bus(307, yB, "[T, 8192]");
    odot(g, 484, yC, 13, C.cable, SW, C.fondo);
    wire(g, [[497, yC], [580, yC]], F);
    bus(538, yC, "[T, 8192]");
    tx(g, 538, yC + 21, "*h*", { font: SERIF, size: 15, fill: C.cable, anchor: "middle" });
    ganancia(580, yC, 54, 28, "*W*_{2}", 15.5, 19);
    wire(g, [[634, yC], [704, yC]], L);
    bus(669, yC, "[T, 2048]");
    borne(708, yC);
    tx(g, 726, yC + 5.5, "*y*", { font: SERIF, size: 17, fill: C.cable, anchor: "middle" });

    // tira
    separador(g, 330, C.fondo, C.regla, C.gris);
    var cy = 402, cx, tit = { size: 11.5, fill: C.cable, anchor: "middle", weight: 600 };
    // suma residual: toma, rama f y unión +
    cx = CELDAS[0];
    tx(g, cx, 356, "Suma residual", tit);
    wire(g, [[cx - 42, cy], [cx - 42, cy - 24], [cx + 38, cy - 24], [cx + 38, cy - 11]], F);
    wire(g, [[cx - 66, cy], [cx - 18, cy]], F);
    toma(cx - 42, cy);
    caja(cx - 18, cy - 11, 28, 22);
    tx(g, cx - 4, cy + 4.3, "*f*", { font: SERIF, size: 13.5, fill: C.cable, anchor: "middle" });
    wire(g, [[cx + 10, cy], [cx + 27, cy]], F);
    oplus(g, cx + 38, cy, 11, C.cable, SW, C.fondo);
    wire(g, [[cx + 49, cy], [cx + 70, cy]], F);
    // RMSNorm: dividir por el RMS y después una ganancia g
    cx = CELDAS[1];
    tx(g, cx, 356, "RMSNorm", tit);
    wire(g, [[cx - 70, cy], [cx - 46, cy]], F);
    caja(cx - 46, cy - 12, 54, 24);
    tx(g, cx - 19, cy + 4, "÷ rms", { font: MONO, size: 11.5, fill: C.cable, anchor: "middle" });
    wire(g, [[cx + 8, cy], [cx + 26, cy]], F);
    ganancia(cx + 26, cy, 30, 16, "*g*", 13, 9.5);
    wire(g, [[cx + 56, cy], [cx + 74, cy]], F);
    // atención: un sistema con tres entradas
    cx = CELDAS[2];
    tx(g, cx, 356, "Atención", tit);
    caja(cx - 16, cy - 28, 60, 56);
    tx(g, cx + 14, cy + 4, "Attn", { size: 12, fill: C.cable, anchor: "middle" });
    [["*q*", -18], ["*k*", 0], ["*v*", 18]].forEach(function (q) {
      wire(g, [[cx - 46, cy + q[1]], [cx - 16, cy + q[1]]], F);
      tx(g, cx - 56, cy + q[1] + 4, q[0], { font: SERIF, size: 13, fill: C.cable, anchor: "middle" });
    });
    wire(g, [[cx + 44, cy], [cx + 70, cy]], F);
    // embedding: tabla de consulta (parámetro) direccionada por el id del token
    cx = CELDAS[3];
    tx(g, cx, 356, "Embedding", tit);
    tx(g, cx - 54, cy + 4.3, "*t*", { font: SERIF, size: 13.5, fill: C.cable, anchor: "middle" });
    wire(g, [[cx - 46, cy], [cx - 18, cy]], F);
    el(g, "rect", { x: cx - 18, y: cy - 20, width: 36, height: 40, rx: 2, fill: C.ambar, "fill-opacity": 0.1, stroke: "none" });
    el(g, "rect", { x: cx - 18, y: cy - 4, width: 36, height: 8, fill: C.ambar, "fill-opacity": 0.45 });
    el(g, "path", { d: [-12, -4, 4, 12].map(function (d) { return "M" + (cx - 18) + "," + (cy + d) + " H" + (cx + 18); }).join(" "), stroke: C.ambar, "stroke-width": 0.6, "stroke-opacity": 0.7 });
    el(g, "rect", { x: cx - 18, y: cy - 20, width: 36, height: 40, rx: 2, fill: "none", stroke: C.ambar, "stroke-width": SW });
    tx(g, cx + 30, cy - 12, "*E*", { font: SERIF, size: 13.5, fill: C.ambar, anchor: "middle" });
    wire(g, [[cx + 18, cy], [cx + 56, cy]], F);
  }

  /* ---------- registro ---------- */

  window.NOTACIONES.push({
    n: 1,
    id: "goodfellow",
    nombre: "Grafo de variables (Goodfellow)",
    convencion: "Deep Learning (Goodfellow, Bengio y Courville), sección 6.5: cada nodo es una variable y la operación se anota junto al nodo que produce.",
    enfatiza: "Qué depende de qué: es el grafo sobre el que se aplica la regla de la cadena en backprop.",
    render: renderGoodfellow
  });
  window.NOTACIONES.push({
    n: 2,
    id: "paper-tikz",
    nombre: "Figura de paper (TikZ)",
    convencion: "Figuras TikZ de papers de NeurIPS o ICML: trazo fino negro, matemática en serif y parámetros como cuadrados pequeños.",
    enfatiza: "El recorrido del tensor y dónde cambia de shape; se lee al lado de la ecuación del paper.",
    render: renderTikz
  });
  window.NOTACIONES.push({
    n: 3,
    id: "bloques-ecuacion",
    nombre: "Bloques con ecuación",
    convencion: "Diagramas de bloques de libro de texto, al estilo de d2l.ai, con la fórmula de la operación escrita dentro de cada bloque.",
    enfatiza: "Qué calcula exactamente cada pieza y qué shape entrega, sin ir a buscar la ecuación al texto.",
    render: renderBloques
  });
  window.NOTACIONES.push({
    n: 4,
    id: "flujo-senal",
    nombre: "Flujo de señal (DSP)",
    convencion: "Diagramas de bloques de procesamiento de señales y control: ganancias como triángulos, uniones circulares y puntos de toma.",
    enfatiza: "Por dónde se bifurca y se vuelve a juntar la señal: ramas paralelas, compuertas y saltos residuales.",
    render: renderDsp
  });
})();
