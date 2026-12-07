/* grafo.js — BPGrafo: dibuja cualquier grafo de cómputo (GAN, VQ-VAE, ResNet, JEPA, Transformer…) en un SVG.
 *
 *   BPGrafo.render(svg, spec, { notacion, tema, motor, escala, envolver, anchoMax, titulo, leyenda, … })
 *     → Promise<{ ancho, alto, nodos, aristas, grupos, uniones, puentes, motor, direccion, columnas, ms, avisos }>
 *   BPGrafo.validar(spec) · BPGrafo.mostrarFase(svg, fase, modo) · BPGrafo.definirNotacion(nombre, base, cambios)
 *
 * El formato del spec está en GRAFO.md. No depende de nada: si la página cargó ELK (window.ELK) lo usa para la
 * disposición; si no, usa la disposición propia de este archivo (capas + baricentro + ruteo ortogonal por canales).
 * La notación es un enchufe: BPGrafo.notaciones[nombre] = { transformar?, nodo(tipo), arista(estilo, A), grupo, etiqueta, leyenda, … }.
 */
(function (global) {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var BP = { version: "2.0.0", notaciones: {} };

  /* Alfabeto cerrado. El orden es el de la leyenda. */
  BP.TIPOS = ["entrada", "tensor", "salida", "constante", "param", "lineal", "conv", "embedding", "atencion", "norm", "modulo",
    "activacion", "pool", "elemento", "concat", "muestreo", "operacion", "perdida"];
  BP.ESTILOS = ["normal", "residual", "sin-gradiente", "retardo", "gradiente", "actualiza", "ema", "pesos-compartidos"];
  /* Tipos que se propusieron y se fundieron en otros (se aceptan con aviso). */
  var ALIAS_TIPO = { suma: "elemento", stopgrad: "operacion", cuantizar: "operacion", dato: "tensor", fc: "lineal", perdidas: "perdida", hiperparametro: "constante" };
  /* Tipos que pone el motor (no forman parte del alfabeto): «conector» une las columnas cuando el grafo se envuelve. */
  var TIPOS_INTERNOS = ["conector"];

  /* ============================================================ 1. utilidades */

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === "fill" || k === "stroke") e.style.setProperty(k, v);     // por estilo: así valen las variables CSS del tema
      else if (k === "text") e.textContent = v;
      else e.setAttribute(k, v);
    }
    if (parent) parent.appendChild(e);
    return e;
  }
  var V = function (n) { return n && n.charAt(0) !== "#" && n !== "none" ? "var(--bpg-" + n + ")" : n; };
  var R = function (n) { return Math.round(n * 100) / 100; };
  var ahora = function () { return (global.performance && performance.now) ? performance.now() : Date.now(); };
  function asegurar(m, k, f) { if (!m.has(k)) m.set(k, f()); return m.get(k); }

  /* ============================================================ 2. texto con _sub, ^sup y símbolos */

  var MACROS = { alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", zeta: "ζ", eta: "η", theta: "θ", kappa: "κ",
    lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", varphi: "ϕ", chi: "χ", psi: "ψ", omega: "ω",
    Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Sigma: "Σ", Phi: "Φ", Psi: "Ψ", Omega: "Ω", nabla: "∇", partial: "∂", times: "×",
    cdot: "·", odot: "⊙", oplus: "⊕", otimes: "⊗", to: "→", rightarrow: "→", leftarrow: "←", sim: "∼", approx: "≈", le: "≤", leq: "≤",
    ge: "≥", geq: "≥", neq: "≠", "in": "∈", sum: "Σ", prod: "Π", infty: "∞", ell: "ℓ", pm: "±", "|": "‖", circ: "∘", top: "⊤",
    dots: "…", ldots: "…", cdots: "⋯", prime: "′", log: "log", exp: "exp", max: "max", min: "min", argmin: "argmin",
    argmax: "argmax", sign: "sign", tanh: "tanh", E: "𝔼", quad: "  ", ",": " ", " ": " ", lVert: "‖", rVert: "‖", mid: "|", ne: "≠", forall: "∀" };
  var ACENTOS = { hat: "̂", bar: "̄", tilde: "̃", vec: "⃗", dot: "̇" };
  var CALIG = { A: "𝒜", B: "ℬ", C: "𝒞", D: "𝒟", E: "ℰ", F: "ℱ", G: "𝒢", H: "ℋ", I: "ℐ", J: "𝒥", K: "𝒦", L: "ℒ", M: "ℳ", N: "𝒩", O: "𝒪", P: "𝒫", Q: "𝒬",
    R: "ℛ", S: "𝒮", T: "𝒯", U: "𝒰", V: "𝒱", W: "𝒲", X: "𝒳", Y: "𝒴", Z: "𝒵" };
  var PIZARRA = { R: "ℝ", N: "ℕ", Z: "ℤ", E: "𝔼", C: "ℂ", Q: "ℚ", P: "ℙ", I: "𝕀" };
  /* Caracteres escapados (\_ \^ \{ \} \\): viajan como marcas privadas y vuelven a ser el carácter al final. */
  var ESC = { "_": "", "^": "", "{": "", "}": "", "\\": "" }, DES = {};
  Object.keys(ESC).forEach(function (k) { DES[ESC[k]] = k; });
  var RAYA0 = "", RAYA1 = "";

  /* s[i] es "{": devuelve [contenido, índice siguiente a la llave que cierra] o null si no cierra. */
  function grupoEn(s, i) {
    for (var d = 0, j = i; j < s.length; j++) {
      if (s[j] === "{") d++; else if (s[j] === "}") { d--; if (!d) return [s.slice(i + 1, j), j + 1]; }
    }
    return null;
  }
  /* "\theta" → "θ", "\hat{x}" → x con circunflejo, "\bar{θ}" → θ con raya, "\mathcal{L}" → "ℒ", "\frac{1}{M}" → "1/M",
     "\sqrt{x}" → √ con raya sobre x. Lo que no conoce queda tal cual (y `textoRaro` lo avisa). */
  function expandir(s) {
    var out = "", i = 0;
    var arg = function () {
      if (s[i] === "{") { var g = grupoEn(s, i); if (g) { i = g[1]; return expandir(g[0]); } }
      var mm = /^\\([A-Za-z]+)/.exec(s.slice(i));
      if (mm) { i += mm[0].length; return MACROS[mm[1]] !== undefined ? MACROS[mm[1]] : mm[0]; }
      if (i < s.length) { var ch = Array.from(s.slice(i))[0]; i += ch.length; return ch; }
      return "";
    };
    var par = function (x) { return /[\s+\-−±]/.test(x.trim()) ? "(" + x.trim() + ")" : x.trim(); };
    while (i < s.length) {
      if (s[i] !== "\\") { out += s[i]; i++; continue; }
      var m = /^\\([A-Za-z]+|[|, ])/.exec(s.slice(i));
      if (!m) { out += s[i]; i++; continue; }
      var k = m[1]; i += m[0].length;
      if (ACENTOS[k]) {
        var x = arg();
        if (k === "bar") out += RAYA0 + x + RAYA1;                         // se dibuja con una raya encima
        else { var cp = Array.from(x); out += cp.length ? (cp[0] + ACENTOS[k]).normalize("NFC") + cp.slice(1).join("") : ""; }
      } else if (k === "sqrt") out += "√" + RAYA0 + arg() + RAYA1;
      else if (k === "frac") { var a = arg(), b = arg(); out += par(a) + "/" + par(b); }
      else if (k === "mathcal" || k === "mathbb") { var tb = k === "mathcal" ? CALIG : PIZARRA; out += Array.from(arg()).map(function (c) { return tb[c] || c; }).join(""); }
      else if (/^(mathrm|text|mathbf|mathit|mathsf|operatorname|boldsymbol)$/.test(k)) out += arg();
      else if (k === "left" || k === "right") out += "";
      else out += MACROS[k] !== undefined ? MACROS[k] : "\\" + k;
    }
    return out;
  }
  /* Parte un texto en tramos: { t, pila: [-1 sub | 1 sup, …] (anidados), raya }. «raro» = quedó algo sin interpretar. */
  var RE_ATOMO = /^[\p{L}\p{N}\p{M}′]+/u, cacheTramos = new Map();
  function analizar(s) {
    s = String(s === null || s === undefined ? "" : s);
    var ya = cacheTramos.get(s);
    if (ya) return ya;
    var e = expandir(s.replace(/\\([_^{}\\])/g, function (_, c) { return ESC[c]; }));
    var out = [], raya = false;
    var emitir = function (t, pila) {
      t.split(/([])/).forEach(function (p) {
        if (p === RAYA0) raya = true; else if (p === RAYA1) raya = false; else if (p) out.push({ t: p, pila: pila, raya: raya });
      });
    };
    var rec = function (str, pila) {
      var i = 0, buf = "";
      while (i < str.length) {
        var c = str[i];
        if ((c === "_" || c === "^") && i + 1 < str.length && pila.length < 3) {
          var arg = null, j = 0;
          if (str[i + 1] === "{") { var g = grupoEn(str, i + 1); if (g) { arg = g[0]; j = g[1]; } }
          else {
            var m = RE_ATOMO.exec(str.slice(i + 1));
            if (m) { arg = m[0]; j = i + 1 + m[0].length; }
            else if (!/[\s_^{}]/.test(str[i + 1])) { arg = Array.from(str.slice(i + 1))[0]; j = i + 1 + arg.length; }    // un símbolo suelto: x^⊤, a^*
          }
          if (arg !== null) { if (buf) { emitir(buf, pila); buf = ""; } rec(arg, pila.concat([c === "_" ? -1 : 1])); i = j; continue; }
        }
        buf += c; i++;
      }
      if (buf) emitir(buf, pila);
    };
    rec(e, []);
    var raro = [];
    out.forEach(function (o) {
      var m = o.t.match(/\\[A-Za-z]*|[{}_^]/g); if (m) m.forEach(function (x) { if (raro.indexOf(x) < 0) raro.push(x); });
      o.t = o.t.replace(/[-]/g, function (c) { return DES[c]; });
    });
    var res = { tramos: out, raro: raro };
    if (cacheTramos.size > 4000) cacheTramos.clear();
    cacheTramos.set(s, res);
    return res;
  }
  function tramos(s) { return analizar(s).tramos; }
  function textoPlano(s) { return tramos(s).map(function (o) { return o.t; }).join(""); }
  /* Lo que quedó sin interpretar en un texto ("\foo", llaves sueltas, "_" o "^" sin argumento): [] si está todo bien.
     Para escribir esos caracteres tal cual: \_  \^  \{  \}  \\ */
  function textoRaro(s) { return Array.isArray(s) ? [].concat.apply([], s.map(textoRaro)) : analizar(s).raro; }

  var lienzo = null, cacheAncho = new Map();
  function anchoCrudo(str, px, peso, fam) {
    var k = px + "|" + peso + "|" + fam + "|" + str, w = cacheAncho.get(k);
    if (w !== undefined) return w;
    try {
      if (!lienzo) lienzo = document.createElement("canvas").getContext("2d");
      lienzo.font = (peso || 400) + " " + px + "px " + fam;
      w = lienzo.measureText(str).width;
    } catch (e) { w = 0; }
    if (!w && str) w = Array.from(str).length * px * 0.58;        // sin canvas: estimación prudente
    cacheAncho.set(k, w);
    return w;
  }
  var SS = 0.8, SS2 = 0.86, PISO_SS = 10;                         // tamaño relativo de sub y superíndices; el segundo nivel, un poco más chico
  /* Tamaño de letra de un tramo según cuántos niveles de sub/superíndice lleva encima (nunca menos de 10 px a escala 1). */
  function pxTramo(pila, px) { return !pila.length ? px : Math.max(px * SS * (pila.length > 1 ? SS2 : 1), Math.min(PISO_SS, px)); }
  function dyTramo(pila, px) {
    var d = 0;
    pila.forEach(function (m, k) { d += k === 0 ? (m < 0 ? px * 0.28 : -px * 0.36) : (m < 0 ? px * 0.16 : -px * 0.2); });
    return d;
  }
  function medirTexto(s, f) {
    var w = 0;
    tramos(s).forEach(function (o) { w += anchoCrudo(o.t, pxTramo(o.pila, f.px), f.peso, f.fam); });
    return Math.ceil(w * 1.02 + 0.5);                              // 2 % de margen: canvas y SVG difieren en décimas
  }
  /* Dibuja una línea de texto; (x, y) es el centro (ancla middle) o el borde (start/end); y es el centro vertical. */
  function ponerTexto(parent, s, x, y, f, ancla, color) {
    var t = el("text", { x: R(x), y: R(y + f.px * 0.35), "font-size": f.px, "font-weight": f.peso || 400, "font-family": f.fam,
      "text-anchor": ancla || "middle", fill: color, "font-style": f.cursiva ? "italic" : null, "letter-spacing": f.tracking || null }, parent);
    var sh = 0, an = analizar(s);
    if (an.raro.length) t.setAttribute("data-crudo", an.raro.join(" "));
    an.tramos.forEach(function (o) {
      var ts = el("tspan", { text: o.t }, t);
      var d = dyTramo(o.pila, f.px);
      if (d !== sh) { ts.setAttribute("dy", R(d - sh)); sh = d; }
      if (o.pila.length) ts.setAttribute("font-size", R(pxTramo(o.pila, f.px)));
      if (o.raya) ts.setAttribute("text-decoration", "overline");
    });
    return t;
  }
  /* Renglones de un texto: una lista son renglones; "\n" corta; si no, se parte por palabras a «max» caracteres.
     Una palabra más larga que «max» se corta (no deforma el nodo). */
  function partirLineas(s, max) {
    if (Array.isArray(s)) return s.map(String);
    s = String(s === null || s === undefined ? "" : s);
    if (s.indexOf("\n") >= 0) return s.split("\n");
    if (textoPlano(s).length <= max) return [s];
    var out = [], cur = "";
    s.split(" ").forEach(function (w) {
      while (!/[\\_^{]/.test(w) && Array.from(w).length > max) {                 // palabra sin espacios: se corta en trozos
        if (cur) { out.push(cur); cur = ""; }
        var cp = Array.from(w); out.push(cp.slice(0, max).join("")); w = cp.slice(max).join("");
      }
      if (cur && textoPlano(cur + " " + w).length > max) { out.push(cur); cur = w; } else cur = cur ? cur + " " + w : w;
    });
    if (cur) out.push(cur);
    return out;
  }
  /* Acorta un renglón que no entra en «ancho» px: deja el texto plano con «…» (el completo queda en el <title>). */
  function acortar(s, f, ancho) {
    if (medirTexto(s, f) <= ancho) return s;
    var cp = Array.from(textoPlano(s));
    while (cp.length > 1 && medirTexto(cp.join("").replace(/([_^{}\\])/g, "\\$1") + "…", f) > ancho) cp.pop();
    return cp.join("").replace(/([_^{}\\])/g, "\\$1") + "…";
  }
  /* ============================================================ 3. temas */

  var TEMAS = {
    claro: { fondo: "#FFFFFF", tinta: "#16161A", tinta2: "#3D3D45", tenue: "#5B5B66", gris: "#7E7E8A", linea: "#C4C4CD", suave: "#F2F2F5",
      suave2: "#E7E7EB", oscuro: "#5E5E5E", "sobre-oscuro": "#FFFFFF", azul: "#1F73B7", "azul-suave": "#DCEBF7", magenta: "#D11F7A",
      "magenta-suave": "#F8DDEA", grupo: "#F6F6F8", grupo2: "#EDEDF1", "grupo-borde": "#D2D2DA", repite: "#F7E9F0", "repite-borde": "#D9B0C4" },
    oscuro: { fondo: "#1A1A20", tinta: "#EDEDF2", tinta2: "#CFCFD8", tenue: "#A2A2AE", gris: "#8A8A96", linea: "#4C4C59", suave: "#2B2B34",
      suave2: "#34343F", oscuro: "#9A9AA6", "sobre-oscuro": "#111114", azul: "#7DB8EE", "azul-suave": "#1B3349", magenta: "#F06AAE",
      "magenta-suave": "#3A1729", grupo: "#202027", grupo2: "#25252D", "grupo-borde": "#3B3B47", repite: "#2C2029", "repite-borde": "#6E4C5E" }
  };
  BP.temas = TEMAS;

  /* ============================================================ 4. notación «tipada» */

  var SANS = '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif';
  var MONO = '"SF Mono", Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace';
  /* Toda la letra del dibujo sale de esta tabla (px a escala 1). */
  var FU = {
    label: { px: 16, peso: 400, fam: SANS }, sub: { px: 13.5, peso: 400, fam: SANS }, forma: { px: 13, peso: 400, fam: MONO },
    simbolo: { px: 17, peso: 400, fam: SANS }, pildora: { px: 13, peso: 400, fam: MONO }, rotulo: { px: 13.5, peso: 400, fam: SANS },
    nombre: { px: 13.5, peso: 400, fam: SANS, cursiva: true }, grupo: { px: 14, peso: 700, fam: SANS }, insignia: { px: 13.5, peso: 700, fam: SANS },
    marca: { px: 12.5, peso: 400, fam: SANS }, leyenda: { px: 13.5, peso: 400, fam: SANS }
  };
  var LH = { label: 20, sub: 17, forma: 17 };
  /* Alto de un renglón: crece un poco si lleva subíndices (bajan) o superíndices (suben), para que no toquen al vecino. */
  function altoRenglon(s, base) {
    var t = tramos(s), baja = t.some(function (o) { return o.pila.length && o.pila[0] < 0; }), sube = t.some(function (o) { return o.pila.length && o.pila[0] > 0; });
    return base + (baja ? 3 : 0) + (sube ? 3 : 0);
  }
  var ANCHO_TEXTO_MAX = 280;                                       // un renglón más ancho se acorta con «…»

  function rr(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    return "M" + R(x + r) + "," + R(y) + "h" + R(w - 2 * r) + "a" + r + "," + r + " 0 0 1 " + r + "," + r + "v" + R(h - 2 * r) +
      "a" + r + "," + r + " 0 0 1 " + (-r) + "," + r + "h" + R(-(w - 2 * r)) + "a" + r + "," + r + " 0 0 1 " + (-r) + "," + (-r) +
      "v" + R(-(h - 2 * r)) + "a" + r + "," + r + " 0 0 1 " + r + "," + (-r) + "z";
  }
  var poli = function (p) { return "M" + p.map(function (q) { return R(q[0]) + "," + R(q[1]); }).join("L") + "z"; };
  var linea = function (x1, y1, x2, y2) { return "M" + R(x1) + "," + R(y1) + "L" + R(x2) + "," + R(y2); };

  /* Siluetas: cada una devuelve { d: contorno, detras: [d…], encima: [d…], gruesa: [d…], ins: cuánto se mete el contorno en
     los costados, dx/dy: corrimiento del texto }. Sirven igual para el nodo y para la leyenda. o.dir = "BT" | "LR". */
  var SILUETAS = {
    ficha: function (x, y, w, h) { return { d: rr(x, y, w, h, 8), ins: 8 }; },
    /* entrada: ficha con la base gruesa del lado por donde arranca el flujo */
    fichaBase: function (x, y, w, h, o) {
      var r = Math.min(8, h / 2);
      return { d: rr(x, y, w, h, 8), ins: 8, gruesa: [o && o.dir === "LR" ? linea(x, y + r, x, y + h - r) : linea(x + r, y + h, x + w - r, y + h)] };
    },
    ficha2: function (x, y, w, h) { return { d: rr(x + 3, y + 3, w - 6, h - 6, 6), detras: [rr(x, y, w, h, 9)], ins: 9 }; },
    cilindro: function (x, y, w, h) {
      var ry = Math.min(5, h / 5), rx = w / 2;
      return { d: "M" + R(x) + "," + R(y + ry) + "a" + R(rx) + "," + ry + " 0 0 1 " + R(w) + ",0v" + R(h - 2 * ry) + "a" + R(rx) + "," + ry + " 0 0 1 " + R(-w) + ",0z",
        encima: ["M" + R(x) + "," + R(y + ry) + "a" + R(rx) + "," + ry + " 0 0 0 " + R(w) + ",0"], dy: ry / 2, ins: w * 0.22 };
    },
    rect: function (x, y, w, h, o) { return { d: rr(x, y, w, h, o && o.r || 3), ins: o && o.r || 3 }; },
    pila: function (x, y, w, h) {
      var k = Math.min(3, h / 6);
      return { d: rr(x, y + 2 * k, w - 2 * k, h - 2 * k, 3), detras: [rr(x + 2 * k, y, w - 2 * k, h - 2 * k, 3), rr(x + k, y + k, w - 2 * k, h - 2 * k, 3)], dx: -k, dy: k, ins: 3, base: [0, 2 * k, -2 * k, 0] };
    },
    tarjeta: function (x, y, w, h) { var c = Math.min(9, h / 3); return { d: poli([[x + c, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + c]]), ins: c }; },
    /* normalización: barra inclinada (romboide) */
    romboide: function (x, y, w, h, o) {
      var i = Math.min(8, h / 3, w / 6);
      return { d: o && o.dir === "LR" ? poli([[x, y + i], [x + w, y], [x + w, y + h - i], [x, y + h]]) : poli([[x + i, y], [x + w, y], [x + w - i, y + h], [x, y + h]]), ins: i };
    },
    proceso: function (x, y, w, h) {
      var k = Math.min(6, w / 6);
      return { d: rr(x, y, w, h, 3), encima: ["M" + R(x + k) + "," + R(y) + "v" + R(h), "M" + R(x + w - k) + "," + R(y) + "v" + R(h)], ins: k };
    },
    capsula: function (x, y, w, h) { return { d: rr(x, y, w, h, h / 2), ins: h / 2 }; },
    trapecio: function (x, y, w, h, o) {
      var i = Math.min(9, w / 5, h / 3);
      return { d: o && o.dir === "LR" ? poli([[x, y], [x + w, y + i], [x + w, y + h - i], [x, y + h]]) : poli([[x, y + h], [x + w, y + h], [x + w - i, y], [x + i, y]]), ins: i };
    },
    circulo: function (x, y, w, h) { var r = Math.min(w, h) / 2; return { d: rr(x + w / 2 - r, y + h / 2 - r, 2 * r, 2 * r, r), redonda: true }; },
    cuadro: function (x, y, w, h) { return { d: rr(x, y, w, h, 6), ins: 6 }; },
    chaflan: function (x, y, w, h) {
      var c = Math.min(7, h / 4);
      return { d: poli([[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]]), ins: c };
    },
    hexagono: function (x, y, w, h) { var i = Math.min(11, w / 4); return { d: poli([[x + i, y], [x + w - i, y], [x + w, y + h / 2], [x + w - i, y + h], [x + i, y + h], [x, y + h / 2]]), ins: i }; },
    /* constante: texto suelto, sin caja (queda un rectángulo invisible para el clic) */
    texto: function (x, y, w, h) { return { d: rr(x, y, w, h, 4), invisible: true, ins: 4 }; }
  };

  /* Glifos de 14 × 14 con el origen en (x, y). */
  function glifo(nombre, g, x, y, color, esc, n) {
    var k = esc || 1, G = el("g", { transform: "translate(" + R(x) + "," + R(y) + ")" + (k !== 1 ? " scale(" + k + ")" : "") }, g);
    var L = function (d, o) { return el("path", { d: d, fill: (o && o.fill) || "none", stroke: (o && o.sinTrazo) ? "none" : color, "stroke-width": (o && o.sw) || 1.3, "stroke-linecap": "round", "stroke-linejoin": "round" }, G); };
    var P = function (cx, cy, r) { return el("circle", { cx: cx, cy: cy, r: r, fill: color }, G); };
    switch (nombre) {
      case "punto": P(7, 7, 4); break;
      case "diana": el("circle", { cx: 7, cy: 7, r: 5.6, fill: "none", stroke: color, "stroke-width": 1.3 }, G); P(7, 7, 2.6); break;
      case "lineal": L("M2.5,3L11.5,3M2.5,3L11.5,11M2.5,11L11.5,3M2.5,11L11.5,11", { sw: 1 }); P(2.5, 3, 1.7); P(2.5, 11, 1.7); P(11.5, 3, 1.7); P(11.5, 11, 1.7); break;
      case "conv": L("M1.5,1.5h11v11h-11zM1.5,5.2h11M1.5,8.8h11M5.2,1.5v11M8.8,1.5v11", { sw: 1 }); el("rect", { x: 1.5, y: 1.5, width: 3.7, height: 3.7, fill: color }, G); break;
      case "tabla": L("M1.5,2h11v10h-11zM1.5,5.3h11M1.5,8.7h11M5,2v10", { sw: 1 }); el("rect", { x: 5, y: 5.3, width: 7.5, height: 3.4, fill: color }, G); break;
      case "abanico": L("M7,11.5L2.5,3M7,11.5L7,3M7,11.5L11.5,3", { sw: 1 }); P(7, 11.5, 1.8); P(2.5, 2.8, 1.6); P(7, 2.8, 1.6); P(11.5, 2.8, 1.6); break;
      case "campana": L("M1,12C5,12 4.6,2.5 7,2.5C9.4,2.5 9,12 13,12"); break;
      case "anidado": L("M1.5,1.5h11v11h-11z", { sw: 1.2 }); el("rect", { x: 4.6, y: 4.6, width: 4.8, height: 4.8, fill: color }, G); break;
      case "curva": {
        var t = n ? textoPlano(Array.isArray(n.label) ? n.label.join(" ") : n.label).toLowerCase() + " " + textoPlano(n.sub || "").toLowerCase() : "";
        if (/sign|step|escal|heavi|umbral/.test(t)) L("M1,11.5H7V2.5H13");
        else if (/sigm|tanh|softm|logist|σ/.test(t)) L("M1,12C7.5,12 6.5,2 13,2");
        else L("M1,11H6.2L13,2.5");
        break;
      }
      case "reducir": L("M1.5,1.5L5.2,5.2M12.5,1.5L8.8,5.2M1.5,12.5L5.2,8.8M12.5,12.5L8.8,8.8M5.2,2.6V5.2H2.6M8.8,2.6V5.2H11.4M5.2,11.4V8.8H2.6M8.8,11.4V8.8H11.4", { sw: 1.1 }); break;
      case "dado": L(rr(1.5, 1.5, 11, 11, 2.6), { sw: 1.2 }); P(4.6, 4.6, 1.15); P(7, 7, 1.15); P(9.4, 9.4, 1.15); break;
      case "minimizar": L("M7,1.5V9M3.8,6L7,9.2L10.2,6M2,12.5H12"); break;
      case "maximizar": L("M7,12.5V5M3.8,8L7,4.8L10.2,8M2,1.5H12"); break;
      case "minmax": L("M4.3,2.2V11.4M2,9.2L4.3,11.6L6.6,9.2M9.7,11.8V2.6M7.4,4.8L9.7,2.4L12,4.8"); break;
      case "candado": L("M4.1,6.2V4.4a2.9,2.9 0 0 1 5.8,0V6.2", { sw: 1.3 }); el("rect", { x: 2.4, y: 6.2, width: 9.2, height: 6.6, rx: 1.4, fill: color }, G); break;
      case "lupa": el("circle", { cx: 6, cy: 6, r: 3.6, fill: "none", stroke: color, "stroke-width": 1.6 }, G); L("M8.8,8.8L12,12", { sw: 1.9 }); break;
      case "mismos": L("M2.5,5H11.5M2.5,9H11.5", { sw: 1.5 }); break;
      case "barras": L("M5,2.5V11.5M9,2.5V11.5", { sw: 1.6 }); break;
      case "mas": L("M7,2.2V11.8M2.2,7H11.8", { sw: 1.6 }); break;
      case "por": L("M3.4,3.4L10.6,10.6M10.6,3.4L3.4,10.6", { sw: 1.6 }); break;
      case "menos": L("M2.4,7H11.6", { sw: 1.6 }); break;
      case "odot": P(7, 7, 2); break;
    }
    return G;
  }
  /* Símbolos de «elemento» que se dibujan como vector (quedan centrados y nítidos en cualquier fuente). */
  var SIMBOLO_ELEMENTO = { "+": ["mas", "suma"], "⊕": ["mas", "suma"], "×": ["por", "producto"], "*": ["por", "producto"], "⊗": ["por", "producto"],
    "⊙": ["odot", "producto"], "·": ["odot", "producto"], "−": ["menos", "resta"], "-": ["menos", "resta"] };
  var NOMBRE_ELEMENTO = { max: "máximo", min: "mínimo", mean: "promedio", avg: "promedio", "÷": "división", "/": "división" };

  /* Definición de cada tipo: silueta, glifo, colores (nombres de variables del tema) y medidas.
     Grosor del borde: 1.5 lo que aprende y los extremos del grafo; 1.25 lo que no aprende; 2 la pérdida; 1 el tensor (liviano). */
  var DEF = {
    entrada:    { nombre: "entrada", desc: "dato que entra al grafo", sil: "fichaBase", glifo: "punto", relleno: "suave", borde: "tinta", grosor: 1.5, padX: 12, padY: 6, minH: 31 },
    tensor:     { nombre: "tensor", desc: "dato o activación intermedia", sil: "ficha", relleno: "suave", borde: "gris", grosor: 1, padX: 11, padY: 6, minH: 31 },
    salida:     { nombre: "salida", desc: "resultado del grafo", sil: "ficha2", glifo: "diana", relleno: "suave", borde: "tinta", grosor: 1.5, padX: 14, padY: 9, minH: 37 },
    constante:  { nombre: "constante", desc: "hiperparámetro o valor fijo (no se aprende ni depende de los datos)", sil: "texto", relleno: "none", borde: "none", texto: "tinta2", grosor: 0, padX: 5, padY: 3, minH: 26 },
    param:      { nombre: "parámetros", desc: "pesos aprendidos que se muestran aparte (codebook, token de máscara, θ)", sil: "cilindro", relleno: "suave", borde: "tinta", grosor: 1.5, padX: 13, padY: 10, minH: 39, aprende: true },
    lineal:     { nombre: "lineal", desc: "capa lineal o densa", sil: "rect", glifo: "lineal", relleno: "fondo", borde: "tinta", grosor: 1.5, padX: 12, padY: 8, minH: 37, aprende: true },
    conv:       { nombre: "convolución", desc: "capa convolucional", sil: "pila", glifo: "conv", relleno: "fondo", borde: "tinta", grosor: 1.5, padX: 12, padY: 8, minH: 37, extraW: 6, extraH: 6, aprende: true },
    embedding:  { nombre: "embedding", desc: "tabla aprendida: de un índice a un vector", sil: "tarjeta", glifo: "tabla", relleno: "fondo", borde: "tinta", grosor: 1.5, padX: 13, padY: 8, minH: 37, aprende: true },
    atencion:   { nombre: "atención", desc: "operador de atención", sil: "rect", r: 10, glifo: "abanico", relleno: "oscuro", borde: "oscuro", texto: "sobre-oscuro", grosor: 1.5, padX: 14, padY: 9, minH: 39, aprende: true },
    norm:       { nombre: "normalización", desc: "capa de normalización", sil: "romboide", glifo: "campana", relleno: "suave2", borde: "tinta", grosor: 1.5, padX: 16, padY: 5, minH: 29, aprende: true },
    modulo:     { nombre: "módulo (subred)", desc: "subred opaca con su propio zoom", sil: "proceso", glifo: "anidado", relleno: "fondo", borde: "tinta", grosor: 1.5, padX: 19, padY: 9, minH: 39, aprende: true },
    activacion: { nombre: "activación", desc: "no linealidad sin parámetros", sil: "capsula", glifo: "curva", relleno: "fondo", borde: "tinta", grosor: 1.25, padX: 13, padY: 5, minH: 29 },
    pool:       { nombre: "pooling", desc: "reduce el tamaño (casi) sin parámetros", sil: "trapecio", glifo: "reducir", relleno: "fondo", borde: "tinta", grosor: 1.25, padX: 17, padY: 6, minH: 31 },
    elemento:   { nombre: "elemento a elemento", desc: "operación elemento a elemento sin parámetros", sil: "circulo", relleno: "fondo", borde: "tinta", grosor: 1.25, redondo: true },
    concat:     { nombre: "concatenar", desc: "une tensores a lo largo de un eje", sil: "cuadro", relleno: "fondo", borde: "tinta", grosor: 1.25, redondo: true, simbolo: "barras" },
    muestreo:   { nombre: "muestreo (azar)", desc: "fuente de azar: ruido, máscara o transformación que se sortea", sil: "capsula", glifo: "dado", relleno: "fondo", borde: "tinta", grosor: 1.25, guion: "4 3", padX: 13, padY: 6, minH: 31 },
    operacion:  { nombre: "operación", desc: "cualquier otra operación sin parámetros", sil: "chaflan", relleno: "fondo", borde: "tinta", grosor: 1.25, padX: 13, padY: 6, minH: 31 },
    perdida:    { nombre: "pérdida", desc: "término de la función objetivo", sil: "hexagono", glifo: "minimizar", relleno: "fondo", borde: "tinta", grosor: 2, padX: 18, padY: 8, minH: 39 },
    conector:   { nombre: "sigue en la otra columna", desc: "el grafo se cortó acá para que entre: sigue en el conector con la misma letra", sil: "circulo", relleno: "tinta", borde: "tinta", texto: "fondo", grosor: 1.25, redondo: true, interno: true }
  };
  var GLIFO_SENTIDO = { min: "minimizar", max: "maximizar", minmax: "minmax" };
  var acentoDe = function (x) { return x && x.nuevo ? (x.nuevo === "magenta" ? "magenta" : "azul") : null; };

  function coloresDe(def, n) {
    var ac = acentoDe(n);
    if (!ac || def.sil === "texto") return { relleno: def.relleno, borde: def.borde, texto: ac && def.sil === "texto" ? ac : def.texto || "tinta", tenue: def.texto || "tenue", acento: null };
    if (def.relleno === "oscuro" || def.relleno === "tinta") return { relleno: ac, borde: ac, texto: "sobre-oscuro", tenue: "sobre-oscuro", acento: ac };
    return { relleno: ac + "-suave", borde: ac, texto: "tinta", tenue: "tinta2", acento: ac };
  }
  /* Traza la silueta de un nodo. «n» trae lo que cambia el contorno: nuevo (borde grueso; magenta, además, una pestaña),
     descarta (borde de guiones), diferenciable: false (doble línea del lado de la entrada). */
  function trazarSilueta(g, def, x, y, w, h, col, ctx, fino, n) {
    var s = SILUETAS[def.sil](x, y, w, h, { r: def.r, dir: ctx.dir }), LR = ctx.dir === "LR";
    if (s.invisible) { el("path", { d: s.d, fill: "transparent", stroke: "none" }, g); return s; }
    var sw = fino ? Math.min(def.grosor, 1.25) : (col.acento ? Math.max(def.grosor, 2.25) : def.grosor), guion = n && n.descarta ? "6 3.5" : def.guion || null;
    var base = { fill: V(col.relleno), stroke: V(col.borde), "stroke-width": sw, "stroke-linejoin": "round" };
    (s.detras || []).forEach(function (d) { el("path", Object.assign({ d: d, "stroke-dasharray": guion }, base, def.sil === "ficha2" ? { fill: V("fondo") } : {}), g); });
    el("path", Object.assign({ d: s.d, "stroke-dasharray": guion }, base), g);
    (s.encima || []).forEach(function (d) { el("path", { d: d, fill: "none", stroke: V(col.borde), "stroke-width": Math.min(sw, 1.25) }, g); });
    (s.gruesa || []).forEach(function (d) { el("path", { d: d, fill: "none", stroke: V(col.borde), "stroke-width": fino ? 2.6 : 3.6, "stroke-linecap": "round" }, g); });
    if (n && n.diferenciable === false) {
      /* doble línea del lado por donde entran los datos: el gradiente no atraviesa esta operación */
      var b = s.base || [0, 0, 0, 0], bx = x + b[0], by = y + b[1], bw = w + b[2], bh = h - b[1] + b[3], q = fino ? 2.6 : 3.6, m = (s.ins || 3) + (s.redonda ? Math.min(w, h) * 0.2 : 1.5);
      el("path", { "class": "bpg-muro", d: LR ? linea(bx + q, by + m, bx + q, by + bh - m) : linea(bx + m, by + bh - q, bx + bw - m, by + bh - q), fill: "none", stroke: V(col.borde), "stroke-width": Math.min(sw, 1.5), "stroke-linecap": "round" }, g);
    }
    if (col.acento === "magenta" && !fino) pestana(g, s.redonda ? x + w * 0.5 - Math.min(w, h) * 0.5 * 0.707 : x + Math.max(12, (s.ins || 0) + 4), s.redonda ? y + h * 0.5 - Math.min(w, h) * 0.5 * 0.707 : y, V(col.borde), s.redonda);
    return s;
  }
  /* Pestaña: la segunda marca de «lo nuevo» (magenta), para que los dos acentos se distingan sin color. */
  function pestana(g, x, y, color, redonda) {
    if (redonda) el("circle", { "class": "bpg-pestana", cx: R(x), cy: R(y), r: 3.4, fill: color }, g);
    else el("path", { "class": "bpg-pestana", d: rr(x, y - 5, 13, 5.6, 1.6), fill: color }, g);
  }
  var tieneCandado = function (n) { return n && (n.entrena === false || n.entrena === "ema"); };

  /* Un tipo «de caja»: glifo a la izquierda y hasta tres renglones (label, sub, forma), más la etiqueta de eje y el candado. */
  function tipoCaja(tipo) {
    var def = DEF[tipo];
    return {
      tipo: tipo, nombre: def.nombre, desc: def.desc, contorno: { capsula: "capsula", hexagono: "hex", trapecio: "trap" }[def.sil] || "rect",
      medir: function (n, ctx) {
        var lineas = partirLineas(n.label, 26).map(function (s) { return acortar(s, FU.label, ANCHO_TEXTO_MAX); }), anchoL = 0;
        lineas.forEach(function (s) { anchoL = Math.max(anchoL, medirTexto(s, FU.label)); });
        /* forma y parámetros: en un renglón si entran; si no, se parten en « → » y en « · » */
        var forma = [n.forma, n.params].filter(Boolean).join(" · "), formas = forma ? [forma] : [], anchoF = 0;
        if (forma && medirTexto(forma, FU.forma) > ANCHO_TEXTO_MAX) {
          formas = [];
          [n.forma, n.params].filter(Boolean).forEach(function (p) {
            var trozos = String(p).split(" → "), cur = "";
            trozos.forEach(function (t, q) { var cand = cur ? cur + " → " + t : t; if (cur && medirTexto(cand, FU.forma) > ANCHO_TEXTO_MAX) { formas.push(cur + " →"); cur = t; } else cur = cand; });
            if (cur) formas.push(cur);
          });
        }
        formas = formas.map(function (s) { return acortar(s, FU.forma, ANCHO_TEXTO_MAX); });
        formas.forEach(function (s) { anchoF = Math.max(anchoF, medirTexto(s, FU.forma)); });
        var subs = (n.sub ? partirLineas(n.sub, 34) : []).map(function (s) { return acortar(s, FU.sub, ANCHO_TEXTO_MAX); }), anchoS = 0;
        subs.forEach(function (s) { anchoS = Math.max(anchoS, medirTexto(s, FU.sub)); });
        var eje = n.eje ? "eje: " + n.eje : "", anchoE = eje ? medirTexto(eje, FU.marca) + 12 : 0;
        var tw = Math.max(anchoL, anchoS, anchoF, anchoE);
        var multi = lineas.length + subs.length + formas.length > 1, hl = function (s, b) { return multi ? altoRenglon(s, b) : b; };
        var hL = lineas.map(function (s) { return hl(s, LH.label); }), hS = subs.map(function (s) { return hl(s, LH.sub); }), suma = function (a) { return a.reduce(function (p, q) { return p + q; }, 0); };
        var th = suma(hL) + suma(hS) + formas.length * LH.forma + (eje ? 21 : 0);
        var gw = this.glifoDe(n) ? 14 + 7 : 0, gw2 = (tieneCandado(n) ? 6 + 12 : 0) + (n.pesos ? 6 + medirTexto(n.pesos, FU.marca) + 26 : 0), muro = n.diferenciable === false ? 5 : 0, LR = ctx.dir === "LR";
        var w = Math.ceil((def.padX * 2 + gw + tw + gw2 + (def.extraW || 0) + (LR ? muro : 0)) / 4) * 4;
        var h = Math.max(def.minH + (def.extraH || 0), th + def.padY * 2 + (def.extraH || 0)) + (LR ? 0 : muro);
        return { w: def.sil === "texto" ? w : Math.max(w, h), h: h, lineas: lineas, subs: subs, formas: formas, eje: eje, anchoE: anchoE, tw: tw, th: th, gw: gw, gw2: gw2, muro: muro, pesos: !!n.pesos, hL: hL, hS: hS };
      },
      glifoDe: function (n) { return tipo === "perdida" ? GLIFO_SENTIDO[n && n.sentido] || def.glifo : def.glifo; },
      dibujar: function (g, n, c, ctx, m) {
        var col = coloresDe(def, n), s = trazarSilueta(g, def, c.x, c.y, c.w, c.h, col, ctx, false, n), LR = ctx.dir === "LR";
        var cx = c.x + c.w / 2 + (s.dx || 0) + (LR ? m.muro / 2 : 0), cy = c.y + c.h / 2 + (s.dy || 0) - (LR ? 0 : m.muro / 2), x0 = cx - (m.gw + m.tw + m.gw2) / 2;
        var tinta = V(col.texto === "tinta" ? (col.acento || "tinta") : col.texto), gl = this.glifoDe(n);
        if (gl) glifo(gl, g, x0, cy - 7, tinta, 1, n);
        var tx = x0 + m.gw + m.tw / 2, y = cy - m.th / 2;
        m.lineas.forEach(function (ln, q) { var hq = m.hL ? m.hL[q] : LH.label; ponerTexto(g, ln, tx, y + hq / 2, FU.label, "middle", V(col.texto)); y += hq; });
        m.subs.forEach(function (ln, q) { var hq = m.hS ? m.hS[q] : LH.sub; ponerTexto(g, ln, tx, y + hq / 2, FU.sub, "middle", V(col.tenue)); y += hq; });
        m.formas.forEach(function (ln) { ponerTexto(g, ln, tx, y + LH.forma / 2, FU.forma, "middle", V(col.tenue)); y += LH.forma; });
        if (m.eje) {
          el("rect", { "class": "bpg-eje", x: R(tx - m.anchoE / 2), y: R(y + 2.5), width: R(m.anchoE), height: 17, rx: 3, fill: "none", stroke: V(col.tenue === "sobre-oscuro" ? "sobre-oscuro" : "gris"), "stroke-width": 1 }, g);
          ponerTexto(g, m.eje, tx, y + 11, FU.marca, "middle", V(col.tenue));
        }
        var xd = x0 + m.gw + m.tw + 6;
        if (tieneCandado(n)) { glifo("candado", el("g", { "class": "bpg-candado" }, g), xd, cy - 7.5, V(col.texto === "tinta" ? "tinta2" : col.texto), 1, n); xd += 18; }
        if (n.pesos) marcaPesos(g, n.pesos, xd, cy);
      },
      /* contorno solo (sin texto): lo usan las copias apiladas */
      sombra: function (g, n, c, ctx) { var s = SILUETAS[def.sil](c.x, c.y, c.w, c.h, { r: def.r, dir: ctx.dir }); if (!s.invisible) el("path", { d: s.d, fill: V("fondo"), stroke: V("gris"), "stroke-width": 1, "stroke-linejoin": "round" }, g); },
      muestra: function (g, c, ctx, n) {
        var col = coloresDe(def, null), h = def.sil === "romboide" || def.sil === "capsula" ? c.h - 4 : c.h, gl = this.glifoDe(n);
        if (def.sil === "texto") { ponerTexto(g, "λ", c.x + c.w / 2, c.y + c.h / 2, FU.label, "middle", V(col.texto)); return; }
        trazarSilueta(g, def, c.x, c.y + (c.h - h) / 2, c.w, h, col, ctx, true, null);
        if (gl) glifo(gl, g, c.x + c.w / 2 - 5.6 + (def.sil === "pila" ? -1.5 : 0), c.y + c.h / 2 - 5.6 + (def.sil === "pila" ? 1.5 : def.sil === "cilindro" ? 1.5 : 0), V(col.texto), 0.8, n || null);
      }
    };
  }
  /* Un tipo «redondo»: operación sin parámetros; el label es el símbolo. Si el texto no entra en un círculo, es una cápsula. */
  function tipoRedondo(tipo) {
    var def = DEF[tipo];
    return {
      tipo: tipo, nombre: def.nombre, desc: def.desc, contorno: def.sil === "circulo" ? "circulo" : "rect", lateral: !def.interno,
      medir: function (n) {
        var t = textoPlano(n.label === undefined || n.label === null ? "" : n.label).trim();
        var vec = def.simbolo || (SIMBOLO_ELEMENTO[t] && SIMBOLO_ELEMENTO[t][0]);
        if (def.simbolo && t && t !== "‖" && t !== "||" && t.length > 2) vec = null;       // concat con texto propio
        var tw = vec ? 14 : medirTexto(n.label, FU.label), d = Math.max(30, tw + 14);
        if (!vec && tw > 44) return { w: Math.ceil((tw + 26) / 2) * 2, h: 32, vec: null, capsula: true, contorno: "capsula" };
        return { w: vec && !(def.simbolo && t.length > 2) ? 30 : (def.sil === "circulo" ? d : Math.max(30, tw + 16)), h: def.sil === "circulo" ? (vec ? 30 : d) : 30, vec: vec };
      },
      dibujar: function (g, n, c, ctx, m) {
        var col = coloresDe(def, n);
        trazarSilueta(g, m.capsula ? Object.assign({}, def, { sil: "capsula" }) : def, c.x, c.y, c.w, c.h, col, ctx, false, n);
        if (m.vec) glifo(m.vec, g, c.x + c.w / 2 - 7, c.y + c.h / 2 - 7, V(col.acento || "tinta"), 1, n);
        else ponerTexto(g, n.label, c.x + c.w / 2, c.y + c.h / 2, def.interno ? FU.insignia : FU.label, "middle", V(col.texto));
      },
      sombra: function (g, n, c, ctx, m) { var s = SILUETAS[m && m.capsula ? "capsula" : def.sil](c.x, c.y, c.w, c.h, { dir: ctx.dir }); el("path", { d: s.d, fill: V("fondo"), stroke: V("gris"), "stroke-width": 1 }, g); },
      /* muestra para la leyenda: «simbolo» es un glifo vectorial; «texto», un símbolo corto (max) que va dentro */
      muestra: function (g, c, ctx, n, simbolo, texto) {
        var col = coloresDe(def, null), d = c.h, vec = simbolo || def.simbolo;
        if (!vec && texto) {
          trazarSilueta(g, Object.assign({}, def, { sil: "capsula" }), c.x, c.y, c.w, c.h, col, ctx, true, null);
          ponerTexto(g, texto, c.x + c.w / 2, c.y + c.h / 2, FU.marca, "middle", V(col.texto));
          return;
        }
        trazarSilueta(g, def, c.x + c.w / 2 - d / 2, c.y, d, d, col, ctx, true, null);
        if (vec) glifo(vec, g, c.x + c.w / 2 - 5.6, c.y + c.h / 2 - 5.6, V(col.texto), 0.8, null);
        else if (def.interno) ponerTexto(g, "A", c.x + c.w / 2, c.y + c.h / 2, FU.marca, "middle", V(col.texto));
      }
    };
  }

  /* Estilos de arista. punta: "llena" | "hueca" | "abierta" | "doble" | null. sentido: "atras" (se escribe en el sentido en que
     viaja el gradiente y se ubica al revés) o "lazo" (no entra en las capas: ata dos piezas). */
  var ARISTAS = {
    normal:              { nombre: "datos", desc: "flujo de datos hacia adelante", color: "tinta", ancho: 1.5, punta: "llena", orden: 3 },
    residual:            { nombre: "residual (atajo)", desc: "conexión residual o atajo", color: "gris", ancho: 1.5, punta: "hueca", orden: 1 },
    "sin-gradiente":     { nombre: "sin gradiente", desc: "stop-gradient: el dato pasa, el gradiente no vuelve", color: "gris", ancho: 1.5, punta: "llena", marca: "barrera", orden: 2 },
    retardo:             { nombre: "retardo de un paso", desc: "el valor llega un paso de tiempo después (recurrencia)", color: "tinta", ancho: 1.5, punta: "llena", marca: "cuadro", orden: 3 },
    gradiente:           { nombre: "solo gradiente", desc: "camino por donde vuelve el gradiente (hacia atrás)", color: "tinta", ancho: 1.3, guion: "5 3.5", punta: "abierta", sentido: "atras", orden: 4 },
    actualiza:           { nombre: "actualiza parámetros", desc: "este objetivo entrena estos parámetros", color: "tinta", ancho: 1.3, guion: "10 3 1.5 3", punta: "doble", sentido: "atras", orden: 4 },
    ema:                 { nombre: "EMA de pesos", desc: "los pesos se copian por media móvil exponencial", color: "tinta", ancho: 1.8, guion: "0.1 4.6", redonda: true, punta: "llena", sentido: "lazo", orden: 5 },
    "pesos-compartidos": { nombre: "pesos compartidos", desc: "las dos piezas son la misma red", color: "tinta", ancho: 1.2, doble: true, punta: null, sentido: "lazo", orden: 5 }
  };
  var TEXTO_SENTIDO = { min: "minimiza", max: "maximiza" };

  var tipada = {
    nombre: "tipada",
    fuentes: FU,
    tipos: DEF,
    /* nodo(tipo) → { nombre, desc, medir(n, ctx) → {w, h, …}, dibujar(g, n, caja, ctx, medida), muestra(g, caja, ctx, n), sombra?, contorno, lateral? } */
    nodo: function (tipo) { return (DEF[tipo] || DEF.operacion).redondo ? tipoRedondo(DEF[tipo] ? tipo : "operacion") : tipoCaja(DEF[tipo] ? tipo : "operacion"); },
    /* arista(estilo, A) → { nombre, desc, color, ancho, guion, punta, marca, doble, sentido, dibujar? }. «A» es la arista
       (de, a, forma, formaLista, label, nuevo…): una notación puede calcular el ancho o el color arista por arista. */
    arista: function (estilo) { return ARISTAS[estilo] || ARISTAS.normal; },
    grupo: {
      margen: { izq: 14, der: 14, arriba: 34, abajo: 14 },
      medir: function (gr) {
        var tp = gr.pesos ? medirTexto(gr.pesos, FU.marca) + 26 : 0;
        return { tw: (gr.titulo ? medirTexto(gr.titulo, FU.grupo) : 0) + (tp ? tp + (gr.titulo ? 8 : 0) : 0), tp: tp, iw: gr.repite ? medirTexto(gr.repite, FU.insignia) + 16 : 0, banda: 34 };
      },
      sobre: function (g, gr, c, ctx, pos) {
        el("rect", { x: R(pos.tx - 3), y: R(pos.ty - 10), width: R(medirTexto(gr.titulo, FU.grupo) + 6), height: 20, rx: 4, fill: V(acentoDe(gr) ? "fondo" : gr.repite ? "repite" : (gr.prof % 2 ? "grupo2" : "grupo")) }, g);
        ponerTexto(g, gr.titulo, pos.tx, pos.ty, FU.grupo, "start", V("tinta2"));
      },
      dibujar: function (g, gr, c, ctx, pos) {
        var ac = acentoDe(gr);
        var fill = ac ? ac + "-suave" : gr.repite ? "repite" : (gr.prof % 2 ? "grupo2" : "grupo"), borde = ac || (gr.repite ? "repite-borde" : "grupo-borde");
        /* repetición en paralelo: el grupo es una baraja (copias detrás); en serie, solo la insignia «× N» */
        if (gr.paralelo) [10, 5].forEach(function (d) { el("rect", { "class": "bpg-copia", x: R(c.x + d), y: R(c.y - d), width: R(c.w), height: R(c.h), rx: 12, fill: V(fill), stroke: V(borde), "stroke-width": 1 }, g); });
        el("rect", { x: R(c.x), y: R(c.y), width: R(c.w), height: R(c.h), rx: 12, fill: V(fill), stroke: V(borde), "stroke-width": ac ? 2 : 1, "fill-opacity": ac && !gr.paralelo ? 0.55 : 1 }, g);
        if (ac === "magenta") pestana(g, c.x + 18, c.y, V(ac), false);
        var x = pos.tx;
        if (gr.titulo) { ponerTexto(g, gr.titulo, x, pos.ty, FU.grupo, "start", V("tinta2")); x += medirTexto(gr.titulo, FU.grupo) + 8; }
        if (gr.pesos && !pos.titulo) marcaPesos(g, gr.pesos, x, pos.ty);
        if (gr.repite) {
          el("rect", { x: R(pos.ix), y: R(pos.iy - 10.5), width: R(pos.iw), height: 21, rx: 10.5, fill: V(ac || "tinta") }, g);
          ponerTexto(g, gr.repite, pos.ix + pos.iw / 2, pos.iy, FU.insignia, "middle", V("fondo"));
        }
      }
    },
    /* Píldora sobre la arista: «nombre» de la variable (cursiva), «label» (texto libre) y «forma» del tensor (mono). */
    /* (grupo.sobre se llama solo si una arista cruza el título sin remedio: lo repite por encima, con un fondo.) */
    etiqueta: {
      medir: function (a) {
        var ps = [];
        if (a.sentido && TEXTO_SENTIDO[a.sentido] && a.estilo === "actualiza") ps.push({ t: (a.sentido === "max" ? "↑ " : "↓ ") + (a.label || TEXTO_SENTIDO[a.sentido]), f: FU.rotulo, c: "tinta" });
        else if (a.label) ps.push({ t: a.label, f: FU.rotulo, c: "tinta" });
        if (a.nombre) ps.unshift({ t: a.nombre, f: FU.nombre, c: "tinta" });
        if (a.forma) ps.push({ t: a.forma, f: FU.pildora, c: ps.length ? "tenue" : "tinta2" });
        var w = 0; ps.forEach(function (p, i) { p.w = medirTexto(p.t, p.f); w += p.w + (i ? 7 : 0); });
        return { w: Math.ceil(w + 16), h: 21, partes: ps, ancho: w };
      },
      dibujar: function (g, a, c, ctx, m) {
        var ac = acentoDe(a);
        el("rect", { x: R(c.x), y: R(c.y), width: R(c.w), height: R(c.h), rx: c.h / 2, fill: V("fondo"), stroke: V(ac || "linea"), "stroke-width": 1 }, g);
        var x = c.x + (c.w - m.ancho) / 2, cy = c.y + c.h / 2;
        m.partes.forEach(function (p) { ponerTexto(g, p.t, x, cy, p.f, "start", V(p.c === "tinta" && ac ? ac : p.c)); x += p.w + 7; });
      }
    },
    /* Trazo de una arista: polilínea ortogonal con las esquinas redondeadas. */
    camino: function (puntos, radio) { return camino(puntos, radio); },
    /* Punto donde una red se bifurca. */
    union: function (g, p, color) { return el("circle", { cx: R(p[0]), cy: R(p[1]), r: 2.9, fill: color }, g); },
    /* Anillo de foco (teclado) y de paso del mouse. */
    foco: function (g, c) {
      el("rect", { "class": "bpg-foco", x: R(c.x - 5), y: R(c.y - 5), width: R(c.w + 10), height: R(c.h + 10), rx: 9, fill: "none", stroke: V("fondo"), "stroke-width": 5 }, g);
      el("rect", { "class": "bpg-foco", x: R(c.x - 5), y: R(c.y - 5), width: R(c.w + 10), height: R(c.h + 10), rx: 9, fill: "none", stroke: V("tinta"), "stroke-width": 2.5 }, g);
    },
    /* Insignias sobre las esquinas del nodo: "zoom" (arriba a la derecha), "pesos" (abajo a la izquierda), "copias" (abajo a la
       derecha) y "desconocido" (tipo que no existe). Devuelve la caja que ocupa. */
    insignia: function (g, clase, n, c) {
      var ac = acentoDe(n);
      if (clase === "zoom") {
        var zx = c.x + c.w - 3, zy = c.y + 3;
        el("circle", { cx: R(zx), cy: R(zy), r: 9, fill: V("fondo"), stroke: V(ac || "azul"), "stroke-width": 1.5 }, g);
        glifo("lupa", g, zx - 6.4, zy - 6.4, V(ac || "azul"), 0.95, null);
      } else if (clase === "pesos") {
        marcaPesos(g, n.pesos, c.x - 6, c.y + c.h - 1);
      } else if (clase === "copias") {
        /* arriba a la derecha, sobre las copias que asoman (c es la caja del frente; las copias ocupan 8 px más arriba y a la derecha) */
        var t = "× " + n.copias, w = medirTexto(t, FU.marca) + 12, x = c.x + c.w + (n.cop || 0) - w, y = c.y - (n.cop || 0) + 9;
        el("rect", { x: R(x), y: R(y - 9), width: R(w), height: 18, rx: 9, fill: V(ac || "tinta") }, g);
        ponerTexto(g, t, x + w / 2, y, Object.assign({}, FU.marca, { peso: 700 }), "middle", V("fondo"));
      } else if (clase === "desconocido") {
        el("circle", { cx: R(c.x + 3), cy: R(c.y + 3), r: 8.5, fill: V("magenta"), stroke: V("fondo"), "stroke-width": 1.5 }, g);
        ponerTexto(g, "?", c.x + 3, c.y + 3, Object.assign({}, FU.marca, { peso: 700 }), "middle", V("fondo"));
      }
    },
    leyenda: { nuevo: "lo nuevo del paper", zoom: "tiene zoom", forma: "forma del tensor", repite: "se repite en serie", paralelo: "copias en paralelo",
      union: "el mismo tensor sigue por dos caminos", candado: "no se entrena por gradiente", muro: "no diferenciable",
      descarta: "se descarta al terminar de entrenar", pesos: "mismos pesos", eje: "eje sobre el que opera" }
  };
  /* Marca «mismos pesos»: píldora con el signo ≡ y la clave (θ). (x, y) = borde izquierdo y centro vertical. */
  function marcaPesos(g, clave, x, y) {
    var w = medirTexto(clave, FU.marca) + 26;
    el("rect", { "class": "bpg-pesos", x: R(x), y: R(y - 9), width: R(w), height: 18, rx: 9, fill: V("fondo"), stroke: V("tinta2"), "stroke-width": 1.1 }, g);
    glifo("mismos", g, x + 4, y - 7, V("tinta2"), 1, null);
    ponerTexto(g, clave, x + 20, y, FU.marca, "start", V("tinta2"));
    return w;
  }
  BP.notaciones.tipada = tipada;

  /* Crea una notación nueva a partir de otra: BPGrafo.definirNotacion("mia", "tipada", { nodo, arista, grupo, etiqueta, leyenda,
     transformar, camino, union, foco, insignia, espaciado }). Lo que no se pisa se hereda. */
  BP.definirNotacion = function (nombre, base, cambios) {
    var b = typeof base === "string" ? BP.notaciones[base] : base || tipada, n = Object.assign({}, b, cambios || {}, { nombre: nombre });
    ["grupo", "etiqueta", "leyenda", "espaciado"].forEach(function (k) { if (cambios && cambios[k]) n[k] = Object.assign({}, b[k], cambios[k]); });
    if (cambios && cambios.nodo) n.nodo = function (t) { return cambios.nodo(t) || b.nodo(t); };
    if (cambios && cambios.arista) n.arista = function (e, A) { return Object.assign({}, b.arista(e, A), cambios.arista(e, A) || {}); };
    BP.notaciones[nombre] = n;
    return n;
  };
  /* ============================================================ 5. del spec al modelo */

  var ESTILOS_DATO = { normal: 1, residual: 1, "sin-gradiente": 1, retardo: 1 };
  var listaFases = function (spec) { return (spec.fases || []).map(function (f) { return typeof f === "string" ? { id: f, titulo: f } : { id: f.id, titulo: f.titulo || f.id }; }); };
  var textosDe = function (x, campos) { return campos.map(function (k) { return x[k]; }).filter(function (v) { return v !== undefined && v !== null && typeof v !== "object" || Array.isArray(v); }); };

  /* Revisa un spec sin dibujarlo: { errores (no se puede dibujar tal cual), avisos (se dibuja, pero hay algo raro) }. */
  BP.validar = function (spec) {
    var err = [], av = [];
    if (!spec || typeof spec !== "object") return { errores: ["el spec no es un objeto"], avisos: [] };
    if (!Array.isArray(spec.nodos) || !spec.nodos.length) err.push("«nodos» falta o está vacío");
    var ids = new Map(), gids = new Set();
    (spec.grupos || []).forEach(function (g) { if (!g.id) err.push("grupo sin id"); else if (gids.has(g.id)) err.push("grupo repetido: " + g.id); gids.add(g.id); });
    (spec.grupos || []).forEach(function (g) {
      if (g.padre && !gids.has(g.padre)) err.push("grupo " + g.id + ": padre desconocido «" + g.padre + "»");
      if (g.repite && typeof g.repite === "object" && g.repite.modo && g.repite.modo !== "serie" && g.repite.modo !== "paralelo") av.push("grupo " + g.id + ": repite.modo «" + g.repite.modo + "» desconocido (serie o paralelo)");
    });
    (spec.nodos || []).forEach(function (n) {
      if (!n.id) { err.push("nodo sin id"); return; }
      if (ids.has(n.id)) err.push("nodo repetido: " + n.id); ids.set(n.id, n);
      if (BP.TIPOS.indexOf(n.tipo) < 0 && TIPOS_INTERNOS.indexOf(n.tipo) < 0) av.push("nodo " + n.id + ": tipo «" + n.tipo + "»" + (ALIAS_TIPO[n.tipo] ? " se dibuja como «" + ALIAS_TIPO[n.tipo] + "»" : " desconocido, se dibuja como «operacion» con un «?»"));
      if (n.grupo && !gids.has(n.grupo)) err.push("nodo " + n.id + ": grupo desconocido «" + n.grupo + "»");
      if (n.entrena !== undefined && n.entrena !== true && n.entrena !== false && n.entrena !== "ema") av.push("nodo " + n.id + ": entrena «" + n.entrena + "» desconocido (false o \"ema\")");
      if (n.sentido && !GLIFO_SENTIDO[n.sentido]) av.push("nodo " + n.id + ": sentido «" + n.sentido + "» desconocido (min, max o minmax)");
    });
    var entra = new Map(), sale = new Map(), suma = function (m, k) { m.set(k, (m.get(k) || 0) + 1); };
    (spec.aristas || []).forEach(function (a, i) {
      var lazo = a.estilo === "ema" || a.estilo === "pesos-compartidos", vale = function (id) { return ids.has(id) || (lazo && gids.has(id)); };
      if (!vale(a.de) || !vale(a.a)) err.push("arista " + i + " (" + a.de + " → " + a.a + "): extremo desconocido" + (!lazo && (gids.has(a.de) || gids.has(a.a)) ? " (solo «ema» y «pesos-compartidos» pueden unir grupos)" : ""));
      if (a.estilo && BP.ESTILOS.indexOf(a.estilo) < 0) av.push("arista " + i + ": estilo «" + a.estilo + "» desconocido, se dibuja «normal»");
      if (lazo && a.de === a.a) av.push("arista " + i + ": un lazo «" + a.estilo + "» de una pieza consigo misma no se dibuja");
      if (!a.estilo || ESTILOS_DATO[a.estilo]) { suma(sale, a.de); suma(entra, a.a); }
      if (a.estilo === "actualiza" && ids.has(a.de) && ids.get(a.de).tipo !== "perdida") av.push("arista " + i + ": «actualiza» sale de un objetivo (tipo perdida), no de «" + a.de + "»");
      if (a.estilo === "ema" && ids.has(a.a) && ids.get(a.a).entrena === true) av.push("arista " + i + ": el destino de un lazo EMA (" + a.a + ") no se entrena por gradiente; quitale «entrena: true»");
      if (a.sentido && a.sentido !== "min" && a.sentido !== "max") av.push("arista " + i + ": sentido «" + a.sentido + "» desconocido (min o max)");
    });
    ids.forEach(function (n, id) {
      if (n.tipo === "entrada" && entra.get(id)) av.push("nodo " + id + ": una «entrada» no recibe datos; si es un valor intermedio, es «tensor»");
      if (n.tipo === "salida" && sale.get(id)) av.push("nodo " + id + ": una «salida» no tiene consumidores; si el grafo sigue, es «tensor»");
      if (n.tipo === "muestreo" && entra.get(id)) av.push("nodo " + id + ": «muestreo» es una fuente de azar y no recibe datos; la operación que usa ese azar es «operacion»");
      if (n.tipo === "constante" && entra.get(id)) av.push("nodo " + id + ": una «constante» no recibe datos");
    });
    var fs = new Map(listaFases(spec).map(function (f, i) { return [f.id, i]; }));
    [].concat(spec.nodos || [], spec.aristas || [], spec.grupos || []).forEach(function (x) {
      if (!fs.size) return;
      if (x.fase && !fs.has(x.fase)) av.push("fase desconocida «" + x.fase + "»");
      if (x.hasta && !fs.has(x.hasta)) av.push("fase desconocida en «hasta»: «" + x.hasta + "»");
      if (x.fase && x.hasta && fs.has(x.fase) && fs.has(x.hasta) && fs.get(x.hasta) < fs.get(x.fase)) av.push((x.id || x.de + " → " + x.a) + ": «hasta» (" + x.hasta + ") es anterior a «fase» (" + x.fase + ")");
    });
    (spec.alinear || []).forEach(function (fila, i) { (Array.isArray(fila) ? fila : []).forEach(function (id) { if (!ids.has(id) && !gids.has(id)) av.push("alinear " + i + ": «" + id + "» no existe"); }); });
    /* texto que quedó sin interpretar */
    var raro = function (quien, x, campos) { textosDe(x, campos).forEach(function (t) { var r = textoRaro(t); if (r.length) av.push(quien + ": en «" + (Array.isArray(t) ? t.join(" ") : t) + "» quedó sin interpretar " + r.map(function (c) { return "«" + c + "»"; }).join(", ") + " (para escribirlo tal cual: \\" + r[0].charAt(0) + ")"); }); };
    (spec.nodos || []).forEach(function (n) { raro("nodo " + n.id, n, ["label", "sub", "forma", "params", "pesos", "copias"]); });
    (spec.aristas || []).forEach(function (a, i) { raro("arista " + i, a, ["label", "nombre", "forma"]); });
    (spec.grupos || []).forEach(function (g) { raro("grupo " + g.id, g, ["titulo", "pesos"]); });
    return { errores: err, avisos: av };
  };

  function construirModelo(spec, nota, avisos, dir) {
    var M = { dir: dir || (spec.direccion === "izquierda-derecha" ? "LR" : "BT"), nodos: [], porId: new Map(), grupos: [], grupoPorId: new Map(), aristas: [], spec: spec };
    M.fases = listaFases(spec);
    var nFase = new Map(M.fases.map(function (f, i) { return [f.id, i]; }));
    var ctx = { dir: M.dir, notacion: nota, medirTexto: medirTexto, fuentes: nota.fuentes || FU };
    M.ctx = ctx;
    var formaTxt = function (f) { return Array.isArray(f) ? f.join(" × ") : (f || ""); };

    (spec.grupos || []).forEach(function (g) {
      if (!g.id || M.grupoPorId.has(g.id)) return;
      var rep = g.repite, n = rep && typeof rep === "object" ? rep.n : rep, txt = n === undefined || n === null || n === "" ? "" : String(n);
      if (txt && !/[×x*]/.test(txt.charAt(0))) txt = "× " + txt;
      var G = { id: g.id, titulo: g.titulo || "", repite: txt, paralelo: !!(rep && typeof rep === "object" && rep.modo === "paralelo"), padre: g.padre || null, fase: g.fase || null, hasta: g.hasta || null,
        nuevo: g.nuevo || null, pesos: g.pesos ? String(g.pesos) : "", nota: g.nota || "", spec: g, hijos: [], nodos: [] };
      M.grupos.push(G); M.grupoPorId.set(G.id, G);
    });
    M.grupos.forEach(function (G) {                                        // padre válido y sin ciclos
      if (G.padre && !M.grupoPorId.has(G.padre)) G.padre = null;
      var v = new Set([G.id]), p = G.padre;
      while (p) { if (v.has(p)) { avisos.push("grupo " + G.id + ": ciclo de padres, se cuelga de la raíz"); G.padre = null; break; } v.add(p); p = M.grupoPorId.get(p).padre; }
    });
    M.grupos.forEach(function (G) { if (G.padre) M.grupoPorId.get(G.padre).hijos.push(G); });
    M.grupos.forEach(function (G) { var d = 0, p = G.padre; while (p) { d++; p = M.grupoPorId.get(p).padre; } G.prof = d; G.med = nota.grupo.medir(G, ctx); });

    (spec.nodos || []).forEach(function (n, i) {
      if (!n.id || M.porId.has(n.id)) return;
      var conocido = BP.TIPOS.indexOf(n.tipo) >= 0 || TIPOS_INTERNOS.indexOf(n.tipo) >= 0, tipo = conocido ? n.tipo : (ALIAS_TIPO[n.tipo] || "operacion");
      var N = { id: n.id, tipo: tipo, label: n.label !== undefined ? n.label : (n.tipo === "suma" ? "+" : n.id), sub: n.sub || "", forma: formaTxt(n.forma), formaLista: Array.isArray(n.forma) ? n.forma : null,
        params: n.params || "", nota: n.nota || "", grupo: n.grupo && M.grupoPorId.has(n.grupo) ? n.grupo : null, fase: n.fase || null, hasta: n.hasta || null, nuevo: n.nuevo || null, zoom: n.zoom || null,
        diferenciable: n.diferenciable === false ? false : undefined, entrena: n.entrena === false || n.entrena === "ema" ? n.entrena : undefined, descarta: !!n.descarta, pesos: n.pesos ? String(n.pesos) : "",
        copias: n.copias !== undefined && n.copias !== null && n.copias !== "" ? String(n.copias) : "", eje: n.eje ? String(n.eje) : "", sentido: n.sentido || "", desconocido: !conocido && !ALIAS_TIPO[n.tipo], spec: n, i: i };
      if (n.tipo === "stopgrad") avisos.push("nodo " + n.id + ": «stopgrad» no es un nodo; marcá la arista con estilo «sin-gradiente»");
      N.def = nota.nodo(tipo); N.med = N.def.medir(N, ctx); N.w = N.med.w; N.h = N.med.h;
      if (N.copias) { N.cop = 8; N.w += N.cop; N.h += N.cop; }               // las copias asoman detrás, arriba a la derecha
      if (N.pesos && !N.med.pesos) avisos.push("nodo " + n.id + ": la notación no dibuja «pesos» en este tipo; usá un lazo «pesos-compartidos»");
      if (N.med.capsula) avisos.push("nodo " + n.id + ": el texto no entra en un círculo y se dibujó como cápsula; para una operación con nombre usá «operacion»");
      M.nodos.push(N); M.porId.set(N.id, N);
      if (N.grupo) M.grupoPorId.get(N.grupo).nodos.push(N);
    });
    /* Un grupo sin nada adentro no se dibuja. */
    var vivo = function (G) { return G.nodos.length || G.hijos.some(vivo); };
    M.grupos = M.grupos.filter(function (G) { if (vivo(G)) return true; avisos.push("grupo " + G.id + " vacío: no se dibuja"); M.grupoPorId.delete(G.id); return false; });
    M.grupos.forEach(function (G) { G.hijos = G.hijos.filter(vivo); });

    /* Extremo de una arista: un nodo, o (solo para lazos) un grupo. */
    M.ext = function (id, esGrupo) { return esGrupo ? M.grupoPorId.get(id) : M.porId.get(id); };
    M.rotulo = function (id, esGrupo) { var x = M.ext(id, esGrupo); return x ? textoPlano(esGrupo ? x.titulo || x.id : (Array.isArray(x.label) ? x.label.join(" ") : x.label)) : id; };
    var nuevaArista = function (a, i) {
      var estilo = BP.ESTILOS.indexOf(a.estilo) >= 0 ? a.estilo : "normal";
      var A = { k: M.aristas.length, i: i, de: a.de, a: a.a, estilo: estilo, label: a.label || "", nombre: a.nombre || "", forma: formaTxt(a.forma), formaLista: Array.isArray(a.forma) ? a.forma : null,
        nota: a.nota || "", fase: a.fase || null, hasta: a.hasta || null, nuevo: a.nuevo || null, sentido: a.sentido === "min" || a.sentido === "max" ? a.sentido : "", spec: a };
      A.def = nota.arista(estilo, A);
      A.lazo = A.def.sentido === "lazo";
      A.gDe = !M.porId.has(a.de); A.gA = !M.porId.has(a.a);
      if ((A.gDe || A.gA) && !A.lazo) return null;
      if ((A.gDe && !M.grupoPorId.has(a.de)) || (A.gA && !M.grupoPorId.has(a.a))) return null;
      if (a.de === a.a && (A.lazo || A.gDe)) return null;
      if (a.de === a.a) A.retro = true;                                   // lazo sobre el mismo nodo: se dibuja rodeándolo
      A.med = (A.label || A.forma || A.nombre || (estilo === "actualiza" && A.sentido)) ? nota.etiqueta.medir(A, ctx) : null;
      M.aristas.push(A);
      return A;
    };
    (spec.aristas || []).forEach(nuevaArista);

    /* «pesos»: las piezas con la misma clave son la misma red. Llevan la misma marca y, si quedan vecinas, una línea doble. */
    var porClave = new Map();
    M.nodos.forEach(function (N) { if (N.pesos) asegurar(porClave, N.pesos, function () { return []; }).push({ id: N.id, g: false }); });
    M.grupos.forEach(function (G) { if (G.pesos) asegurar(porClave, G.pesos, function () { return []; }).push({ id: G.id, g: true }); });
    M.conPesos = new Set();
    porClave.forEach(function (ms, clave) {
      if (ms.length < 2) { avisos.push("pesos «" + clave + "»: solo una pieza lleva esa clave"); }
      ms.forEach(function (m) { M.conPesos.add((m.g ? "g:" : "n:") + m.id); });
      for (var q = 0; q + 1 < ms.length; q++) {
        var a = ms[q], b = ms[q + 1];
        /* si ya hay una arista entre las dos (otro lazo, o el dato que pasa de una a la otra, como en una RNN desenrollada),
           alcanza con la marca ≡: una línea doble pegada a otra se leería como tres */
        if (M.aristas.some(function (A) { return (A.de === a.id && A.a === b.id) || (A.de === b.id && A.a === a.id); })) continue;
        var A = { k: M.aristas.length, i: -1, de: a.id, a: b.id, estilo: "pesos-compartidos", label: "", nombre: "", forma: "", formaLista: null, nota: "Las dos piezas comparten los pesos " + textoPlano(clave) + ".", fase: null, hasta: null, nuevo: null, sentido: "", spec: {}, auto: true, lazo: true, gDe: a.g, gA: b.g, med: null };
        A.def = nota.arista("pesos-compartidos", A);
        M.aristas.push(A);
      }
    });

    /* «alinear»: filas de piezas que quedan a la misma altura (una RNN desenrollada, dos ramas parejas). */
    M.filas = (spec.alinear || []).map(function (fila) {
      return (Array.isArray(fila) ? fila : []).map(function (id) { return M.porId.has(id) ? { id: id, g: false } : M.grupoPorId.has(id) ? { id: id, g: true } : null; }).filter(Boolean);
    }).filter(function (f) { return f.length > 1; });

    /* Fases: nodo → la suya, la de su grupo o la primera; arista → la más tardía de sus extremos; grupo → la más temprana de lo
       que contiene. «hasta» (última fase en que se ve): el propio, o el del grupo; una arista, el más temprano de sus extremos. */
    var f0 = M.fases.length ? M.fases[0].id : "todo";
    var deGrupo = function (id, campo) { while (id) { var G = M.grupoPorId.get(id); if (G[campo]) return G[campo]; id = G.padre; } return null; };
    var idx = function (f) { return nFase.has(f) ? nFase.get(f) : 0; }, idxH = function (f) { return f && nFase.has(f) ? nFase.get(f) : Infinity; };
    M.nodos.forEach(function (N) {
      N.fase = (N.fase && (nFase.has(N.fase) || !M.fases.length)) ? N.fase : (deGrupo(N.grupo, "fase") || f0);
      N.hastaN = idxH(N.hasta || deGrupo(N.grupo, "hasta"));
    });
    var faseMin = function (G) { var fs = G.nodos.map(function (n) { return n.fase; }).concat(G.hijos.map(faseMin)); return fs.sort(function (x, y) { return idx(x) - idx(y); })[0] || f0; };
    M.grupos.forEach(function (G) { if (!G.fase) G.fase = faseMin(G); G.hastaN = idxH(G.hasta); });
    M.aristas.forEach(function (A) {
      var u = M.ext(A.de, A.gDe), v = M.ext(A.a, A.gA);
      if (!A.fase || (M.fases.length && !nFase.has(A.fase))) A.fase = idx(u.fase) >= idx(v.fase) ? u.fase : v.fase;
      A.hastaN = Math.min(idxH(A.hasta), u.hastaN, v.hastaN);
    });
    M.idxFase = idx;
    return M;
  }

  /* Aristas «de disposición»: todas hacia adelante. Las de gradiente se invierten; no entran los lazos (EMA, pesos compartidos),
     las aristas entre dos piezas de una misma fila de «alinear» ni las de realimentación (cierran un ciclo): esas se trazan al final. */
  function aristasDeDisposicion(M, avisos) {
    var cadenaG = function (g) { var c = []; while (g) { c.unshift(g); g = M.grupoPorId.get(g).padre; } c.unshift(""); return c; };
    M.nodos.forEach(function (N) { N.cadena = cadenaG(N.grupo); });
    M.grupos.forEach(function (G) { G.cadena = cadenaG(G.id); });
    var filaDe = new Map();
    M.filas.forEach(function (f, q) { f.forEach(function (m) { if (!m.g) filaDe.set(m.id, q); }); });
    var L = [];
    M.aristas.forEach(function (A) {
      if (A.lazo || A.retro) return;
      var inv = A.def.sentido === "atras";
      if (!inv && filaDe.has(A.de) && filaDe.get(A.de) === filaDe.get(A.a)) { A.enFila = true; return; }
      L.push({ k: A.k, u: inv ? A.a : A.de, v: inv ? A.de : A.a, inv: inv, propia: inv, atras: inv, etq: A.med ? { w: A.med.w, h: A.med.h } : null, A: A });
    });
    /* Quitar ciclos de arriba hacia abajo: en cada contenedor, sobre el grafo cociente de sus hijos directos. */
    L.forEach(function (E) {
      var cu = M.porId.get(E.u).cadena, cv = M.porId.get(E.v).cadena, d = 0;
      while (d + 1 < cu.length && d + 1 < cv.length && cu[d + 1] === cv[d + 1]) d++;
      E.lca = cu[d]; E.prof = d;
    });
    var hijoDe = function (K, prof, id) { var c = M.porId.get(id).cadena; return c.length > prof + 1 ? "g:" + c[prof + 1] : "n:" + id; };
    var porLca = new Map();
    L.forEach(function (E) { asegurar(porLca, E.lca, function () { return []; }).push(E); });
    porLca.forEach(function (es, K) {
      var ady = new Map(), grado = new Map();
      es.forEach(function (E) { E.hu = hijoDe(K, E.prof, E.u); E.hv = hijoDe(K, E.prof, E.v); asegurar(ady, E.hu, function () { return []; }).push(E); asegurar(ady, E.hv, function () { return []; }); grado.set(E.hv, (grado.get(E.hv) || 0) + 1); });
      /* una arista «retardo» que cierra un ciclo es la realimentación (no otra del mismo ciclo) */
      var alcanza = function (a, b, sin) { var st = [a], v = new Set(); while (st.length) { var q = st.pop(); if (q === b) return true; if (v.has(q)) continue; v.add(q); ady.get(q).forEach(function (E) { if (E !== sin && !E.rev) st.push(E.hv); }); } return false; };
      es.forEach(function (E) { if (E.A.estilo === "retardo" && E.hu !== E.hv && alcanza(E.hv, E.hu, E)) E.rev = true; });
      var est = new Map();
      var dfs = function (x) {
        est.set(x, 1);
        ady.get(x).forEach(function (E) {
          if (E.rev || E.hu === E.hv) return;
          var y = E.hv;
          if (est.get(y) === 1) { E.rev = true; } else if (!est.get(y)) dfs(y);
        });
        est.set(x, 2);
      };
      ady.forEach(function (_, x) { if (!est.get(x) && !grado.get(x)) dfs(x); });        // primero desde las fuentes
      ady.forEach(function (_, x) { if (!est.get(x)) dfs(x); });
      es.forEach(function (E) {
        if (!E.rev) return;
        if (E.atras) { var t = E.u; E.u = E.v; E.v = t; E.inv = !E.inv; E.propia = true; }       // una arista de gradiente escrita al revés
        else {
          E.A.retro = true;
          if (E.A.estilo !== "retardo" && avisos) avisos.push("arista " + E.A.de + " → " + E.A.a + ": cierra un ciclo y se dibuja como realimentación (rodea por fuera); si es una recurrencia, usá el estilo «retardo»");
        }
      });
    });
    L = L.filter(function (E) { return !E.A.retro; });
    L.forEach(function (E) { E.red = E.propia ? "d:" + E.k : "n:" + E.u; });
    M.lazos = M.aristas.filter(function (A) { return A.lazo || A.enFila; });      // se trazan al final, de caja a caja
    M.retros = M.aristas.filter(function (A) { return A.retro; });               // se trazan al final, rodeando
    /* Pares que tienen que quedar a la misma altura: los dos extremos de cada lazo y los vecinos de cada fila de «alinear». */
    M.atados = M.lazos.map(function (A) { return { a: { id: A.de, g: A.gDe }, b: { id: A.a, g: A.gA }, A: A, fila: !!A.enFila }; });
    M.filas.forEach(function (f) { for (var q = 0; q + 1 < f.length; q++) M.atados.push({ a: f[q], b: f[q + 1], A: null, fila: true }); });
    /* Peso de cada arista para alinear: manda el camino principal; ceden los atajos, las que saltan capas y las de gradiente.
       «Saltar capas» se mide sobre el grafo sin grupos, con la misma regla de capas que usa la disposición. */
    var prof = capasLocales(M, "", M.nodos.map(function (N) { return "n:" + N.id; }), L.map(function (E) { return ["n:" + E.u, "n:" + E.v]; }), new Set(), [], true).capa;
    var PESO = { normal: 1, residual: 0.3, "sin-gradiente": 0.6, retardo: 0.6, gradiente: 0.2, actualiza: 0.15 };
    L.forEach(function (E) { E.peso = (PESO[E.A.estilo] || 1) * (prof.get("n:" + E.v) - prof.get("n:" + E.u) > 1 ? 0.5 : 1) * (E.propia ? 0.4 : 1); });
    /* En los nodos redondos (+, ⊙, concat) la entrada principal llega de frente y las secundarias (el atajo) entran de costado. */
    var porDestino = new Map();
    L.forEach(function (E) { asegurar(porDestino, E.v, function () { return []; }).push(E); });
    porDestino.forEach(function (es, v) {
      if (!M.porId.get(v).def.lateral || es.length < 2) return;
      var ord = es.slice().sort(function (a, b) { return b.peso - a.peso; });
      if (ord[0].peso - ord[1].peso < 1e-9) return;
      ord.slice(1).reverse().slice(0, 2).forEach(function (E, i) { E.lateral = i + 1; });
    });
    /* Píldora compartida: si varias aristas de un mismo origen entran al mismo grupo y una lleva píldora, todas pasan por ella.
       Así cruzan el borde una sola vez y se separan adentro (lo que se repite «× N» incluye la bifurcación). */
    var lider = new Map(), claveG = function (E) { var cv = M.porId.get(E.v).cadena; return cv.length > E.prof + 1 && !E.propia ? E.red + "|" + E.lca + "|" + cv[E.prof + 1] : null; };
    L.forEach(function (E) { var k = E.etq ? claveG(E) : null; if (k && !lider.has(k)) lider.set(k, E); });
    L.forEach(function (E) { var k = claveG(E), P = k ? lider.get(k) : null; E.pild = E.etq ? E : (P || null); if (!E.etq && P) E.A.tronco = true; });
    return L;
  }
  /* Hijos directos de cada contenedor ("" = raíz), en el orden del spec: { n: idNodo } o { g: idGrupo }. */
  function hijosPorContenedor(M) {
    var hijosDe = new Map([["", []]]), puesto = new Set();
    M.grupos.forEach(function (G) { hijosDe.set(G.id, []); });
    M.nodos.forEach(function (N) {
      for (var d = 1; d < N.cadena.length; d++) {
        var g = N.cadena[d];
        if (!puesto.has(g)) { puesto.add(g); hijosDe.get(N.cadena[d - 1]).push({ g: g }); }
      }
      hijosDe.get(N.cadena[N.cadena.length - 1]).push({ n: N.id });
    });
    return hijosDe;
  }
  /* Capa de cada hijo directo de un contenedor. Las dos disposiciones usan la misma regla:
       1. camino más largo desde las fuentes;
       2. los dos extremos de un lazo (pesos compartidos, EMA) y los vecinos de una fila de «alinear» quedan a la misma altura;
       3. las fuentes sueltas (parámetros, ruido, etiquetas) suben hasta quedar justo antes de quien las usa.
       4. cada etiqueta de arista va en una ranura propia entre la capa de su origen y la siguiente (así una arista con
          etiqueta no desfasa a los nodos hermanos).
     ids: hijos en orden; pares: [desde, hacia] entre hijos; conPuerto: hijos que reciben algo desde fuera del contenedor;
     etqs: [{ id, u, v }] etiquetas de las aristas cuyo ancestro común es este contenedor. Devuelve capa por id (hijos y etiquetas). */
  function capasLocales(M, K, ids, pares, conPuerto, etqs, plano) {
    var suc = new Map(), pre = new Map();
    ids.forEach(function (id) { suc.set(id, []); pre.set(id, []); });
    pares.forEach(function (p) { if (suc.has(p[0]) && suc.has(p[1]) && p[0] !== p[1]) { suc.get(p[0]).push(p[1]); pre.get(p[1]).push(p[0]); } });
    var topo = [], grado = new Map(), pos = new Map();
    ids.forEach(function (id) { grado.set(id, pre.get(id).length); });
    var cola = ids.filter(function (id) { return !grado.get(id); });
    while (cola.length) { var x = cola.shift(); topo.push(x); suc.get(x).forEach(function (y) { grado.set(y, grado.get(y) - 1); if (!grado.get(y)) cola.push(y); }); }
    ids.forEach(function (id) { if (topo.indexOf(id) < 0) topo.push(id); });                 // si quedara un ciclo, no se cuelga
    topo.forEach(function (x, q) { pos.set(x, q); });
    var piso = new Map(), capa = new Map();
    var asap = function () { topo.forEach(function (x) { var c = piso.get(x) || 0; pre.get(x).forEach(function (p) { if (pos.get(p) < pos.get(x)) c = Math.max(c, capa.get(p) + 1); }); capa.set(x, c); }); };
    asap();
    var atados = new Set(), lazosK = [];
    var itemLazo = function (r) {
      if (plano) return r.g ? null : "n:" + r.id;
      var c = (r.g ? M.grupoPorId.get(r.id) : M.porId.get(r.id)).cadena, d = c.indexOf(K);
      return d < 0 ? null : (c.length > d + 1 ? "g:" + c[d + 1] : (r.g ? null : "n:" + r.id));
    };
    var alcanza = function (a, b) { var st = [a], v = new Set(); while (st.length) { var q = st.pop(); if (q === b) return true; if (v.has(q)) continue; v.add(q); suc.get(q).forEach(function (t) { st.push(t); }); } return false; };
    M.atados.forEach(function (z) { var a = itemLazo(z.a), b = itemLazo(z.b); if (a && b && a !== b && suc.has(a) && suc.has(b) && !alcanza(a, b) && !alcanza(b, a)) lazosK.push({ a: a, b: b, A: z.A }); });
    for (var vuelta = 0; vuelta < 3 && lazosK.length; vuelta++) {
      lazosK.forEach(function (z) { var m = Math.max(capa.get(z.a), capa.get(z.b)); piso.set(z.a, m); piso.set(z.b, m); atados.add(z.a); atados.add(z.b); });
      asap();
    }
    var mueve = new Map(), tarde = new Map();
    topo.slice().reverse().forEach(function (x) { var m = Infinity; suc.get(x).forEach(function (t) { m = Math.min(m, tarde.get(t) - 1); }); tarde.set(x, isFinite(m) ? Math.max(m, capa.get(x)) : capa.get(x)); });
    topo.forEach(function (x) { mueve.set(x, !atados.has(x) && !conPuerto.has(x) && tarde.get(x) > capa.get(x) && pre.get(x).every(function (p) { return mueve.get(p); })); });
    topo.slice().reverse().forEach(function (x) {
      if (!mueve.get(x) || !suc.get(x).length) return;
      var m = Infinity; suc.get(x).forEach(function (t) { m = Math.min(m, capa.get(t) - 1); });
      if (m > capa.get(x)) capa.set(x, m);
    });
    var ranuras = [], fin = new Map();
    (etqs || []).forEach(function (e) { e.r = capa.get(e.u); if (ranuras.indexOf(e.r) < 0) ranuras.push(e.r); });
    var conRanura = function (q) { var k = 0; ranuras.forEach(function (r) { if (r < q) k++; }); return q + k; };
    capa.forEach(function (c, id) { fin.set(id, conRanura(c)); });
    (etqs || []).forEach(function (e) { fin.set(e.id, conRanura(e.r) + 1); });
    return { capa: fin, lazosK: lazosK };
  }

  /* Conexiones locales de cada contenedor ("" = raíz). Una arista que cruza el borde de un grupo entra o sale por un
     «puerto» de ese borde (pi:<red> / po:<red>); las aristas de una misma red (mismo origen) comparten puerto y tramo.
     Una arista con etiqueta pasa por el ítem «e:<k>» en el contenedor del ancestro común; las otras aristas del mismo origen
     que entran al mismo grupo pasan por esa misma píldora (E.pild). Lo usan las dos disposiciones. */
  function conexionesLocales(M, L) {
    var conx = new Map();
    var agregar = function (K, c) { c.clave = c.red + "|" + c.de + "|" + c.tDe + "|" + c.a + "|" + c.tA; asegurar(conx, K, function () { return []; }).push(c); };
    var item = function (cad, d, id) { return cad.length > d + 1 ? "g:" + cad[d + 1] : "n:" + id; };
    L.forEach(function (E) {
      var cu = M.porId.get(E.u).cadena, cv = M.porId.get(E.v).cadena, d = E.prof, K = cu[d];
      var P = E.pild, redT = P ? "q:" + P.k : E.red, iu = item(cu, d, E.u), iv = item(cv, d, E.v);
      var tU = iu.charAt(0) === "g" ? "o:" + E.red : E.red, tV = iv.charAt(0) === "g" ? "i:" + redT : "i:" + E.k;
      if (P) {                                          // P = la arista dueña de la píldora (ella misma, o la que comparte el tronco)
        agregar(K, { red: E.red, de: iu, tDe: tU, a: "e:" + P.k, tA: "c", E: E, par: iv, Eq: P });
        agregar(K, { red: redT, de: "e:" + P.k, tDe: "c", a: iv, tA: tV, E: E, Eq: P });
      } else agregar(K, { red: E.red, de: iu, tDe: tU, a: iv, tA: tV, E: E });
      for (var j = cu.length - 1; j > d; j--) {         // contenedores de los que la arista sale
        var x = item(cu, j, E.u);
        agregar(cu[j], { red: E.red, de: x, tDe: x.charAt(0) === "g" ? "o:" + E.red : E.red, a: "po:" + E.red, tA: "c", E: E });
      }
      for (j = cv.length - 1; j > d; j--) {             // contenedores a los que entra
        var z = item(cv, j, E.v);
        agregar(cv[j], { red: redT, de: "pi:" + redT, tDe: "c", a: z, tA: z.charAt(0) === "g" ? "i:" + redT : "i:" + E.k, E: E });
      }
    });
    return conx;
  }
  /* Contenedores que recorre una arista, del origen al destino. */
  function nivelesDe(M, E) {
    var cu = M.porId.get(E.u).cadena, cv = M.porId.get(E.v).cadena, out = [], j;
    for (j = cu.length - 1; j > E.prof; j--) out.push(cu[j]);
    out.push(cu[E.prof]);
    for (j = E.prof + 1; j < cv.length; j++) out.push(cv[j]);
    return out;
  }

  /* ============================================================ 6a. disposición con ELK */

  function disponerELK(M, L, O, guiaHecha) {
    var BT = M.dir === "BT", elk = new global.ELK(), mg = M.ctx.notacion.grupo.margen;
    var ladoSal = BT ? "NORTH" : "EAST", ladoEnt = BT ? "SOUTH" : "WEST";
    var puerto = function (id, lado) { return { id: id, width: 0, height: 0, layoutOptions: { "elk.port.side": lado } }; };
    var hijosDe = hijosPorContenedor(M), conx = conexionesLocales(M, L);
    /* El orden dentro de cada capa lo decide la disposición propia (el del spec, salvo cruces): ELK lo recibe como
       posiciones y lo respeta (cruce «semi interactivo»). Así las dos disposiciones dibujan el mismo grafo. */
    var guia = guiaHecha || disponerPropio(M, L, O), pos = function (id, padre) {
      var c = id.charAt(0) === "n" ? guia.nodos.get(id.slice(2)) : id.charAt(0) === "g" ? guia.grupos.get(id.slice(2)) : (guia.aristas.get(+id.slice(2)) || {}).etiqueta;
      var o = padre ? guia.grupos.get(padre) : { x: 0, y: 0 };
      return c && o ? { x: Math.round(c.x - o.x), y: Math.round(c.y - o.y) } : { x: 0, y: 0 };
    };

    /* Una entrada lateral entra por el mismo costado que eligió la disposición propia (si no, ELK tendría que rodear el nodo). */
    var ladoLateral = function (E) {
      var pts = (guia.aristas.get(E.k) || {}).puntos || [], n = pts.length;
      if (n < 2) return null;
      var fin = E.inv ? pts[0] : pts[n - 1], ant = E.inv ? pts[1] : pts[n - 2];
      if (BT) return Math.abs(ant[1] - fin[1]) < 0.5 ? (ant[0] < fin[0] ? "WEST" : "EAST") : null;
      return Math.abs(ant[0] - fin[0]) < 0.5 ? (ant[1] < fin[1] ? "NORTH" : "SOUTH") : null;
    };

    /* --- puertos y tramos: la misma estructura que usa la disposición propia --- */
    var salen = new Map(), entran = new Map(), lados = new Map(), tramos = new Map(), pasos = new Map(), pildoras = new Map();
    var poner = function (mapa, dueno, pid) { var l = asegurar(mapa, dueno, function () { return []; }); if (l.indexOf(pid) < 0) l.push(pid); };
    conx.forEach(function (lista, K) {
      var etqs = [];
      lista.forEach(function (c) {
        var E = c.E, de, a;
        if (c.de.slice(0, 2) === "pi") { de = "g:" + K + "|i:" + c.de.slice(3); poner(entran, "g:" + K, de); }
        else if (c.de.charAt(0) === "e") de = c.de + "|o";
        else { de = c.de + "|" + c.tDe; poner(salen, c.de, de); }
        if (c.a.slice(0, 2) === "po") { a = "g:" + K + "|o:" + c.a.slice(3); poner(salen, "g:" + K, a); }
        else if (c.a.charAt(0) === "e") a = c.a + "|i";
        else {
          a = c.a + "|" + c.tA;
          if (E.lateral && c.a === "n:" + E.v && ladoLateral(E)) lados.set(a, ladoLateral(E));
          poner(entran, c.a, a);
        }
        if (c.par && !pildoras.has(c.Eq.k)) { etqs.push({ id: c.a, u: c.de, k: c.Eq.k }); pildoras.set(c.Eq.k, K); }
        var clave = de + ">" + a, t = tramos.get(clave);
        if (!t) { t = { id: "t" + tramos.size, sources: [de], targets: [a], peso: E.peso }; tramos.set(clave, t); }
        t.peso = Math.max(t.peso, E.peso);
        asegurar(pasos, K + "#" + E.k, function () { return []; }).push({ id: t.id, post: c.de.charAt(0) === "e" });
      });
      conx.get(K).etqs = etqs;
    });
    var porK = new Map(); L.forEach(function (E) { porK.set(E.k, E); });
    var extra = new Map();                      // margen lateral adicional por grupo (para que el título quede libre)
    var puertosDe = function (id) {
      /* ELK ordena los puertos en sentido horario: en el lado de entrada (abajo o izquierda) se dan vuelta para que lo que
         el spec escribe primero quede a la izquierda (o arriba). */
      var ins = (entran.get(id) || []).filter(function (p) { return !lados.has(p); }), lat = (entran.get(id) || []).filter(function (p) { return lados.has(p); });
      return (salen.get(id) || []).map(function (p) { return puerto(p, ladoSal); }).concat(lat.map(function (p) { return puerto(p, lados.get(p)); }), ins.slice().reverse().map(function (p) { return puerto(p, ladoEnt); }));
    };
    /* Los puertos de un nodo van donde los pone la disposición propia (así las entradas quedan igual de separadas en las dos,
       o juntas en un tronco cuando no entran). */
    var puertosNodo = function (N) {
      var id = "n:" + N.id, ps = puertosDe(id);
      ps.forEach(function (q) {
        var lado = q.layoutOptions["elk.port.side"], off = guia.term.get(q.id) || 0;
        if (lado === ladoSal || lado === ladoEnt) { if (BT) { q.x = N.w / 2 + off; q.y = lado === ladoSal ? 0 : N.h; } else { q.y = N.h / 2 + off; q.x = lado === ladoSal ? N.w : 0; } }
        else if (BT) { q.x = lado === "WEST" ? 0 : N.w; q.y = N.h / 2; } else { q.y = lado === "NORTH" ? 0 : N.h; q.x = N.w / 2; }
      });
      return ps;
    };
    /* Un lazo con etiqueta entre dos piezas de la misma capa necesita lugar para la píldora y un tramo visible de línea a cada
       lado: se reserva con un nodo invisible («h:») entre las dos, del ancho de la píldora más 56 px. La píldora va encima. */
    var huecos = new Map();
    M.atados.forEach(function (z) {
      if (!z.A || !z.A.med) return;
      var cont = function (r) { return r.g ? (M.grupoPorId.get(r.id).padre || "") : (M.porId.get(r.id).grupo || ""); }, K = cont(z.a);
      if (K !== cont(z.b)) return;
      var ca = z.a.g ? guia.grupos.get(z.a.id) : guia.nodos.get(z.a.id), cb = z.b.g ? guia.grupos.get(z.b.id) : guia.nodos.get(z.b.id);
      if (!ca || !cb) return;
      var solapa = BT ? Math.min(ca.y + ca.h, cb.y + cb.h) - Math.max(ca.y, cb.y) : Math.min(ca.x + ca.w, cb.x + cb.w) - Math.max(ca.x, cb.x);
      if (solapa < 8) return;
      var p = BT ? (ca.x < cb.x ? [ca, cb] : [cb, ca]) : (ca.y < cb.y ? [ca, cb] : [cb, ca]), w = BT ? z.A.med.w + 56 : 6, h = BT ? 6 : z.A.med.h + 56;
      var c = BT ? { x: (p[0].x + p[0].w + p[1].x) / 2 - w / 2, y: (Math.max(ca.y, cb.y) + Math.min(ca.y + ca.h, cb.y + cb.h)) / 2 - h / 2 }
                 : { x: (Math.max(ca.x, cb.x) + Math.min(ca.x + ca.w, cb.x + cb.w)) / 2 - w / 2, y: (p[0].y + p[0].h + p[1].y) / 2 - h / 2 };
      asegurar(huecos, K, function () { return []; }).push({ id: "h:" + z.A.k, despues: (p[0] === ca ? z.a : z.b), x: c.x, y: c.y, w: w, h: h });
    });
    var conReserva = function (x) { return x; };
    var hijosElk = function (K) {
      var out = [];
      hijosDe.get(K).forEach(function (h) {
        if (h.n) { var N = M.porId.get(h.n), pn = pos("n:" + h.n, K); out.push(conReserva({ id: "n:" + h.n, x: pn.x, y: pn.y, width: N.w, height: N.h, ports: puertosNodo(N), layoutOptions: { "elk.portConstraints": "FIXED_POS", "elk.position": "(" + pn.x + "," + pn.y + ")" } })); }
        else out.push(conReserva(grupoElk(M.grupoPorId.get(h.g), K)));
        (huecos.get(K) || []).forEach(function (hz) {
          if ((hz.despues.g ? "g:" : "n:") + hz.despues.id !== (h.n ? "n:" + h.n : "g:" + h.g)) return;
          var o = K ? guia.grupos.get(K) : { x: 0, y: 0 }, x = Math.round(hz.x - o.x), y = Math.round(hz.y - o.y);
          out.push({ id: hz.id, x: x, y: y, width: hz.w, height: hz.h, layoutOptions: { "elk.position": "(" + x + "," + y + ")" } });
        });
        /* la píldora de una arista con etiqueta es un nodo más, justo después de su origen */
        ((conx.get(K) || {}).etqs || []).forEach(function (e) {
          if (e.u !== (h.n ? "n:" + h.n : "g:" + h.g)) return;
          var E = porK.get(e.k);
          var pe = pos(e.id, K);
          out.push({ id: e.id, x: pe.x, y: pe.y, width: E.etq.w, height: E.etq.h, ports: [puerto(e.id + "|o", ladoSal), puerto(e.id + "|i", ladoEnt)], layoutOptions: { "elk.portConstraints": "FIXED_SIDE", "elk.position": "(" + pe.x + "," + pe.y + ")" } });
        });
      });
      return out;
    };
    var grupoElk = function (G, K) {
      var ex = extra.get(G.id) || 0, minW = G.med.tw + G.med.iw + (G.med.tw && G.med.iw ? 14 : 0) + mg.izq + mg.der, pg = pos("g:" + G.id, K);
      var cg = guia.grupos.get(G.id) || { w: 100, h: 100 }, ps = puertosDe("g:" + G.id);
      /* los puertos del borde quedan donde los puso la disposición propia, en proporción al ancho del grupo */
      ps.forEach(function (q) {
        var f = guia.puertos.has(q.id) ? guia.puertos.get(q.id) : 0.5, sale = q.layoutOptions["elk.port.side"] === ladoSal;
        if (BT) { q.x = f * cg.w; q.y = sale ? 0 : cg.h; } else { q.y = f * cg.h; q.x = sale ? cg.w : 0; }
      });
      return { id: "g:" + G.id, x: pg.x, y: pg.y, width: cg.w, height: cg.h, ports: ps, children: hijosElk(G.id), layoutOptions: Object.assign({}, separaciones, {
        "elk.position": "(" + pg.x + "," + pg.y + ")", "elk.layered.crossingMinimization.semiInteractive": "true",
        "elk.padding": "[top=" + mg.arriba + ",left=" + (mg.izq + ex) + ",bottom=" + mg.abajo + ",right=" + (mg.der + ex) + "]",
        /* ELK 0.9.3 transpone el tamaño mínimo cuando la dirección es vertical: se lo pasamos transpuesto. */
        "elk.nodeSize.constraints": "MINIMUM_SIZE", "elk.nodeSize.minimum": BT ? "(1," + minW + ")" : "(" + minW + ",1)",
        "elk.contentAlignment": "H_CENTER V_CENTER", "elk.portConstraints": O.puertosGrupo || "FIXED_ORDER",
        "elk.layered.layering.strategy": "INTERACTIVE" }) };
    };
    /* Las separaciones valen igual adentro de cada grupo que en la raíz (ELK no las hereda). edgeNodeBetweenLayers deja
       lugar para la punta entre una bifurcación y la capa siguiente. */
    var separaciones = {
      "elk.spacing.nodeNode": O.sepNodo, "elk.layered.spacing.nodeNodeBetweenLayers": O.sepCapa, "elk.spacing.edgeNode": O.sepAristaNodo,
      "elk.spacing.edgeEdge": O.sepArista, "elk.layered.spacing.edgeNodeBetweenLayers": O.airePunta, "elk.layered.spacing.edgeEdgeBetweenLayers": O.sepArista
    };
    var aristas = [];
    tramos.forEach(function (t) {
      /* el camino principal es el que tiene que quedar recto; los atajos y los gradientes ceden */
      var p = Math.max(1, Math.round(t.peso * 10));
      aristas.push({ id: t.id, sources: t.sources, targets: t.targets, layoutOptions: { "elk.layered.priority.straightness": p, "elk.layered.priority.shortness": p } });
    });
    var opciones = Object.assign({
      "elk.algorithm": "layered", "elk.direction": BT ? "UP" : "RIGHT", "elk.hierarchyHandling": "INCLUDE_CHILDREN", "elk.edgeRouting": "ORTHOGONAL",
      "elk.separateConnectedComponents": "false",
      "elk.spacing.componentComponent": O.sepNodo + 10, "elk.layered.layering.strategy": "INTERACTIVE",
      "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF", "elk.layered.nodePlacement.bk.fixedAlignment": "BALANCED",
      "elk.layered.crossingMinimization.semiInteractive": "true", "elk.layered.thoroughness": 12, "elk.layered.unnecessaryBendpoints": "true",
      "elk.padding": "[top=0,left=0,bottom=0,right=0]"
    }, separaciones, O.elk || {});

    var leer = function (r) {
      var D = { nodos: new Map(), grupos: new Map(), aristas: new Map(), huecos: new Map() }, origen = new Map([["raiz", [0, 0]]]), cajaEtq = new Map(), recorrido = new Map();
      var andar = function (n, ox, oy) {
        (n.edges || []).forEach(function (e) {
          var o = origen.get(e.container || n.id) || [ox, oy], pts = [];
          (e.sections || []).forEach(function (sc) { [sc.startPoint].concat(sc.bendPoints || [], [sc.endPoint]).forEach(function (p) { pts.push([p.x, p.y, e.container || n.id]); }); });
          recorrido.set(e.id, pts);
        });
        (n.children || []).forEach(function (c) {
          var x = ox + c.x, y = oy + c.y;
          origen.set(c.id, [x, y]);
          if (c.id.slice(0, 2) === "n:") D.nodos.set(c.id.slice(2), { x: x, y: y, w: c.width, h: c.height });
          else if (c.id.slice(0, 2) === "e:") cajaEtq.set(+c.id.slice(2), { x: x, y: y, w: c.width, h: c.height });
          else if (c.id.slice(0, 2) === "h:") D.huecos.set(+c.id.slice(2), { x: x, y: y, w: c.width, h: c.height });
          else D.grupos.set(c.id.slice(2), { x: x, y: y, w: c.width, h: c.height });
          andar(c, x, y);
        });
      };
      andar(r, 0, 0);
      recorrido.forEach(function (pts) { pts.forEach(function (p) { var o = origen.get(p[2]) || [0, 0]; p[0] += o[0]; p[1] += o[1]; p.length = 2; }); });
      L.forEach(function (E) {
        var pts = [];
        nivelesDe(M, E).forEach(function (K) {
          (pasos.get(K + "#" + E.k) || []).slice().sort(function (p, q) { return (p.post ? 1 : 0) - (q.post ? 1 : 0); }).forEach(function (p) { (recorrido.get(p.id) || []).forEach(function (q) { pts.push([q[0], q[1]]); }); });
        });
        if (E.inv) pts.reverse();
        D.aristas.set(E.k, { puntos: pts, etiqueta: E.etq ? cajaEtq.get(E.k) || null : null, red: E.red });
      });
      /* un resultado incompleto (un nodo sin lugar, un punto que no es número) no se dibuja: se cae a la disposición propia */
      var bien = function (v) { return typeof v === "number" && isFinite(v); };
      M.nodos.forEach(function (N) { var c = D.nodos.get(N.id); if (!c || !bien(c.x) || !bien(c.y)) throw new Error("resultado incompleto: falta el nodo " + N.id); });
      M.grupos.forEach(function (G) { var c = D.grupos.get(G.id); if (!c || !bien(c.x) || !bien(c.y) || !bien(c.w) || !bien(c.h)) throw new Error("resultado incompleto: falta el grupo " + G.id); });
      D.aristas.forEach(function (da) { da.puntos.forEach(function (p) { if (!bien(p[0]) || !bien(p[1])) throw new Error("resultado incompleto: una arista sin coordenadas"); }); });
      return D;
    };
    /* El título de un grupo va arriba a la izquierda. Si una arista lo cruza, se repite la disposición con más margen
       a los costados de ese grupo (ELK no sabe de títulos); con dos o tres vueltas alcanza. */
    var falta = function (D) {
      var cambio = false;
      if (!BT) return false;
      M.grupos.forEach(function (G) {
        var c = D.grupos.get(G.id); if (!c || !(G.med.tw || G.med.iw)) return;
        var banda = { x: c.x, y: c.y + 2, w: c.w, h: 26 }, pri = Infinity, ult = -Infinity;
        D.aristas.forEach(function (da) { for (var i = 0; i + 1 < da.puntos.length; i++) if (segmentoTocaCaja(da.puntos[i], da.puntos[i + 1], banda, 0)) { pri = Math.min(pri, da.puntos[i][0], da.puntos[i + 1][0]); ult = Math.max(ult, da.puntos[i][0], da.puntos[i + 1][0]); } });
        if (!isFinite(pri)) return;
        var f = Math.max(G.med.tw ? (G.med.tw + 12 + 9) - (pri - c.x) : 0, G.med.iw ? (G.med.iw + 10 + 9) - (c.x + c.w - ult) : 0);
        if (f > 0.5) { extra.set(G.id, (extra.get(G.id) || 0) + Math.ceil(f)); cambio = true; }
      });
      return cambio;
    };
    var vuelta = function (n) {
      return elk.layout({ id: "raiz", children: hijosElk(""), edges: JSON.parse(JSON.stringify(aristas)), layoutOptions: opciones }).then(function (r) {
        var D = leer(r);
        return n < 3 && falta(D) ? vuelta(n + 1) : D;
      });
    };
    return vuelta(0);
  }

  /* ============================================================ 6b. disposición propia (sin biblioteca) */

  /* Regresión isotónica ponderada: el ajuste no decreciente más cercano a y. */
  function isotonica(y, w) {
    var bs = [], i;
    for (i = 0; i < y.length; i++) {
      var b = { s: y[i] * w[i], w: w[i], n: 1 };
      while (bs.length && bs[bs.length - 1].s / bs[bs.length - 1].w > b.s / b.w) { var p = bs.pop(); b = { s: p.s + b.s, w: p.w + b.w, n: p.n + b.n }; }
      bs.push(b);
    }
    var out = [];
    bs.forEach(function (b) { for (var j = 0; j < b.n; j++) out.push(b.s / b.w); });
    return out;
  }

  /* Separación entre las entradas de un nodo de ancho b (0 = todas juntas en un tronco). */
  function pasoEntradas(b, n, O) {
    var paso = Math.min(Math.max(O.sepPuerto, 0.55 * b / n), 36, (b - 4) / n);
    return paso < 11 ? 0 : paso;
  }

  function disponerPropio(M, L, O) {
    var BT = M.dir === "BT", mg = M.ctx.notacion.grupo.margen;
    /* Coordenadas abstractas: c = eje transversal, l = eje del flujo (crece en el sentido del flujo). */
    var padC = BT ? [mg.izq, mg.der] : [mg.arriba, mg.abajo], padL = BT ? [mg.abajo, mg.arriba] : [mg.izq, mg.der];
    var hijosDe = hijosPorContenedor(M);
    var conx = conexionesLocales(M, L);

    var res = new Map();
    function disponer(K) {
      var G = K ? M.grupoPorId.get(K) : null, items = new Map(), orden = [], i, j;
      var nuevo = function (id, clase, b, t, extra) { var it = Object.assign({ id: id, clase: clase, b: b, t: t, ent: [], sal: [], capa: 0 }, extra || {}); items.set(id, it); orden.push(it); return it; };
      hijosDe.get(K).forEach(function (h) {
        if (h.n) { var N = M.porId.get(h.n); nuevo("n:" + h.n, "n", BT ? N.w : N.h, BT ? N.h : N.w, { N: N }); }
        else { var sub = disponer(h.g); nuevo("g:" + h.g, "g", sub.B, sub.T, { sub: sub }); }
      });
      /* Conexiones sin duplicados (las aristas de una misma red comparten tramo). */
      var cs = [], vistos = new Map(), etqs = [];
      (conx.get(K) || []).forEach(function (c) {
        var key = c.clave, ya = vistos.get(key);
        if (ya) { ya.Es.push(c.E); ya.peso = Math.max(ya.peso, c.E.peso); return; }
        var cc = { red: c.red, de: c.de, tDe: c.tDe, a: c.a, tA: c.tA, Es: [c.E], peso: c.E.peso, Eq: c.Eq };
        vistos.set(key, cc); cs.push(cc);
        if (c.par) etqs.push({ id: c.a, u: c.de, v: c.par });
        ["de", "a"].forEach(function (lado) {
          var id = cc[lado];
          if (items.has(id)) return;
          if (id.charAt(0) === "e") nuevo(id, "e", BT ? c.Eq.etq.w : c.Eq.etq.h, BT ? c.Eq.etq.h : c.Eq.etq.w, { E: c.Eq });
          else nuevo(id, id.slice(0, 2), 0, 0, {});
        });
      });
      var reales = orden.filter(function (it) { return it.clase === "n" || it.clase === "g"; });

      /* --- capas (regla compartida con ELK). Las etiquetas no cuentan: después se les abre una ranura entre dos capas. --- */
      var conPuerto = new Set(); cs.forEach(function (c) { if (c.de.slice(0, 2) === "pi") conPuerto.add(c.a); });
      var pares = cs.map(function (c) { return [c.de, c.a]; }).concat(etqs.map(function (e) { return [e.u, e.v]; }));
      var cl = capasLocales(M, K, reales.map(function (it) { return it.id; }), pares, conPuerto, etqs), capa = cl.capa, lazosK = cl.lazosK;
      var hayIn = orden.some(function (it) { return it.clase === "pi"; }), hayOut = orden.some(function (it) { return it.clase === "po"; }), d0 = hayIn ? 1 : 0;
      var maxCapa = 0; reales.forEach(function (it) { it.capa = capa.get(it.id) + d0; maxCapa = Math.max(maxCapa, it.capa); });
      etqs.forEach(function (e) { items.get(e.id).capa = capa.get(e.id) + d0; });
      orden.forEach(function (it) { if (it.clase === "pi") it.capa = 0; if (it.clase === "po") it.capa = maxCapa + 1; });
      var nCapas = maxCapa + 1 + (hayOut ? 1 : 0);
      var esEtq = []; for (i = 0; i < nCapas; i++) esEtq.push(false);
      etqs.forEach(function (e) { esEtq[items.get(e.id).capa] = true; });

      /* --- nodos virtuales en las conexiones largas, y tramos entre capas contiguas --- */
      var segs = [], nv = 0, laterales = [];
      cs.forEach(function (c) {
        var a = items.get(c.de), b = items.get(c.a), prev = a, tPrev = c.tDe, w = c.peso;
        var lat = b.clase === "n" && c.Es.length === 1 && c.Es[0].lateral && ("n:" + c.Es[0].v) === b.id;
        c.segs = [];
        for (var l = a.capa + 1; l < b.capa + (lat ? 1 : 0); l++) {
          var v = nuevo("v:" + (nv++), "v", 0, 0, { pc: w }); v.capa = l;
          if (l === b.capa) { v.pegado = b; b.pegados = (b.pegados || []).concat([v]); }
          var s = { de: prev, tDe: tPrev, a: v, tA: "c", red: c.red, c: c, w: prev.clase === "v" ? 4 : w }; segs.push(s); c.segs.push(s); prev = v; tPrev = "c";
        }
        if (lat) { var sl = { de: prev, tDe: "c", a: b, tA: "lat", red: c.red, c: c, lateral: true }; laterales.push(sl); c.segs.push(sl); }
        else { var s2 = { de: prev, tDe: tPrev, a: b, tA: c.tA, red: c.red, c: c, w: w }; segs.push(s2); c.segs.push(s2); }
      });
      segs.forEach(function (s) { s.de.sal.push(s); s.a.ent.push(s); });
      var capas = [];

      /* --- orden dentro de cada capa: recorrido en profundidad (orden del spec), barridos de baricentro y transposición --- */
      /* una entrada lateral queda pegada a su nodo, del lado por donde viene */
      var pegar = function (cp) {
        var sueltos = cp.filter(function (it) { return it.pegado; });
        if (!sueltos.length) return cp;
        var resto = cp.filter(function (it) { return !it.pegado; }), usados = new Map();
        sueltos.forEach(function (v) {
          var ti = resto.indexOf(v.pegado), u = asegurar(usados, v.pegado.id, function () { return { izq: 0, der: 0 }; });
          /* el lado lo decide de dónde viene el carril (barrido hacia arriba); en los demás casos conserva el que tenía */
          var izq = subiendo && v.bar !== undefined && Math.abs(v.bar - v.pegado.bar) > 1e-9 ? v.bar < v.pegado.bar : v.lado !== undefined ? v.lado < 0 : cp.indexOf(v) < cp.indexOf(v.pegado);
          if (izq && u.izq) izq = false; else if (!izq && u.der) izq = true;
          v.lado = izq ? -1 : 1; if (izq) u.izq++; else u.der++;
          resto.splice(izq ? ti : ti + 1, 0, v);
        });
        return resto;
      };
      var subiendo = false;
      var fijarOrd = function () { capas.forEach(function (cp) { cp.forEach(function (it, q) { it.ord = q; }); }); };
      var fr = function (it, t) { var o = it.clase === "g" && it.sub.puertos.get(t); return o && it.b ? Math.max(-0.45, Math.min(0.45, (o.c - it.b / 2) / it.b)) : 0; };
      var cruces = function () {
        var total = 0;
        for (var l = 0; l + 1 < nCapas; l++) {
          var ss = [];
          capas[l].forEach(function (it) { it.sal.forEach(function (s) { ss.push([it.ord + fr(it, s.tDe), s.a.ord + fr(s.a, s.tA)]); }); });
          for (var p = 0; p < ss.length; p++) for (var q = p + 1; q < ss.length; q++) if ((ss[p][0] - ss[q][0]) * (ss[p][1] - ss[q][1]) < 0) total++;
        }
        return total;
      };
      var cruzan = function (a, b) {                       // cruces entre los tramos de a y los de b si a va antes que b
        var n = 0;
        a.ent.forEach(function (sa) { b.ent.forEach(function (sb) { if (sa.de.ord + fr(sa.de, sa.tDe) > sb.de.ord + fr(sb.de, sb.tDe)) n++; }); });
        a.sal.forEach(function (sa) { b.sal.forEach(function (sb) { if (sa.a.ord + fr(sa.a, sa.tA) > sb.a.ord + fr(sb.a, sb.tA)) n++; }); });
        return n;
      };
      /* Un intento de orden: parte del recorrido en profundidad y lo mejora. «largosPrimero» visita antes los tramos largos
         (los carriles quedan del lado de afuera); solo se usa si deja menos cruces que el orden del spec. */
      var intento = function (largosPrimero) {
        orden.forEach(function (it) { delete it.bar; delete it.lado; }); subiendo = false;
        capas = []; for (var q0 = 0; q0 < nCapas; q0++) capas.push([]);
        var vis = new Set();
        var visitar = function (it) {
          if (vis.has(it)) return; vis.add(it); capas[it.capa].push(it);
          var ss = largosPrimero ? it.sal.slice().sort(function (p, q) { return (p.a.clase === "v" ? 0 : 1) - (q.a.clase === "v" ? 0 : 1); }) : it.sal;
          ss.forEach(function (s) { visitar(s.a); });
        };
        orden.filter(function (it) { return !it.ent.length; }).sort(function (p, q) { return p.capa - q.capa; }).forEach(visitar);
        orden.forEach(visitar);
        capas = capas.map(pegar); fijarOrd();
        var mejor = cruces(), guardado = capas.map(function (cp) { return cp.slice(); });
        for (var pasada = 0; pasada < 12 && mejor > 0; pasada++) {
          var sube = pasada % 2 === 0; subiendo = sube;
          for (var li = sube ? 1 : nCapas - 2; sube ? li < nCapas : li >= 0; li += sube ? 1 : -1) {
            capas[li].forEach(function (it) {
              var vs = sube ? it.ent.map(function (s) { return s.de.ord + fr(s.de, s.tDe); }) : it.sal.map(function (s) { return s.a.ord + fr(s.a, s.tA); });
              it.bar = vs.length ? vs.reduce(function (p, q) { return p + q; }, 0) / vs.length : it.ord;
            });
            capas[li].sort(function (p, q) { return p.bar - q.bar || p.ord - q.ord; });
            capas[li] = pegar(capas[li]);
            capas[li].forEach(function (it, q) { it.ord = q; });
          }
          var c2 = cruces();
          if (c2 < mejor) { mejor = c2; guardado = capas.map(function (cp) { return cp.slice(); }); }
        }
        capas = guardado; fijarOrd();
        for (var tv = 0, huboCambio = mejor > 0; huboCambio && tv < 10; tv++) {      // transposición: vecinos que al cambiar de lugar quitan cruces
          huboCambio = false;
          capas.forEach(function (cp) {
            for (var q = 0; q + 1 < cp.length; q++) {
              var a = cp[q], b = cp[q + 1];
              if (a.pegado || b.pegado || a.pegados || b.pegados) continue;
              if (cruzan(b, a) < cruzan(a, b)) { cp[q] = b; cp[q + 1] = a; b.ord = q; a.ord = q + 1; huboCambio = true; }
            }
          });
        }
        fijarOrd();
        return { capas: capas.map(function (cp) { return cp.slice(); }), cruces: cruces() };
      };
      var uno = intento(false), dos = uno.cruces > 0 ? intento(true) : null;
      capas = dos && dos.cruces < uno.cruces ? dos.capas : uno.capas; fijarOrd();
      orden.forEach(function (it) { if (it.pegado) it.lado = it.ord < it.pegado.ord ? -1 : 1; });

      /* --- terminales: dónde toca cada tramo el borde de su ítem (desplazamiento respecto del centro) --- */
      var off = function (it, t) { return it.term && it.term.has(t) ? it.term.get(t) : 0; };
      orden.forEach(function (it) {
        it.term = new Map();
        if (it.clase === "g") { it.sub.puertos.forEach(function (p, t) { it.term.set(t, p.c - it.b / 2); }); return; }
        if (it.clase !== "n") return;
        /* Entradas: se reparten en algo más de la mitad del ancho del nodo (entre sepPuerto y 36 px); si no entran a 11 px
           o más, convergen todas en un tronco con una sola punta (puntas encimadas no se pueden contar). */
        var repartir = function (claves, posDe, entrada) {
          var ks = Array.from(new Set(claves));
          if (ks.length < 2) return;
          ks.sort(function (p, q) { return posDe(p) - posDe(q); });
          var paso = entrada ? pasoEntradas(it.b, ks.length, O) : Math.min(O.sepPuerto, (it.b - 10) / ks.length);
          ks.forEach(function (k, q) { it.term.set(k, (q - (ks.length - 1) / 2) * paso); });
        };
        var prom = function (ss, f) { return ss.reduce(function (p, s) { return p + f(s); }, 0) / ss.length; };
        repartir(it.ent.map(function (s) { return s.tA; }), function (t) { return prom(it.ent.filter(function (s) { return s.tA === t; }), function (s) { return s.de.ord + fr(s.de, s.tDe); }); }, true);
        repartir(it.sal.map(function (s) { return s.tDe; }), function (t) { return prom(it.sal.filter(function (s) { return s.tDe === t; }), function (s) { return s.a.ord + fr(s.a, s.tA); }); });
        it.term0 = new Map(it.term);                         // así se los pasa a ELK (antes de los ajustes finos de más abajo)
      });

      /* --- coordenada transversal: barridos de regresión isotónica. Cada ítem se alinea con su vecino de más peso
             (el camino principal queda recto; los atajos y los tramos largos ceden). --- */
      var lazoEntre = function (p, q) { for (var z = 0; z < lazosK.length; z++) { var lz = lazosK[z]; if (lz.A && lz.A.med && ((lz.a === p.id && lz.b === q.id) || (lz.a === q.id && lz.b === p.id))) return lz.A; } return null; };
      var sep = function (p, q) {
        var pv = p.clase === "v" || p.clase.charAt(0) === "p", qv = q.clase === "v" || q.clase.charAt(0) === "p", lz = !pv && !qv ? lazoEntre(p, q) : null;
        var hueco = lz ? (BT ? lz.med.w : lz.med.h) + 64 : (pv && qv) ? O.sepArista : (pv || qv || p.clase === "e" || q.clase === "e") ? O.sepAristaNodo : O.sepNodo;
        return p.b / 2 + q.b / 2 + hueco + (q.extraIzq || 0);
      };
      /* Un lazo con etiqueta necesita su hueco aunque entre sus dos piezas pase un carril: el faltante se suma a la derecha. */
      capas.forEach(function (cp) {
        lazosK.forEach(function (lz) {
          if (!lz.A || !lz.A.med) return;
          var ia = -1, ib = -1; cp.forEach(function (it, q) { if (it.id === lz.a || it.id === lz.b) { if (ia < 0) ia = q; else ib = q; } });
          if (ia < 0 || ib < 0 || ib - ia < 2) return;
          var tot = 0; for (var q = ia + 1; q <= ib; q++) tot += sep(cp[q - 1], cp[q]);
          var falta = cp[ia].b / 2 + cp[ib].b / 2 + (BT ? lz.A.med.w : lz.A.med.h) + 64 - tot;
          if (falta > 0) cp[ib].extraIzq = (cp[ib].extraIzq || 0) + falta;
        });
      });
      var peso = { v: 2, e: 3, n: 1, g: 1.5, pi: 1, po: 1 };
      capas.forEach(function (cp) { var c = 0; cp.forEach(function (it, q) { if (q) c += sep(cp[q - 1], it); it.c = c; }); var m = c / 2; cp.forEach(function (it) { it.c -= m; }); });
      /* Dónde quiere estar un ítem: alineado con su vecino de más peso del lado que se está barriendo.
         Un carril (virtual) mira a los dos lados: prefiere seguir derecho al carril antes que al nodo del que sale. */
      var objetivo = function (it, modo) {
        var lado = function (ss, f) {
          if (!ss.length) return null;
          var wm = Math.max.apply(null, ss.map(function (s) { return s.w; })), n = 0, sum = 0;
          ss.forEach(function (s) { if (s.w >= wm - 1e-9) { sum += f(s); n++; } });
          return [sum / n, wm];
        };
        var a = lado(it.ent, function (s) { return s.de.c + off(s.de, s.tDe) - off(it, s.tA); }), b = lado(it.sal, function (s) { return s.a.c + off(s.a, s.tA) - off(it, s.tDe); });
        var propio = modo === "arriba" ? a : b, otro = modo === "arriba" ? b : a;
        if (it.clase === "v" && otro && (!propio || otro[1] > propio[1] + 1e-9)) return otro;
        return propio;
      };
      var ajustar = function (cp, modo) {
        if (!cp.length) return;
        var des = [], w = [], acum = [0];
        cp.forEach(function (it, q) {
          var t = objetivo(it, modo);
          /* prioridades por escalones (no promedios): el camino principal no se corre ni un píxel por un atajo */
          des.push(t === null ? it.c : t[0]); var pw = it.clase === "v" ? it.pc : t === null ? 0 : t[1];           // un virtual hereda la importancia de su arista
          w.push(t === null ? 0.002 : peso[it.clase] * (pw >= 0.99 ? 100 : pw >= 0.45 ? 10 : 1));
          if (q) acum.push(acum[q - 1] + sep(cp[q - 1], it));
        });
        var y = isotonica(des.map(function (d, q) { return d - acum[q]; }), w);
        cp.forEach(function (it, q) { it.c = y[q] + acum[q]; });
      };
      /* Un carril (la cadena de virtuales de una conexión larga) se mueve entero: se arrima a sus extremos todo lo que
         los vecinos dejan, sin empujar a nadie. Así queda recto y pegado al camino del que sale. */
      var carriles = [];
      cs.forEach(function (c) {
        var vs = c.segs.filter(function (sg) { return sg.a.clase === "v"; }).map(function (sg) { return sg.a; });
        if (vs.length > 1) carriles.push({ vs: vs, ini: c.segs[0], fin: c.segs[c.segs.length - 1] });
      });
      var arrimar = function () {
        carriles.forEach(function (cr) {
          var act = cr.vs.reduce(function (p, v) { return p + v.c; }, 0) / cr.vs.length;
          var d = cr.ini.de.c + off(cr.ini.de, cr.ini.tDe);
          if (!cr.fin.lateral) d = (d + cr.fin.a.c + off(cr.fin.a, cr.fin.tA)) / 2;
          var delta = d - act, lim = Math.abs(delta);
          if (lim < 0.5) return;
          cr.vs.forEach(function (v) {
            var cp = capas[v.capa], q = v.ord;
            if (delta > 0) { if (q + 1 < cp.length) lim = Math.min(lim, cp[q + 1].c - sep(v, cp[q + 1]) - v.c); }
            else if (q > 0) lim = Math.min(lim, v.c - cp[q - 1].c - sep(cp[q - 1], v));
          });
          if (lim > 0.5) cr.vs.forEach(function (v) { v.c += delta > 0 ? lim : -lim; });
        });
      };
      for (var r = 0; r < 13; r++) {
        if (r % 2 === 0) for (i = 1; i < nCapas; i++) ajustar(capas[i], "arriba"); else for (i = nCapas - 2; i >= 0; i--) ajustar(capas[i], "abajo");
        if (r > 2) arrimar();
      }
      arrimar();
      /* Si un ítem no quedó alineado con nadie, se lo alinea con el vecino del otro lado cuando hay lugar. */
      var enderezar = function (cp) {
        cp.forEach(function (it, q) {
          var lo = q ? cp[q - 1].c + sep(cp[q - 1], it) : -Infinity, hi = q + 1 < cp.length ? cp[q + 1].c - sep(it, cp[q + 1]) : Infinity;
          var a = objetivo(it, "arriba"), b = objetivo(it, "abajo");
          if ((a !== null && Math.abs(it.c - a[0]) < 0.5) || (b !== null && Math.abs(it.c - b[0]) < 0.5)) return;
          [a, b].sort(function (p, q) { return (q ? q[1] : -1) - (p ? p[1] : -1); }).some(function (t) { if (t !== null && t[0] >= lo - 0.01 && t[0] <= hi + 0.01) { it.c = t[0]; return true; } return false; });
        });
      };
      for (i = 0; i < nCapas; i++) enderezar(capas[i]);
      for (i = nCapas - 1; i >= 0; i--) enderezar(capas[i]);
      /* Quiebres mínimos: si un tramo queda casi recto, el terminal se corre sobre el borde del nodo y queda recto del todo. */
      segs.forEach(function (s) {
        var d = (s.de.c + off(s.de, s.tDe)) - (s.a.c + off(s.a, s.tA));
        if (Math.abs(d) < 0.01 || Math.abs(d) > 9) return;
        var correr = function (it, t, delta, lado) {
          if (it.clase !== "n" || Math.abs(off(it, t) + delta) > it.b / 2 - 8) return false;
          var otros = (lado === "ent" ? it.ent : it.sal).filter(function (x) { return (lado === "ent" ? x.tA : x.tDe) !== t; });
          if (otros.some(function (x) { return Math.abs(off(it, lado === "ent" ? x.tA : x.tDe) - off(it, t) - delta) < 6; })) return false;
          it.term.set(t, off(it, t) + delta); return true;
        };
        if (!correr(s.a, s.tA, d, "ent")) { if (s.de.sal.filter(function (x) { return x.tDe === s.tDe; }).length === 1) correr(s.de, s.tDe, -d, "sal"); }
      });

      /* --- canales: una pista horizontal por red, ordenadas para no superponerse ni cruzarse de más --- */
      var grosorCapa = capas.map(function (cp) { return cp.reduce(function (m, it) { return Math.max(m, it.t); }, 0); });
      var canales = [];
      for (i = 0; i + 1 < nCapas; i++) {
        var redes = new Map();
        capas[i].forEach(function (it) { it.sal.forEach(function (s) {
          var k = s.red + "|" + it.id + "|" + s.tDe, rd = asegurar(redes, k, function () { return { cs: it.c + off(it, s.tDe), ct: [], segs: [] }; });
          rd.ct.push(s.a.c + off(s.a, s.tA)); rd.segs.push(s);
        }); });
        var conPista = [];
        redes.forEach(function (rd) {
          rd.recta = rd.ct.every(function (c) { return Math.abs(c - rd.cs) < 0.5; });
          if (rd.recta) return;
          rd.min = Math.min.apply(null, rd.ct.concat([rd.cs])); rd.max = Math.max.apply(null, rd.ct.concat([rd.cs])); conPista.push(rd);
        });
        conPista.sort(function (p, q) { return p.cs - q.cs; });
        var solapan = function (p, q) { return p.min < q.max + 8 && q.min < p.max + 8; };
        var debajo = function (p, q) { return q.ct.some(function (c) { return Math.abs(c - p.cs) < 7; }); };      // p tiene que ir por debajo de q
        var costo = function (p, q) {                                                                             // cruces si p va por debajo de q
          if (!solapan(p, q)) return 0;
          return p.ct.filter(function (c) { return c > q.min && c < q.max; }).length + (q.cs > p.min && q.cs < p.max ? 1 : 0);
        };
        for (var cambio = true, it2 = 0; cambio && it2 < 40; it2++) {
          cambio = false;
          for (j = 0; j + 1 < conPista.length; j++) {
            var p = conPista[j], q = conPista[j + 1];
            if (debajo(p, q) && !debajo(q, p)) continue;
            if ((debajo(q, p) && !debajo(p, q)) || costo(q, p) < costo(p, q)) { conPista[j] = q; conPista[j + 1] = p; cambio = true; }
          }
        }
        var niveles = 0;
        conPista.forEach(function (rd, q2) {
          var n = 0;
          for (var k = 0; k < q2; k++) if (solapan(conPista[k], rd)) n = Math.max(n, conPista[k].nivel + 1);
          rd.nivel = n; niveles = Math.max(niveles, n + 1);
        });
        var borde = (i === 0 && hayIn) || (i === nCapas - 2 && hayOut), conEtq = esEtq[i] || esEtq[i + 1];
        var base = (i === 0 && hayIn) ? padL[0] : (i === nCapas - 2 && hayOut) ? padL[1] : conEtq ? O.sepEtq : O.sepCapa;
        var margen = borde || conEtq ? 13 : O.margenPista;
        canales.push({ redes: redes, niveles: niveles, g: Math.max(base, niveles ? margen + O.airePunta + (niveles - 1) * O.sepPista : 0), margen: margen });
      }
      /* --- eje del flujo: bandas y canales --- */
      var l0 = hayIn ? 0 : padL[0], lCapa = [];
      for (i = 0; i < nCapas; i++) { lCapa.push(l0 + grosorCapa[i] / 2); l0 += grosorCapa[i] + (i + 1 < nCapas ? canales[i].g : 0); }
      var T = l0 + (hayOut ? 0 : padL[1]);
      orden.forEach(function (it) { it.l = lCapa[it.capa]; });
      for (i = 0; i + 1 < nCapas; i++) {
        var ch = canales[i], lBase = lCapa[i] + grosorCapa[i] / 2;
        ch.redes.forEach(function (rd) {
          var lp = rd.recta ? null : (ch.niveles === 1 ? lBase + Math.min(ch.g / 2, ch.g - O.airePunta) : lBase + ch.margen + rd.nivel * ((ch.g - ch.margen - O.airePunta) / Math.max(1, ch.niveles - 1)));
          rd.segs.forEach(function (s) {
            var c1 = s.de.c + off(s.de, s.tDe), c2 = s.a.c + off(s.a, s.tA), l1 = s.de.l + s.de.t / 2, l2 = s.a.l - s.a.t / 2;
            s.pts = Math.abs(c1 - c2) < 0.5 ? [[c1, l1], [c1, l2]] : [[c1, l1], [c1, lp], [c2, lp], [c2, l2]];
          });
        });
      }
      laterales.forEach(function (s) { s.pts = [[s.de.c, s.a.l], [s.a.c + (s.de.c < s.a.c ? -1 : 1) * s.a.b / 2, s.a.l]]; });
      /* --- caja del contenedor --- */
      var minC = Infinity, maxC = -Infinity, todos = segs.concat(laterales);
      orden.forEach(function (it) { var m = it.clase === "v" || it.clase.charAt(0) === "p" ? 9 : 0; minC = Math.min(minC, it.c - it.b / 2 - m); maxC = Math.max(maxC, it.c + it.b / 2 + m); });
      todos.forEach(function (s) { s.pts.forEach(function (p) { minC = Math.min(minC, p[0] - 9); maxC = Math.max(maxC, p[0] + 9); }); });
      if (!isFinite(minC)) { minC = 0; maxC = 0; }
      var izq = padC[0], der = padC[1];
      if (G) {
        var tw = G.med.tw, iw = G.med.iw;
        if (BT) {
          /* El título va a la izquierda de la primera arista que sale por arriba; la insignia «× N», a la derecha de la última. */
          var salen = orden.filter(function (it) { return it.clase === "po"; }).map(function (it) { return it.c; });
          if (salen.length && (tw || iw)) {
            var pri = Math.min.apply(null, salen), ult = Math.max.apply(null, salen);
            var faltaI = tw ? (tw + 12 + 10) - (pri - minC + izq) : 0, faltaD = iw ? (iw + 10 + 10) - (maxC - ult + der) : 0, falta = Math.max(0, faltaI, faltaD);
            izq += falta; der += falta;
          } else { var necesita = tw + iw + (tw && iw ? 14 : 0) + 24 - (maxC - minC + izq + der); if (necesita > 0) { izq += necesita / 2; der += necesita / 2; } }
        } else {
          var falta2 = tw + iw + (tw && iw ? 14 : 0) + 24 - T;
          if (falta2 > 0) {                                  // en horizontal el título va arriba: el grupo se alarga si no entra
            T += falta2;
            orden.forEach(function (it) { if (it.clase !== "pi") it.l += it.clase === "po" ? falta2 : falta2 / 2; });
            todos.forEach(function (s) { s.pts.forEach(function (p, q) { p[1] += (s.de.clase === "pi" && q === 0) ? 0 : (s.a.clase === "po" && q === s.pts.length - 1) ? falta2 : falta2 / 2; }); });
          }
        }
      }
      var dc = izq - minC, B = maxC - minC + izq + der;
      orden.forEach(function (it) { it.c += dc; });
      todos.forEach(function (s) { s.pts.forEach(function (p) { p[0] += dc; }); });
      var puertos = new Map();
      orden.forEach(function (it) { if (it.clase === "pi") puertos.set("i:" + it.id.slice(3), { c: it.c }); if (it.clase === "po") puertos.set("o:" + it.id.slice(3), { c: it.c }); });
      /* Cortes posibles (para envolver): fronteras entre capas que cruza una sola conexión. */
      var cortes = [];
      if (!K) for (i = 0; i + 1 < nCapas; i++) {
        var cruzan2 = segs.filter(function (s) { return s.de.capa <= i && s.a.capa > i; });
        if (cruzan2.length === 1 && cruzan2[0].c.Es.every(function (E) { return !E.inv && !E.propia; })) cortes.push({ l: lCapa[i] + grosorCapa[i] / 2 + canales[i].g / 2, c: cruzan2[0].c });
      }
      var out = { K: K, B: B, T: T, items: items, orden: orden, cs: cs, puertos: puertos, cortes: cortes };
      res.set(K, out);
      return out;
    }
    var raiz = disponer("");

    /* --- a coordenadas absolutas --- */
    var D = { nodos: new Map(), grupos: new Map(), aristas: new Map(), puertos: new Map(), term: new Map(), largo: raiz.T, ancho: raiz.B, cortes: raiz.cortes }, Ltot = raiz.T;
    res.forEach(function (r2) { r2.orden.forEach(function (it) { if (it.clase === "n" && it.term0) it.term0.forEach(function (c, t) { D.term.set(it.id + "|" + t, c); }); }); });
    res.forEach(function (r2, K) { if (K) r2.puertos.forEach(function (p, t) { D.puertos.set("g:" + K + "|" + t, r2.B ? p.c / r2.B : 0.5); }); });
    var fis = function (c, l) { return BT ? [c, Ltot - l] : [l, c]; };
    var origen = new Map([["", [0, 0]]]);
    var bajar = function (K) {
      var o = origen.get(K), rr2 = res.get(K);
      rr2.orden.forEach(function (it) {
        var c = o[0] + it.c, l = o[1] + it.l;
        if (it.clase === "n") { var p = fis(c, l); D.nodos.set(it.N.id, { x: p[0] - it.N.w / 2, y: p[1] - it.N.h / 2, w: it.N.w, h: it.N.h }); }
        else if (it.clase === "g") {
          var c0 = c - it.b / 2, l0g = l - it.t / 2, a = fis(c0, l0g), b = fis(c0 + it.b, l0g + it.t);
          D.grupos.set(it.id.slice(2), { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) });
          origen.set(it.id.slice(2), [c0, l0g]); bajar(it.id.slice(2));
        } else if (it.clase === "e") { var q = fis(c, l); it.E.cajaEtq = { x: q[0] - it.E.etq.w / 2, y: q[1] - it.E.etq.h / 2, w: it.E.etq.w, h: it.E.etq.h }; }
      });
    };
    bajar("");
    var tramoDe = new Map();                             // contenedor → arista → conexiones
    res.forEach(function (rr2, K) { var m = new Map(); rr2.cs.forEach(function (c) { c.Es.forEach(function (E) { asegurar(m, E.k, function () { return []; }).push(c); }); }); tramoDe.set(K, m); });
    L.forEach(function (E) {
      var pts = [];
      nivelesDe(M, E).forEach(function (K) {
        var o = origen.get(K), conxs = (tramoDe.get(K).get(E.k) || []).slice();
        conxs.sort(function (p, q) { return (p.de.charAt(0) === "e" ? 1 : 0) - (q.de.charAt(0) === "e" ? 1 : 0); });      // antes de la etiqueta, después de la etiqueta
        conxs.forEach(function (c) { c.segs.forEach(function (s) { s.pts.forEach(function (p) { pts.push(fis(o[0] + p[0], o[1] + p[1])); }); }); });
      });
      if (E.inv) pts.reverse();
      D.aristas.set(E.k, { puntos: pts, etiqueta: E.cajaEtq || null, red: E.red });
    });
    return D;
  }

  /* ============================================================ 7. geometría común */

  function limpiar(pts) {
    var out = [];
    pts.forEach(function (p) {
      var n = out.length;
      if (n && Math.abs(out[n - 1][0] - p[0]) < 0.25 && Math.abs(out[n - 1][1] - p[1]) < 0.25) return;
      if (n >= 2) {
        var a = out[n - 2], b = out[n - 1];
        if ((Math.abs(a[0] - b[0]) < 0.25 && Math.abs(b[0] - p[0]) < 0.25 && (b[1] - a[1]) * (p[1] - b[1]) >= 0) ||
            (Math.abs(a[1] - b[1]) < 0.25 && Math.abs(b[1] - p[1]) < 0.25 && (b[0] - a[0]) * (p[0] - b[0]) >= 0)) { out[n - 1] = p; return; }
      }
      out.push([p[0], p[1]]);
    });
    return out;
  }
  /* Quita los escalones pegados a un extremo corriendo ese extremo sobre el borde del nodo. Hasta 3 px se corre siempre; hasta
     16 px, solo si el extremo sigue a 8 px o más de la esquina (o.cajaFin / o.cajaIni) y a 11 px o más de las otras puntas del
     mismo nodo (o.libreFin / o.libreIni). El origen no se corre si la arista comparte tronco con otras (o.compartido). */
  function planchar(pts, o) {
    var n = pts.length, largo = function (a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]); };
    var vale = function (p, q, caja, libre, corto, fijo) {
      if (corto < 3.2) return true;
      if (!caja || fijo) return false;
      var vertical = Math.abs(p[0] - q[0]) < 0.5;
      if (vertical ? (p[0] < caja.x + 8 || p[0] > caja.x + caja.w - 8) : (p[1] < caja.y + 8 || p[1] > caja.y + caja.h - 8)) return false;
      return !libre || libre(p);
    };
    if (n >= 4) {
      var c1 = largo(pts[n - 2], pts[n - 3]), fin = [pts[n - 1][0] + pts[n - 3][0] - pts[n - 2][0], pts[n - 1][1] + pts[n - 3][1] - pts[n - 2][1]];
      if (c1 < 16 && vale(fin, pts[n - 3], o.cajaFin, o.libreFin, c1, o.fijoFin)) { pts = pts.slice(0, n - 2).concat([fin]); n = pts.length; }
    }
    if (!o.compartido && n >= 4) {
      var c0 = largo(pts[1], pts[2]), ini = [pts[0][0] + pts[2][0] - pts[1][0], pts[0][1] + pts[2][1] - pts[1][1]];
      if (c0 < 16 && vale(ini, pts[2], o.cajaIni, o.libreIni, c0, o.fijoIni)) pts = [ini].concat(pts.slice(2));
    }
    return pts;
  }
  function camino(p, r) {
    var d = "M" + R(p[0][0]) + "," + R(p[0][1]);
    for (var i = 1; i < p.length - 1; i++) {
      var a = p[i - 1], b = p[i], c = p[i + 1], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(r, l1 / 2, l2 / 2);
      if (q < 0.6) { d += "L" + R(b[0]) + "," + R(b[1]); continue; }
      d += "L" + R(b[0] + (a[0] - b[0]) / l1 * q) + "," + R(b[1] + (a[1] - b[1]) / l1 * q) + "Q" + R(b[0]) + "," + R(b[1]) + " " + R(b[0] + (c[0] - b[0]) / l2 * q) + "," + R(b[1] + (c[1] - b[1]) / l2 * q);
    }
    var z = p[p.length - 1];
    return d + "L" + R(z[0]) + "," + R(z[1]);
  }
  /* Cuánto se mete el contorno real respecto de su caja, en el punto donde toca una arista. */
  function hundido(contorno, w, h, lado, d) {
    var vertical = lado === "arriba" || lado === "abajo", a = vertical ? w / 2 : h / 2, b = vertical ? h / 2 : w / 2;
    d = Math.min(Math.abs(d), a);
    if (contorno === "circulo") { var r = Math.min(a, b); return d >= r ? b : (b - r) + r - Math.sqrt(r * r - d * d); }
    if (contorno === "capsula") { var rc = Math.min(w, h) / 2; if (vertical) { var e = d - (a - rc); return e <= 0 ? 0 : rc - Math.sqrt(Math.max(0, rc * rc - e * e)); } return rc - Math.sqrt(Math.max(0, rc * rc - d * d)); }
    if (contorno === "hex") { var i = Math.min(11, w / 4); if (vertical) { var e2 = d - (a - i); return e2 <= 0 ? 0 : e2 / i * b; } return d / a * i; }
    return 0;
  }
  /* contornoDe / contornoA: "rect" | "circulo" | "capsula" | "hex". */
  function ajustarExtremos(pts, cajaDe, contornoDe, cajaA, contornoA) {
    var fin = function (p, q, c, cont) {           // p = extremo, q = punto anterior
      if (!c || !cont || cont === "rect") return;
      var cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      if (Math.abs(p[0] - q[0]) < 0.5) { var h1 = hundido(cont, c.w, c.h, "arriba", p[0] - cx); p[1] += p[1] < cy ? h1 : -h1; }
      else if (Math.abs(p[1] - q[1]) < 0.5) { var h2 = hundido(cont, c.w, c.h, "izq", p[1] - cy); p[0] += p[0] < cx ? h2 : -h2; }
    };
    if (pts.length < 2) return;
    fin(pts[0], pts[1], cajaDe, contornoDe); fin(pts[pts.length - 1], pts[pts.length - 2], cajaA, contornoA);
  }
  /* Punto donde dos polilíneas que salen del mismo lugar se separan (o null si no comparten tronco o no se separan). */
  function bifurcacion(A, B) {
    if (Math.hypot(A[0][0] - B[0][0], A[0][1] - B[0][1]) > 0.6) return null;
    var k = 0;
    while (k + 1 < A.length && k + 1 < B.length && Math.hypot(A[k + 1][0] - B[k + 1][0], A[k + 1][1] - B[k + 1][1]) < 0.6) k++;
    if (k + 1 >= A.length || k + 1 >= B.length) return null;
    var P = A[k], a = A[k + 1], b = B[k + 1], da = [a[0] - P[0], a[1] - P[1]], db = [b[0] - P[0], b[1] - P[1]];
    var mismo = (Math.abs(da[0]) < 0.6 && Math.abs(db[0]) < 0.6 && da[1] * db[1] > 0) || (Math.abs(da[1]) < 0.6 && Math.abs(db[1]) < 0.6 && da[0] * db[0] > 0);
    if (mismo) return Math.hypot(da[0], da[1]) < Math.hypot(db[0], db[1]) ? a : b;
    return k > 0 ? P : null;
  }

  /* Laberinto ortogonal entre dos juegos de terminales, esquivando cajas. Cada terminal es [x, y, dx, dy]: un punto a «m» px
     del borde de su caja y el sentido en que se aleja de ella. «segs» (opcional): tramos ya trazados; correr encima de uno
     cuesta caro (así una realimentación no se dibuja sobre otra arista). Devuelve la polilínea de borde a borde, o null. */
  function laberinto(ta, tb, obst, m, segs, padIni) {
    var pad = padIni || 150, X0 = Infinity, X1 = -Infinity, Y0 = Infinity, Y1 = -Infinity;
    ta.concat(tb).forEach(function (t) { X0 = Math.min(X0, t[0]); X1 = Math.max(X1, t[0]); Y0 = Math.min(Y0, t[1]); Y1 = Math.max(Y1, t[1]); });
    X0 -= pad; X1 += pad; Y0 -= pad; Y1 += pad;
    var cerca = obst.filter(function (o) { return o.x < X1 && o.x + o.w > X0 && o.y < Y1 && o.y + o.h > Y0; });
    var xs = new Set(), ys = new Set();
    cerca.forEach(function (o) { xs.add(o.x - m); xs.add(o.x + o.w + m); ys.add(o.y - m); ys.add(o.y + o.h + m); });
    ta.concat(tb).forEach(function (t) { xs.add(t[0]); ys.add(t[1]); });
    xs = Array.from(xs).sort(function (p, q) { return p - q; }); ys = Array.from(ys).sort(function (p, q) { return p - q; });
    var dentro = function (x, y) { return cerca.some(function (o) { return x > o.x - m + 1 && x < o.x + o.w + m - 1 && y > o.y - m + 1 && y < o.y + o.h + m - 1; }); };
    var sv = (segs || []).filter(function (s) { return Math.max(s[0][0], s[1][0]) > X0 && Math.min(s[0][0], s[1][0]) < X1 && Math.max(s[0][1], s[1][1]) > Y0 && Math.min(s[0][1], s[1][1]) < Y1; });
    if (sv.length > 600) sv = [];
    var encima = function (x1, y1, x2, y2) {            // largo que este paso corre sobre (o pegado a) un tramo ya trazado
      var t = 0, hor = Math.abs(y1 - y2) < 0.5;
      sv.forEach(function (s) {
        var sh = Math.abs(s[0][1] - s[1][1]) < 0.5;
        if (sh !== hor) return;
        if (hor ? Math.abs(s[0][1] - y1) > 6 : Math.abs(s[0][0] - x1) > 6) return;
        var a0 = hor ? Math.min(x1, x2) : Math.min(y1, y2), a1 = hor ? Math.max(x1, x2) : Math.max(y1, y2), b0 = hor ? Math.min(s[0][0], s[1][0]) : Math.min(s[0][1], s[1][1]), b1 = hor ? Math.max(s[0][0], s[1][0]) : Math.max(s[0][1], s[1][1]);
        t += Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
      });
      return t;
    };
    var nx = xs.length, ny = ys.length, INF = 1e12, dist = new Map(), prev = new Map(), abiertos = [];
    var clave = function (i, j, d) { return (i * ny + j) * 4 + d; };
    var metas = new Map();
    tb.forEach(function (t, q) { if (!dentro(t[0], t[1])) metas.set(xs.indexOf(t[0]) * ny + ys.indexOf(t[1]), q); });
    ta.forEach(function (t, q) { if (dentro(t[0], t[1])) return; var i = xs.indexOf(t[0]), j = ys.indexOf(t[1]), d = t[2] ? (t[2] > 0 ? 0 : 1) : (t[3] > 0 ? 2 : 3); dist.set(clave(i, j, d), 0); abiertos.push([0, i, j, d]); prev.set(clave(i, j, d), -1 - q); });
    var DX = [1, -1, 0, 0], DY = [0, 0, 1, -1], fin = null;
    while (abiertos.length) {
      var bi = 0; for (var q2 = 1; q2 < abiertos.length; q2++) if (abiertos[q2][0] < abiertos[bi][0]) bi = q2;
      var cur = abiertos.splice(bi, 1)[0], ci = cur[1], cj = cur[2], cd = cur[3], ck = clave(ci, cj, cd);
      if (cur[0] > (dist.get(ck) === undefined ? INF : dist.get(ck))) continue;
      var meta = metas.get(ci * ny + cj);
      if (meta !== undefined) { var tm = tb[meta], dEntra = tm[2] ? (tm[2] > 0 ? 1 : 0) : (tm[3] > 0 ? 3 : 2); fin = [ck, meta, cur[0] + (cd === dEntra ? 0 : 18)]; break; }
      for (var d2 = 0; d2 < 4; d2++) {
        if ((d2 ^ 1) === cd) continue;
        var ni = ci + DX[d2], nj = cj + DY[d2];
        if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
        if (dentro((xs[ci] + xs[ni]) / 2, (ys[cj] + ys[nj]) / 2) || dentro(xs[ni], ys[nj])) continue;
        var costo = cur[0] + Math.abs(xs[ni] - xs[ci]) + Math.abs(ys[nj] - ys[cj]) + (d2 === cd ? 0 : 18) + (sv.length ? 3 * encima(xs[ci], ys[cj], xs[ni], ys[nj]) : 0), nk = clave(ni, nj, d2);
        if (costo < (dist.get(nk) === undefined ? INF : dist.get(nk))) { dist.set(nk, costo); prev.set(nk, ck); abiertos.push([costo, ni, nj, d2]); }
      }
    }
    if (!fin) return pad < 600 ? laberinto(ta, tb, obst, m, segs, pad * 3) : null;      // sin camino: se busca en un área más grande
    var pts = [], k2 = fin[0], tmeta = tb[fin[1]];
    pts.push([tmeta[0] - tmeta[2] * m, tmeta[1] - tmeta[3] * m]);
    while (k2 >= 0) { var cel = Math.floor(k2 / 4); pts.push([xs[Math.floor(cel / ny)], ys[cel % ny]]); k2 = prev.get(k2); }
    var tini = ta[-1 - k2]; pts.push([tini[0] - tini[2] * m, tini[1] - tini[3] * m]);
    return limpiar(pts.reverse());
  }
  /* Ruteo de lazos (EMA, pesos compartidos, aristas dentro de una fila): recta si se puede; si no, laberinto esquivando cajas. */
  function rutearLazo(a, b, obst) {
    var libreH = function (y, x1, x2) { return !obst.some(function (o) { return o !== a && o !== b && y > o.y - 3 && y < o.y + o.h + 3 && Math.max(x1, x2) > o.x && Math.min(x1, x2) < o.x + o.w; }); };
    var libreV = function (x, y1, y2) { return !obst.some(function (o) { return o !== a && o !== b && x > o.x - 3 && x < o.x + o.w + 3 && Math.max(y1, y2) > o.y && Math.min(y1, y2) < o.y + o.h; }); };
    var y1 = Math.max(a.y, b.y), y2 = Math.min(a.y + a.h, b.y + b.h), x1 = Math.max(a.x, b.x), x2 = Math.min(a.x + a.w, b.x + b.w);
    var pruebas = function (lo, hi) { var m = (lo + hi) / 2, out = [m]; for (var d = 5; m - d >= lo + 6; d += 5) { out.push(m - d); out.push(m + d); } return out; };
    if (y2 - y1 >= 8 && x2 <= x1) {
      var iz = a.x < b.x ? a : b, de = iz === a ? b : a, ys = pruebas(y1, y2);
      for (var q = 0; q < ys.length; q++) if (libreH(ys[q], iz.x + iz.w, de.x)) return iz === a ? [[iz.x + iz.w, ys[q]], [de.x, ys[q]]] : [[de.x, ys[q]], [iz.x + iz.w, ys[q]]];
    }
    if (x2 - x1 >= 8 && y2 <= y1) {
      var ar = a.y < b.y ? a : b, ab = ar === a ? b : a, xs0 = pruebas(x1, x2);
      for (var q3 = 0; q3 < xs0.length; q3++) if (libreV(xs0[q3], ar.y + ar.h, ab.y)) return ar === a ? [[xs0[q3], ar.y + ar.h], [xs0[q3], ab.y]] : [[xs0[q3], ab.y], [xs0[q3], ar.y + ar.h]];
    }
    var m = 11, term = function (c) { return [[c.x + c.w / 2, c.y - m, 0, -1], [c.x + c.w / 2, c.y + c.h + m, 0, 1], [c.x - m, c.y + c.h / 2, -1, 0], [c.x + c.w + m, c.y + c.h / 2, 1, 0]]; };
    return laberinto(term(a), term(b), obst.concat(obst.indexOf(a) < 0 ? [a] : [], obst.indexOf(b) < 0 ? [b] : []), m) || [[a.x + a.w / 2, a.y + a.h / 2], [b.x + b.w / 2, b.y + b.h / 2]];
  }
  /* Ruteo de una realimentación (cierra un ciclo, o va de un nodo a sí mismo): sale por la cara de salida del origen, rodea por
     un costado y entra por la cara de entrada del destino. Así no se confunde con una conexión hacia adelante. */
  /* «usados»: puntos donde ya tocan otras aristas; los terminales se eligen a 11 px o más de ellos (puntas que se puedan contar). */
  function rutearRetro(a, b, obst, BT, segs, usados) {
    var m = 12;
    var ofs = function (c) {
      var mitad = (BT ? c.w : c.h) / 2 - 7, out = [];
      [1, -1, 0.5, -0.5, 0.75, -0.75, 0.25, -0.25, 0].forEach(function (f) { var o = Math.max(-mitad, Math.min(mitad, f * Math.max(11, mitad))); if (out.indexOf(o) < 0) out.push(o); });
      return out;
    };
    var libres = function (c, cara, gen) {
      var y0 = cara === "sal" ? (BT ? c.y : c.x + c.w) : (BT ? c.y + c.h : c.x);
      var ts = ofs(c).map(gen).filter(function (t) {
        var px = BT ? t[0] : y0, py = BT ? y0 : t[1];
        return !(usados || []).some(function (u) { return Math.hypot(u[0] - px, u[1] - py) < 11; });
      });
      return (ts.length ? ts : [gen(ofs(c)[0])]).slice(0, 3);
    };
    var sal = libres(a, "sal", function (o) { return BT ? [a.x + a.w / 2 + o, a.y - m, 0, -1] : [a.x + a.w + m, a.y + a.h / 2 + o, 1, 0]; });
    var ent = libres(b, "ent", function (o) { return BT ? [b.x + b.w / 2 + o, b.y + b.h + m, 0, 1] : [b.x - m, b.y + b.h / 2 + o, -1, 0]; });
    var cam = laberinto(sal, ent, obst, m, segs) || laberinto(sal.map(function (t) { return [t[0] - t[2] * 6, t[1] - t[3] * 6, t[2], t[3]]; }), ent.map(function (t) { return [t[0] - t[2] * 6, t[1] - t[3] * 6, t[2], t[3]]; }), obst, 6, segs);
    if (cam) return cam;
    /* último recurso: rodear todo el dibujo por el costado (cruza aristas, pero ninguna caja) */
    var s0 = sal[0], e0 = ent[0], lado = Infinity;
    obst.forEach(function (o) { lado = Math.min(lado, BT ? o.x : o.y); });
    lado -= 24;
    return BT ? [[s0[0], a.y], [s0[0], s0[1]], [lado, s0[1]], [lado, e0[1]], [e0[0], e0[1]], [e0[0], b.y + b.h]]
              : [[a.x + a.w, s0[1]], [s0[0], s0[1]], [s0[0], lado], [e0[0], lado], [e0[0], e0[1]], [b.x, e0[1]]];
  }
  function desplazar(pts, d) {
    var out = [];
    for (var i = 0; i < pts.length; i++) {
      var ox = 0, oy = 0, n = 0;
      [[i - 1, i], [i, i + 1]].forEach(function (s) {
        if (s[0] < 0 || s[1] >= pts.length) return;
        var a = pts[s[0]], b = pts[s[1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        ox += -(b[1] - a[1]) / l * d; oy += (b[0] - a[0]) / l * d; n++;
      });
      var ort = n === 2 && Math.abs(ox) > 0.01 && Math.abs(oy) > 0.01;
      out.push([pts[i][0] + (ort || n === 1 ? ox : ox / n), pts[i][1] + (ort || n === 1 ? oy : oy / n)]);
    }
    return out;
  }
  var toca = function (a, b, m) { m = m || 0; return a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m; };
  function segmentoTocaCaja(p, q, c, m) {
    var x1 = Math.min(p[0], q[0]) - m, x2 = Math.max(p[0], q[0]) + m, y1 = Math.min(p[1], q[1]) - m, y2 = Math.max(p[1], q[1]) + m;
    return x1 < c.x + c.w && x2 > c.x && y1 < c.y + c.h && y2 > c.y;
  }
  var largoDe = function (pts) { var t = 0; for (var i = 0; i + 1 < pts.length; i++) t += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); return t; };
  /* ============================================================ 8. dibujo */

  var CSS = ".bpg text{user-select:none}.bpg-nodo{outline:none}.bpg-nodo .bpg-foco{opacity:0}.bpg-nodo:focus-visible .bpg-foco{opacity:1}" +
    ".bpg-nodo[data-activo]{cursor:pointer}.bpg-nodo[data-activo]:hover .bpg-foco{opacity:.4}.bpg [data-fase]{transition:opacity .25s}" +
    ".bpg [data-oculto]{opacity:0;pointer-events:none}.bpg .bpg-ley-item[data-oculto]{display:none}.bpg [data-tenue]{opacity:.22}";

  /* airePunta: lo que queda libre entre una pista (donde una red dobla o se bifurca) y la capa siguiente: punta + aire. */
  var OPC = { sepNodo: 26, sepCapa: 30, sepEtq: 16, sepArista: 12, sepAristaNodo: 16, sepPuerto: 14, sepPista: 10, margenPista: 15, airePunta: 22, margen: 14 };

  /* Cartel en lugar del dibujo cuando el spec no se puede dibujar (así el error se ve en la página). */
  function cartel(svg, texto) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.classList.add("bpg");
    var f = FU.sub, w = Math.max(240, medirTexto(texto, f) + 40);
    svg.setAttribute("viewBox", "0 0 " + w + " 56"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", texto);
    svg.setAttribute("width", w); svg.setAttribute("height", 56); svg.style.width = w + "px"; svg.style.height = "56px";
    el("rect", { x: 1, y: 1, width: w - 2, height: 54, rx: 8, fill: "none", stroke: "#B0125F", "stroke-width": 1.5, "stroke-dasharray": "5 4" }, svg);
    el("text", { x: w / 2, y: 33, "text-anchor": "middle", "font-size": f.px, "font-family": f.fam, fill: "#B0125F", text: texto }, svg);
  }

  /* Elige dónde cortar un grafo que es una tira larga: en fronteras que cruza una sola conexión, para que cada tramo mida
     como mucho «largoMax» sobre el eje del flujo. Devuelve las conexiones a cortar, en orden. */
  function elegirCortes(guia, largoMax) {
    var cs = (guia.cortes || []).slice().sort(function (a, b) { return a.l - b.l; }), out = [], ini = 0, usados = new Set();
    if (!(largoMax > 0) || guia.largo <= largoMax) return out;
    var n = Math.ceil(guia.largo / largoMax), ideal = guia.largo / n;
    for (var q = 1; q < n; q++) {
      /* el corte más cercano al ideal que no deje un tramo más largo que el máximo (si no hay, el más cercano) */
      var obj = ini + ideal, cand = cs.filter(function (c) { return c.l > ini + 60 && !usados.has(c.c); }), dentro = cand.filter(function (c) { return c.l - ini <= largoMax; });
      var lista = dentro.length ? dentro : cand.slice(0, 1);
      if (!lista.length) break;
      var mejor = lista.reduce(function (m, c) { return Math.abs(c.l - obj) < Math.abs(m.l - obj) ? c : m; }, lista[0]);
      if (guia.largo - mejor.l < 60) break;
      out.push(mejor); usados.add(mejor.c); ini = mejor.l;
      if (guia.largo - ini <= largoMax) break;
    }
    return out;
  }
  /* Spec con las conexiones cortadas: cada corte es un par de conectores con la misma letra (uno cierra una columna, el otro
     abre la siguiente). El motor ya ubica lado a lado las partes que quedan sueltas. */
  function cortarSpec(spec, M, cortes) {
    var sp = Object.assign({}, spec, { nodos: spec.nodos.slice(), aristas: (spec.aristas || []).slice() }), quitar = new Set();
    cortes.forEach(function (ct, q) {
      var letra = String.fromCharCode(65 + (q % 26)) + (q >= 26 ? Math.floor(q / 26) : ""), Es = ct.c.Es, A0 = Es[0].A;
      var fase = Es.map(function (E) { return E.A.fase; }).sort(function (a, b) { return M.idxFase(a) - M.idxFase(b); })[0];
      var ida = "__corte" + q + "a", idb = "__corte" + q + "b", nota = "El grafo sigue en el conector " + letra + " de la columna siguiente.";
      sp.nodos.push({ id: ida, tipo: "conector", label: letra, fase: fase, nota: nota }, { id: idb, tipo: "conector", label: letra, fase: fase, nota: "Viene del conector " + letra + " de la columna anterior." });
      sp.aristas.push({ de: A0.de, a: ida, estilo: A0.estilo, fase: fase, nuevo: Es.every(function (E) { return E.A.nuevo === A0.nuevo; }) ? A0.nuevo : null });
      Es.forEach(function (E) { quitar.add(E.A.i); sp.aristas.push(Object.assign({}, E.A.spec, { de: idb })); });
    });
    sp.aristas = sp.aristas.filter(function (a, i) { return !quitar.has(i); });
    return sp;
  }

  BP.render = function (svg, spec, opts) {
    opts = opts || {};
    var t0 = ahora(), avisos = [];
    return Promise.resolve().then(function () {
      var nota = typeof opts.notacion === "object" && opts.notacion ? opts.notacion : (BP.notaciones[opts.notacion] || BP.notaciones.tipada);
      if (opts.notacion && typeof opts.notacion === "string" && !BP.notaciones[opts.notacion]) avisos.push("notación «" + opts.notacion + "» desconocida: se usó «tipada»");
      /* la notación puede reescribir el grafo antes de medir (fundir un operador con su salida, sacar los parámetros aparte…) */
      if (nota.transformar && spec && Array.isArray(spec.nodos)) {
        try { spec = nota.transformar(JSON.parse(JSON.stringify(spec)), { TIPOS: BP.TIPOS, ESTILOS: BP.ESTILOS }) || spec; }
        catch (e) { avisos.push("notación " + nota.nombre + ": transformar falló (" + (e && e.message || e) + ")"); }
      }
      var val = BP.validar(spec);
      if (val.errores.length && (!spec || !Array.isArray(spec.nodos) || !spec.nodos.length)) { cartel(svg, "Grafo sin nodos: no hay nada que dibujar"); throw new Error("BPGrafo: " + val.errores.join("; ")); }
      val.errores.concat(val.avisos).forEach(function (a) { avisos.push(a); });
      var O = Object.assign({}, OPC, nota.espaciado || {}, opts.espaciado || {}, { elk: opts.elk });
      var dirPedida = spec.direccion === "izquierda-derecha" ? "LR" : "BT", env = opts.envolver;
      var largoMax = function (dir) { return typeof env === "number" ? env : env ? (dir === "LR" ? env.ancho : env.alto) || 0 : 0; };
      /* Un plan: modelo + aristas de disposición + disposición propia (que además sirve de guía a ELK). Si la tira es más
         larga que «largo», se corta en columnas (o en filas, si el grafo es horizontal). */
      var plan = function (dir, largo) {
        var av = [], M = construirModelo(spec, nota, av, dir), L = aristasDeDisposicion(M, av), guia = disponerPropio(M, L, O), cortes = largo ? elegirCortes(guia, largo) : [];
        if (cortes.length) {
          var av2 = [], sp2 = cortarSpec(spec, M, cortes);
          M = construirModelo(sp2, nota, av2, dir); L = aristasDeDisposicion(M, av2); guia = disponerPropio(M, L, O); av = av2;
          M.columnas = cortes.length + 1;
        }
        return { M: M, L: L, guia: guia, avisos: av };
      };
      var t1 = ahora();                                  // «disponer» incluye el modelo y la disposición propia (que también guía a ELK)
      var P = plan(dirPedida, largoMax(dirPedida));
      if (opts.anchoMax > 0 && P.M.dir === "LR" && P.guia.largo + 2 * OPC.margen > opts.anchoMax) {
        /* no entra a lo ancho: primero se intenta en filas; si ni así, el grafo pasa a vertical */
        var P2 = P.M.columnas ? null : plan("LR", opts.anchoMax - 2 * OPC.margen);
        if (P2 && P2.M.columnas && P2.guia.largo + 2 * OPC.margen <= opts.anchoMax) { P = P2; P.avisos.push("no entraba en " + opts.anchoMax + " px de ancho: se partió en " + P.M.columnas + " filas"); }
        else { P = plan("BT", largoMax("BT")); P.avisos.push("no entraba en " + opts.anchoMax + " px de ancho: se dibujó de abajo hacia arriba"); }
      }
      var M = P.M, L = P.L;
      P.avisos.forEach(function (a) { avisos.push(a); });
      /* ELK bloquea la página mientras calcula: con «auto» se usa hasta 100 nodos; motor: "elk" lo pide siempre. */
      var quiereElk = opts.motor !== "propio" && !!global.ELK && (opts.motor === "elk" || M.nodos.length <= (opts.maxNodosElk || 100));
      var propia = function () { var D = P.guia; D.motor = "propio"; return D; };
      var paso;
      if (quiereElk) {
        var tope = opts.topeElk || 3000 + 5 * M.nodos.length, reloj = null;
        paso = Promise.race([
          Promise.resolve().then(function () { return disponerELK(M, L, O, P.guia); }),
          new Promise(function (_, no) { reloj = setTimeout(function () { no(new Error("tardó más de " + tope + " ms")); }, tope); })
        ]).then(function (D) { clearTimeout(reloj); D.motor = "elk"; return D; }, function (e) {
          clearTimeout(reloj);
          avisos.push("ELK falló (" + (e && e.message || e) + "): se usó la disposición propia");
          /* la guía pudo quedar tocada por ELK (comparten las aristas): se rehace */
          P.guia = disponerPropio(M, L, O); return propia();
        });
      } else paso = Promise.resolve().then(propia);
      return paso.then(function (D) {
        var t2 = ahora(), out = pintar(svg, M, L, D, nota, opts, avisos, spec);
        out.motor = D.motor; out.ms = { medir: R(t1 - t0), disponer: R(t2 - t1), dibujar: R(ahora() - t2), total: R(ahora() - t0) }; out.avisos = avisos;
        out.direccion = M.dir === "LR" ? "izquierda-derecha" : "abajo-arriba"; out.columnas = M.columnas || 1;
        if (avisos.length && global.console && opts.silencio !== true) console.warn("BPGrafo:", avisos.join(" | "));
        return out;
      });
    });
  };


  var lbl = function (x) { return textoPlano(Array.isArray(x) ? x.join(" ") : x); };
  var contornoDe = function (N) { return N ? (N.med && N.med.contorno) || N.def.contorno || "rect" : "rect"; };
  var nTema = 0;

  /* Punto sobre una polilínea a «s» px del final, con su dirección y el tramo en que cae. */
  function puntoDesdeFin(pts, s) {
    for (var i = pts.length - 1; i > 0; i--) {
      var a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (s <= l || i === 1) {
        var t = Math.max(0, l - s), ux = (b[0] - a[0]) / (l || 1), uy = (b[1] - a[1]) / (l || 1);
        return { p: [a[0] + ux * t, a[1] + uy * t], u: [ux, uy], dA: t, dB: l - t };
      }
      s -= l;
    }
    return null;
  }
  /* Lugar para una marca sobre la arista (barrera, cuadro de retardo): lejos de las esquinas y fuera de la píldora.
     «ideal»: a cuántos px del final se la quiere (Infinity = en el medio). */
  function lugarMarca(pts, ideal, cajas) {
    var total = largoDe(pts), cand = [];
    if (total < 6) return null;
    for (var s = 12; s <= total - 8; s += 2) cand.push(s);
    var obj = isFinite(ideal) ? Math.min(ideal, total / 2) : total / 2;
    cand.sort(function (a, b) { return Math.abs(a - obj) - Math.abs(b - obj); });
    for (var q = 0; q < cand.length; q++) {
      var m = puntoDesdeFin(pts, cand[q]);
      if (!m || m.dA < 7 || m.dB < 7) continue;
      if ((cajas || []).some(function (c) { return m.p[0] > c.x - 9 && m.p[0] < c.x + c.w + 9 && m.p[1] > c.y - 9 && m.p[1] < c.y + c.h + 9; })) continue;
      return m;
    }
    return puntoDesdeFin(pts, Math.min(17, total / 2));
  }
  /* Trazo por defecto de una arista: línea (o doble línea), punta y marcas. */
  function trazarArista(g, pts, def, color, nota, pild) {
    var n = pts.length, fin = pts[n - 1], ant = pts[n - 2], lu = Math.hypot(fin[0] - ant[0], fin[1] - ant[1]) || 1, ux = (fin[0] - ant[0]) / lu, uy = (fin[1] - ant[1]) / lu;
    var punta = def.punta, largo = 8.5, medio = 4.2, cam = nota.camino || camino;
    var linea = pts.map(function (p) { return [p[0], p[1]]; });
    if (punta === "llena" || punta === "hueca") linea[n - 1] = [fin[0] - ux * Math.min(largo - (punta === "llena" ? 1 : 0), lu - 0.5), fin[1] - uy * Math.min(largo - (punta === "llena" ? 1 : 0), lu - 0.5)];
    var trazo = { fill: "none", stroke: color, "stroke-width": def.ancho, "stroke-dasharray": def.guion || null, "stroke-linecap": def.redonda ? "round" : "butt", "stroke-linejoin": "round" };
    if (def.doble) [1.7, -1.7].forEach(function (d) { el("path", Object.assign({ d: cam(desplazar(linea, d), 5) }, trazo), g); });
    else el("path", Object.assign({ d: cam(linea, 6) }, trazo), g);
    var tri = function (x, y) { return [[x, y], [x - ux * largo - uy * medio, y - uy * largo + ux * medio], [x - ux * largo + uy * medio, y - uy * largo - ux * medio]]; };
    var chevron = function (x, y) { return "M" + R(x - ux * largo - uy * medio) + "," + R(y - uy * largo + ux * medio) + "L" + R(x) + "," + R(y) + "L" + R(x - ux * largo + uy * medio) + "," + R(y - uy * largo - ux * medio); };
    if (punta === "llena") el("path", { "class": "bpg-punta", d: poli(tri(fin[0], fin[1])), fill: color }, g);
    if (punta === "hueca") el("path", { "class": "bpg-punta", d: poli(tri(fin[0], fin[1])), fill: V("fondo"), stroke: color, "stroke-width": 1.4, "stroke-linejoin": "round" }, g);
    if (punta === "abierta" || punta === "doble") el("path", { "class": "bpg-punta", d: chevron(fin[0], fin[1]) + (punta === "doble" ? chevron(fin[0] - ux * 5, fin[1] - uy * 5) : ""), fill: "none", stroke: color, "stroke-width": 1.4, "stroke-linecap": "round", "stroke-linejoin": "round" }, g);
    if (def.sentido === "lazo" && punta) {
      /* anillo de inicio, corrido 4 px sobre la línea para que no quede bajo el borde */
      var v0 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]], l0 = Math.hypot(v0[0], v0[1]) || 1;
      el("circle", { cx: R(pts[0][0] + v0[0] / l0 * 4), cy: R(pts[0][1] + v0[1] / l0 * 4), r: 2.6, fill: V("fondo"), stroke: color, "stroke-width": 1.3 }, g);
    }
    var cajas = pild ? [pild] : [];
    if (def.marca === "barrera") {
      /* dos rayitas que cortan la arista: por acá no vuelve el gradiente */
      var mb = lugarMarca(pts, 17, cajas);
      if (mb) [-2, 2].forEach(function (o) { var cx = mb.p[0] - mb.u[0] * o, cy = mb.p[1] - mb.u[1] * o; el("path", { "class": "bpg-barrera", d: "M" + R(cx - mb.u[1] * 5.5) + "," + R(cy + mb.u[0] * 5.5) + "L" + R(cx + mb.u[1] * 5.5) + "," + R(cy - mb.u[0] * 5.5), stroke: color, "stroke-width": 1.5, "stroke-linecap": "round" }, g); });
    }
    if (def.marca === "cuadro") {
      /* retardo: cuadradito lleno sobre la línea (un paso de tiempo), como en los diagramas de circuito de las RNN */
      var mc = lugarMarca(pts, Infinity, cajas);
      if (mc) el("rect", { "class": "bpg-retardo", x: R(mc.p[0] - 4.5), y: R(mc.p[1] - 4.5), width: 9, height: 9, rx: 1, fill: color }, g);
    }
  }

  function pintar(svg, M, L, D, nota, opts, avisos) {
    var ctx = M.ctx, nF = M.fases.length, idx = M.idxFase;
    var porK = new Map(); L.forEach(function (E) { porK.set(E.k, E); });
    var cajaExt = function (id, esG) { return esG ? D.grupos.get(id) : D.nodos.get(id); };
    var contExt = function (id, esG) { return esG ? "rect" : contornoDe(M.porId.get(id)); };

    /* --- aristas de la disposición: polilíneas limpias, escalones planchados, extremos sobre el contorno real --- */
    var cuantas = new Map(), extremos = new Map();
    D.aristas.forEach(function (da, k) {
      cuantas.set(da.red, (cuantas.get(da.red) || 0) + 1);
      var A = M.aristas[k]; if (da.puntos.length < 2) return;
      asegurar(extremos, A.de, function () { return []; }).push({ p: da.puntos[0], k: k, red: da.red });
      asegurar(extremos, A.a, function () { return []; }).push({ p: da.puntos[da.puntos.length - 1], k: k, red: da.red });
    });
    var libreEn = function (id, k, red) { return function (p) { return !(extremos.get(id) || []).some(function (e) { return e.k !== k && e.red !== red && Math.hypot(e.p[0] - p[0], e.p[1] - p[1]) < 11; }); }; };
    D.aristas.forEach(function (da, k) {
      var A = M.aristas[k], E = porK.get(k), inv = !!(E && E.inv), pl = limpiar(da.puntos);
      if (pl.length < 2) { da.puntos = pl; return; }
      if (inv) pl.reverse();                                  // del origen de la red (u) a su destino (v)
      var u = inv ? A.a : A.de, v = inv ? A.de : A.a;
      pl = limpiar(planchar(pl, { compartido: cuantas.get(da.red) > 1, cajaIni: D.nodos.get(u), cajaFin: D.nodos.get(v), libreIni: libreEn(u, k, da.red), libreFin: libreEn(v, k, da.red), fijoFin: !!(E && E.lateral) }));
      if (inv) pl.reverse();
      da.puntos = pl;
      ajustarExtremos(da.puntos, D.nodos.get(A.de), contExt(A.de), D.nodos.get(A.a), contExt(A.a));
    });

    /* --- lazos (EMA, pesos compartidos, aristas dentro de una fila) y realimentaciones: se trazan sobre la disposición --- */
    var obst = []; D.nodos.forEach(function (c) { obst.push(c); });
    var cajasEtq = []; D.aristas.forEach(function (da) { if (da.etiqueta) cajasEtq.push(da.etiqueta); });
    M.grupos.forEach(function (G) { var c = D.grupos.get(G.id); if (c && G.med.tw) cajasEtq.push({ x: c.x + 10, y: c.y + 6, w: G.med.tw + 4, h: 20 }); if (c && G.med.iw) cajasEtq.push({ x: c.x + c.w - 10 - G.med.iw, y: c.y + 6, w: G.med.iw, h: 20 }); });
    var tramosHechos = function () { var s = []; D.aristas.forEach(function (da) { for (var i = 0; i + 1 < da.puntos.length; i++) s.push([da.puntos[i], da.puntos[i + 1]]); }); return s; };
    /* Píldora de un lazo o de una realimentación: sobre su tramo más largo si deja 28 px de línea visible a cada lado; si no,
       pegada a un costado de ese tramo. */
    var ponerPildora = function (A, pts, a, b) {
      var mejor = -1, lm = 0;
      for (var i = 0; i + 1 < pts.length; i++) { var l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (l > lm) { lm = l; mejor = i; } }
      if (mejor < 0) return null;
      var p = pts[mejor], q = pts[mejor + 1], horiz = Math.abs(p[1] - q[1]) < 0.5, mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, w = A.med.w, h = A.med.h;
      var libre = function (c) {
        if (obst.concat(cajasEtq).some(function (o) { return toca(o, c, 3); })) return false;
        var choca = false;
        D.aristas.forEach(function (da) { if (da === D.aristas.get(A.k)) return; for (var j = 0; j + 1 < da.puntos.length; j++) if (segmentoTocaCaja(da.puntos[j], da.puntos[j + 1], c, 2)) choca = true; });
        for (var j = 0; j + 1 < pts.length; j++) if (j !== mejor && segmentoTocaCaja(pts[j], pts[j + 1], c, 2)) choca = true;
        return !choca;
      };
      var cand = [], hz = D.huecos && D.huecos.get(A.k);
      if (hz) {                                  // hueco reservado por ELK: la píldora va en su centro, sobre la línea
        var cx = hz.x + hz.w / 2, cy = hz.y + hz.h / 2;
        for (var t = 0; t + 1 < pts.length; t++) { var P0 = pts[t], P1 = pts[t + 1];
          if (Math.abs(P0[1] - P1[1]) < 0.5 && cx > Math.min(P0[0], P1[0]) + w / 2 + 27 && cx < Math.max(P0[0], P1[0]) - w / 2 - 27) cand.push({ x: cx - w / 2, y: P0[1] - h / 2, w: w, h: h });
          if (Math.abs(P0[0] - P1[0]) < 0.5 && cy > Math.min(P0[1], P1[1]) + h / 2 + 27 && cy < Math.max(P0[1], P1[1]) - h / 2 - 27) cand.push({ x: P0[0] - w / 2, y: cy - h / 2, w: w, h: h });
        }
      }
      if (horiz ? lm >= w + 56 : lm >= h + 56) cand.push({ x: mx - w / 2, y: my - h / 2, w: w, h: h });
      var alto = Math.max(a.h, b.h) / 2 + h / 2 + 7, ancho = Math.max(a.w, b.w) / 2 + w / 2 + 7;
      if (horiz) cand.push({ x: mx - w / 2, y: my - h - 5, w: w, h: h }, { x: mx - w / 2, y: my + 5, w: w, h: h }, { x: mx - w / 2, y: my - alto - h / 2, w: w, h: h }, { x: mx - w / 2, y: my + alto - h / 2, w: w, h: h });
      else cand.push({ x: mx + 6, y: my - h / 2, w: w, h: h }, { x: mx - w - 6, y: my - h / 2, w: w, h: h }, { x: mx - ancho - w / 2, y: my - h / 2, w: w, h: h });
      for (var ci = 0; ci < cand.length; ci++) if (libre(cand[ci])) { cajasEtq.push(cand[ci]); return cand[ci]; }
      avisos.push("arista " + M.rotulo(A.de, A.gDe) + " ↔ " + M.rotulo(A.a, A.gA) + ": la etiqueta «" + textoPlano(A.label || A.forma || A.nombre) + "» no entra y se omitió");
      return null;
    };
    M.lazos.forEach(function (A) {
      var a = cajaExt(A.de, A.gDe), b = cajaExt(A.a, A.gA); if (!a || !b) return;
      var pts = rutearLazo(a, b, obst.concat(cajasEtq));
      ajustarExtremos(pts, a, contExt(A.de, A.gDe), b, contExt(A.a, A.gA));
      D.aristas.set(A.k, { puntos: pts, etiqueta: null, red: "z:" + A.k });
      D.aristas.get(A.k).etiqueta = A.med ? ponerPildora(A, pts, a, b) : null;
    });
    M.retros.forEach(function (A) {
      var a = D.nodos.get(A.de), b = D.nodos.get(A.a); if (!a || !b) return;
      var usados = []; D.aristas.forEach(function (da) { if (da.puntos.length) usados.push(da.puntos[0], da.puntos[da.puntos.length - 1]); });
      var pts = rutearRetro(a, b, obst.concat(cajasEtq), M.dir === "BT", tramosHechos(), usados);
      if (!pts) { avisos.push("realimentación " + A.de + " → " + A.a + ": no encontré camino libre, va recta"); pts = [[a.x + a.w / 2, a.y + a.h / 2], [b.x + b.w / 2, b.y + b.h / 2]]; }
      ajustarExtremos(pts, a, contExt(A.de), b, contExt(A.a));
      D.aristas.set(A.k, { puntos: pts, etiqueta: null, red: "r:" + A.k });
      D.aristas.get(A.k).etiqueta = A.med ? ponerPildora(A, pts, a, b) : null;
    });

    /* --- uniones (donde una red se bifurca) y puentes de fase: se calculan antes de la leyenda --- */
    var uniones = [];
    (function () {
      var porRed = new Map();
      M.aristas.forEach(function (A) {
        var da = D.aristas.get(A.k), E = porK.get(A.k); if (!da || da.puntos.length < 2 || !E) return;
        asegurar(porRed, da.red, function () { return []; }).push({ pts: E.inv ? da.puntos.slice().reverse() : da.puntos, A: A });
      });
      porRed.forEach(function (lst) {
        var vistos = new Map();
        for (var i = 0; i < lst.length; i++) for (var j = i + 1; j < lst.length; j++) {
          var p = bifurcacion(lst[i].pts, lst[j].pts); if (!p) continue;
          var key = Math.round(p[0]) + "," + Math.round(p[1]), u = vistos.get(key);
          if (!u) { u = { p: [p[0], p[1]], As: [] }; vistos.set(key, u); uniones.push(u); }
          [lst[i].A, lst[j].A].forEach(function (A) { if (u.As.indexOf(A) < 0) u.As.push(A); });
        }
      });
    })();
    /* Puentes: en una fase en que una pieza intermedia todavía no aparece (o ya se fue), sus vecinos visibles se unen con una
       línea provisional que pasa por donde va a estar. Si no, el grafo temprano queda cortado. */
    var puentes = [];
    var visible = function (x, f) { return idx(x.fase) <= f && f <= x.hastaN; };
    if (nF > 1) (function () {
      var datos = M.aristas.filter(function (A) { return ESTILOS_DATO[A.estilo] && !A.lazo && !A.gDe && !A.gA && D.aristas.has(A.k) && D.aristas.get(A.k).puntos.length > 1; });
      var salen = new Map(); datos.forEach(function (A) { asegurar(salen, A.de, function () { return []; }).push(A); });
      var porClave = new Map();
      for (var f = 0; f < nF; f++) {
        datos.forEach(function (A0) {
          var u = M.porId.get(A0.de); if (!visible(u, f) || visible(M.porId.get(A0.a), f)) return;
          var andar = function (cam, id, prof) {
            if (prof > 6) return;
            (salen.get(id) || []).forEach(function (A) {
              if (cam.indexOf(A) >= 0) return;
              var v = M.porId.get(A.a), c2 = cam.concat([A]);
              if (visible(v, f)) {
                if (A.a === A0.de) return;
                var directa = datos.some(function (X) { return X.de === A0.de && X.a === A.a && visible(X, f) && visible(M.porId.get(X.de), f) && visible(v, f); });
                if (directa) return;
                var key = c2.map(function (X) { return X.k; }).join(">");
                asegurar(porClave, key, function () { return { As: c2, fases: [] }; }).fases.push(f);
              } else andar(c2, A.a, prof + 1);
            });
          };
          andar([A0], A0.a, 0);
        });
      }
      porClave.forEach(function (pz) { puentes.push(pz); });
    })();

    /* --- caja total y traslado al origen --- */
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    var abarcar = function (c, m) { m = m || 0; x0 = Math.min(x0, c.x - m); y0 = Math.min(y0, c.y - m); x1 = Math.max(x1, c.x + c.w + m); y1 = Math.max(y1, c.y + c.h + m); };
    D.nodos.forEach(function (c, id) { var N = M.porId.get(id); abarcar(c, N.zoom || N.desconocido || N.copias ? 9 : 1); }); D.grupos.forEach(function (c) { abarcar(c, 1); });
    D.aristas.forEach(function (da) { da.puntos.forEach(function (p) { abarcar({ x: p[0], y: p[1], w: 0, h: 0 }, 5); }); if (da.etiqueta) abarcar(da.etiqueta, 1); });
    var mar = opts.margen === undefined ? OPC.margen : opts.margen, ley = null, anchoUtil = x1 - x0;
    if (opts.leyenda !== false) {
      ley = armarLeyenda(M, nota, ctx, Math.max(anchoUtil, opts.anchoMinLeyenda || 440), { uniones: uniones, puentes: puentes, D: D });
      if (ley) anchoUtil = Math.max(anchoUtil, ley.w);
    }
    var dx = mar - x0 + (anchoUtil - (x1 - x0)) / 2, dy = mar - y0;
    var mover = function (c) { c.x += dx; c.y += dy; };
    D.nodos.forEach(mover); D.grupos.forEach(mover);
    D.aristas.forEach(function (da) { da.puntos.forEach(function (p) { p[0] += dx; p[1] += dy; }); if (da.etiqueta) mover(da.etiqueta); });
    uniones.forEach(function (u) { u.p[0] += dx; u.p[1] += dy; });
    var ancho = anchoUtil + 2 * mar, altoGrafo = y1 - y0 + 2 * mar;

    /* --- título e insignia de cada grupo: en el hueco de la banda superior que ninguna arista cruza --- */
    var posGrupo = new Map();
    M.grupos.forEach(function (G) {
      var c = D.grupos.get(G.id); if (!c) return;
      var banda = { x: c.x, y: c.y + 4, w: c.w, h: 24 }, ocup = [];
      D.aristas.forEach(function (da) { for (var i = 0; i + 1 < da.puntos.length; i++) if (segmentoTocaCaja(da.puntos[i], da.puntos[i + 1], banda, 0)) ocup.push([Math.min(da.puntos[i][0], da.puntos[i + 1][0]) - 7, Math.max(da.puntos[i][0], da.puntos[i + 1][0]) + 7]); });
      M.grupos.forEach(function (H) { if (H.padre === G.id) { var h = D.grupos.get(H.id); if (h && h.y < banda.y + banda.h) ocup.push([h.x - 4, h.x + h.w + 4]); } });
      var libre = function (a, b) { return !ocup.some(function (o) { return a < o[1] && o[0] < b; }); };
      var tw = G.med.tw, iw = G.med.iw, pos = { ty: c.y + 17, iy: c.y + 17, iw: iw, halo: false };
      var buscar = function (w, desdeIzq, lim0, lim1) {
        var cand = [desdeIzq ? lim0 : lim1 - w];
        ocup.forEach(function (o) { cand.push(desdeIzq ? o[1] + 1 : o[0] - 1 - w); });
        cand = cand.filter(function (x) { return x >= lim0 - 0.5 && x + w <= lim1 + 0.5 && libre(x, x + w); }).sort(function (p, q) { return desdeIzq ? p - q : q - p; });
        return cand.length ? cand[0] : null;
      };
      var ix = iw ? buscar(iw, false, c.x + 10, c.x + c.w - 9) : null;
      if (iw && ix === null) { ix = c.x + c.w - 9 - iw; }
      pos.ix = ix;
      var tx = tw ? buscar(tw, true, c.x + 12, (ix !== null && iw ? ix - 8 : c.x + c.w - 10)) : null;
      if (tw && tx === null) { tx = c.x + 12; pos.halo = true; avisos.push("grupo " + G.id + ": el título no tiene hueco libre de aristas"); }
      if (tw && iw && tx + tw > ix - 6) {
        var t = Array.from(textoPlano(G.titulo)), lugar = ix - 6 - tx;
        while (t.length > 1 && medirTexto(t.join("") + "…", FU.grupo) > lugar) t.pop();
        pos.titulo = t.join("") + "…"; avisos.push("grupo " + G.id + ": el título no entra junto a «" + G.repite + "» y se acortó");
      }
      pos.tx = tx; posGrupo.set(G.id, pos);
    });

    /* --- SVG: tema, capas --- */
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.classList.add("bpg");
    var claseTema = Array.from(svg.classList).filter(function (c) { return /^bpg-t\d+$/.test(c); });
    claseTema.forEach(function (c) { svg.classList.remove(c); });
    Object.keys(TEMAS.claro).forEach(function (k) { svg.style.removeProperty("--bpg-" + k); });
    var css = CSS, vars = function (t) { return Object.keys(t).map(function (k) { return "--bpg-" + k + ":" + t[k]; }).join(";"); };
    if (opts.tema === "auto") {
      /* sigue al sistema y a data-theme de la página, como el resto del artifact */
      var cl = "bpg-t" + (++nTema); svg.classList.add(cl);
      css += "." + cl + "{" + vars(TEMAS.claro) + "}@media (prefers-color-scheme: dark){:root:not([data-theme=\"light\"]) ." + cl + "{" + vars(TEMAS.oscuro) + "}}:root[data-theme=\"dark\"] ." + cl + "{" + vars(TEMAS.oscuro) + "}";
    } else {
      var tema = typeof opts.tema === "object" && opts.tema ? Object.assign({}, TEMAS[opts.tema.base] || TEMAS.claro, opts.tema) : (TEMAS[opts.tema] || TEMAS.claro);
      Object.keys(TEMAS.claro).forEach(function (k) { if (tema[k]) svg.style.setProperty("--bpg-" + k, tema[k]); });
    }
    if (opts.titulo) el("title", { text: textoPlano(opts.titulo) }, svg);
    el("style", { text: css }, svg);
    var gG = el("g", { "class": "bpg-grupos" }, svg), gP = el("g", { "class": "bpg-puentes" }, svg), gA = el("g", { "class": "bpg-aristas" }, svg), gU = el("g", { "class": "bpg-uniones" }, svg),
      gN = el("g", { "class": "bpg-nodos" }, svg), gE = el("g", { "class": "bpg-etiquetas" }, svg);
    var res = { nodos: [], aristas: [], grupos: [] };
    /* fase de cada elemento: data-fase-n (primera fase en que se ve) y data-hasta-n (última, si tiene) */
    var fa = function (x, extra) {
      return Object.assign({ "data-fase": x.fase, "data-fase-n": idx(x.fase), "data-hasta-n": isFinite(x.hastaN) ? x.hastaN : null }, extra || {});
    };

    M.grupos.slice().sort(function (a, b) { return a.prof - b.prof; }).forEach(function (G) {
      var c = D.grupos.get(G.id); if (!c) return;
      var g = el("g", fa(G, { "class": "bpg-grupo", "data-id": G.id }), gG);
      el("title", { text: (textoPlano(G.titulo) || G.id) + (G.repite ? " " + G.repite + (G.paralelo ? " (en paralelo)" : " (en serie)") : "") + (G.pesos ? " · pesos " + textoPlano(G.pesos) : "") + (G.nota ? ". " + G.nota : "") }, g);
      var pg = posGrupo.get(G.id), Gd = pg.titulo ? Object.assign({}, G, { titulo: pg.titulo }) : G;
      nota.grupo.dibujar(g, Gd, c, ctx, pg);
      if (pg.halo && Gd.titulo && nota.grupo.sobre) nota.grupo.sobre(el("g", fa(G, { "class": "bpg-titulo-sobre", "aria-hidden": "true" }), gE), Gd, c, ctx, pg);
      res.grupos.push({ id: G.id, x: R(c.x), y: R(c.y), w: R(c.w), h: R(c.h), el: g });
    });

    /* aristas: primero las de fondo (residual), al final las de acento */
    M.aristas.slice().sort(function (a, b) { return (a.def.orden * 2 + (a.nuevo ? 0 : 1)) - (b.def.orden * 2 + (b.nuevo ? 0 : 1)); }).forEach(function (A) {
      var da = D.aristas.get(A.k); if (!da || da.puntos.length < 2) return;
      var def = A.def, color = V(acentoDe(A) || def.color), pts = da.puntos.map(function (p) { return [p[0], p[1]]; });
      var g = el("g", fa(A, { "class": "bpg-arista", "data-de": A.de, "data-a": A.a, "data-estilo": A.estilo }), gA);
      el("title", { text: M.rotulo(A.de, A.gDe) + " → " + M.rotulo(A.a, A.gA) + " · " + (def.desc || def.nombre) + (A.retro ? " (realimentación)" : "") + (A.nota ? ". " + A.nota : "") }, g);
      if (typeof def.dibujar === "function") def.dibujar(g, pts, A, { color: color, ctx: ctx, util: BP.util, camino: nota.camino || camino, pildora: da.etiqueta });
      else trazarArista(g, pts, def, color, nota, da.etiqueta);
      if (da.etiqueta && A.med) {
        var ge = el("g", fa(A, { "class": "bpg-etq" }), gE);
        el("title", { text: [A.nombre, A.label, A.forma].filter(Boolean).map(textoPlano).join(" · ") }, ge);
        nota.etiqueta.dibujar(ge, A, da.etiqueta, ctx, A.med);
      }
      var Ek = porK.get(A.k);
      res.aristas.push({ k: A.k, pildoraK: Ek && Ek.pild && Ek.pild !== Ek ? Ek.pild.k : null, de: A.de, a: A.a, estilo: A.estilo, lazo: !!A.lazo, retro: !!A.retro, punta: def.punta || null, puntos: pts.map(function (p) { return [R(p[0]), R(p[1])]; }), etiqueta: da.etiqueta ? { x: R(da.etiqueta.x), y: R(da.etiqueta.y), w: da.etiqueta.w, h: da.etiqueta.h } : null, el: g });
    });
    var unionDe = nota.union || tipada.union;
    uniones.forEach(function (u) {
      var tarde = u.As.reduce(function (m, A) { return idx(A.fase) > idx(m.fase) ? A : m; }, u.As[0]), hasta = Math.min.apply(null, u.As.map(function (A) { return A.hastaN; }));
      var last = u.As[u.As.length - 1], g = el("g", fa({ fase: tarde.fase, hastaN: hasta }, { "class": "bpg-union" }), gU);
      unionDe(g, u.p, V(u.As.every(function (A) { return acentoDe(A) === acentoDe(last); }) && acentoDe(last) || "tinta"));
    });
    res.uniones = uniones.map(function (u) { return [R(u.p[0]), R(u.p[1])]; });
    /* puentes: la línea de cada arista del camino, unidas por dentro de la pieza que falta */
    puentes.forEach(function (pz) {
      var pts = [];
      pz.As.forEach(function (A, i) {
        var q = D.aristas.get(A.k).puntos;
        if (i && pts.length) {
          var p = pts[pts.length - 1], r = q[0], c = D.nodos.get(A.de), m = M.dir === "BT" ? c.y + c.h / 2 : c.x + c.w / 2;
          if (M.dir === "BT") pts.push([p[0], m], [r[0], m]); else pts.push([m, p[1]], [m, r[1]]);
        }
        q.forEach(function (x) { pts.push([x[0], x[1]]); });
      });
      pts = limpiar(pts);
      /* mejor: un camino propio entre los dos extremos visibles, esquivando lo que se ve en esas fases */
      var p0 = pz.As[0], pN = pz.As[pz.As.length - 1], qa = D.aristas.get(p0.k).puntos, qb = D.aristas.get(pN.k).puntos;
      if (qa.length > 1 && qb.length > 1) {
        var dir = function (a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [Math.round(dx / l), Math.round(dy / l)]; };
        var d0 = dir(qa[0], qa[1]), d1 = dir(qb[qb.length - 2], qb[qb.length - 1]), mm = 12;
        var vis = []; D.nodos.forEach(function (c, id) { var N = M.porId.get(id); if (pz.fases.some(function (f) { return visible(N, f); })) vis.push(c); });
        var cam = laberinto([[qa[0][0] + d0[0] * mm, qa[0][1] + d0[1] * mm, d0[0], d0[1]]], [[qb[qb.length - 1][0] - d1[0] * mm, qb[qb.length - 1][1] - d1[1] * mm, -d1[0], -d1[1]]], vis, mm);
        if (cam && cam.length > 1) pts = cam;
      }
      var faltan = pz.As.slice(0, -1).map(function (A) { return M.rotulo(A.a); }).join(", ");
      var g = el("g", { "class": "bpg-puente", "data-fases": pz.fases.join(" "), "data-de": pz.As[0].de, "data-a": pz.As[pz.As.length - 1].a }, gP);
      el("title", { text: "Provisional: el dato pasa por " + faltan + ", que todavía no se muestra" }, g);
      trazarArista(g, pts, { ancho: 1.5, guion: "2 3.5", punta: "llena" }, V("tenue"), nota, null);
    });

    var insignia = nota.insignia || tipada.insignia, focoDe = nota.foco || tipada.foco;
    M.nodos.forEach(function (N) {
      var c = D.nodos.get(N.id); if (!c) return;
      var activo = !!N.zoom;
      var titulo = lbl(N.label) + (N.sub ? " — " + lbl(N.sub) : "") + (N.forma ? " [" + textoPlano(N.forma) + "]" : "") + " · " + (N.def.desc || N.def.nombre) +
        (N.entrena === false ? " · no se entrena" : N.entrena === "ema" ? " · se actualiza por EMA" : "") + (N.descarta ? " · se descarta al terminar de entrenar" : "") +
        (N.diferenciable === false ? " · no diferenciable" : "") + (N.copias ? " · × " + N.copias + " copias en paralelo" : "") + (N.nota ? ". " + N.nota : "") + (activo ? " · abre zoom" : "");
      var g = el("g", fa(N, { "class": "bpg-nodo", "data-id": N.id, "data-tipo": N.tipo, tabindex: activo ? 0 : null, role: activo ? "button" : null, "aria-label": activo ? titulo : null, "data-activo": activo ? "" : null,
        "data-tipo-original": N.desconocido ? String(N.spec.tipo) : null }), gN);
      el("title", { text: titulo }, g);
      /* copias en paralelo: el nodo es el frente de una baraja; las copias asoman arriba a la derecha */
      var cm = N.cop ? { x: c.x, y: c.y + N.cop, w: c.w - N.cop, h: c.h - N.cop } : c;
      if (activo) focoDe(g, c);
      if (N.cop && N.def.sombra) [N.cop, N.cop / 2].forEach(function (d) { N.def.sombra(el("g", { "class": "bpg-copia" }, g), N, { x: cm.x + d, y: cm.y - d, w: cm.w, h: cm.h }, ctx, N.med); });
      N.def.dibujar(g, N, cm, ctx, N.med);
      if (N.copias) insignia(g, "copias", N, cm);
      if (N.zoom) { g.setAttribute("data-zoom", typeof N.zoom === "string" ? N.zoom : "1"); insignia(el("g", { "class": "bpg-zoom" }, g), "zoom", N, c); }
      if (N.desconocido) insignia(g, "desconocido", N, c);
      var emitir = function () { g.dispatchEvent(new CustomEvent("bpgrafo:nodo", { bubbles: true, detail: { id: N.id, tipo: N.tipo, zoom: N.zoom, spec: N.spec } })); };
      g.addEventListener("click", emitir);
      g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); emitir(); } });
      res.nodos.push({ id: N.id, tipo: N.tipo, x: R(c.x), y: R(c.y), w: c.w, h: c.h, el: g });
    });

    /* --- leyenda, tamaño y accesibilidad --- */
    var alto = altoGrafo;
    if (ley) { pintarLeyenda(svg, ley, mar, altoGrafo + 4, anchoUtil, nF); alto = altoGrafo + 4 + ley.h + mar; res.leyenda = { x: mar, y: altoGrafo + 4, w: anchoUtil, h: ley.h }; }
    ancho = Math.ceil(ancho); alto = Math.ceil(alto);
    svg.setAttribute("viewBox", "0 0 " + ancho + " " + alto);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", opts.titulo ? textoPlano(opts.titulo) : "Diagrama del grafo de cómputo");
    if (nF) svg.setAttribute("data-nfases", nF); else svg.removeAttribute("data-nfases");
    /* tamaño: atributos y también estilo (una regla CSS de la página pisa los atributos); escala: null deja solo el viewBox */
    if (opts.escala === null) { ["width", "height"].forEach(function (k) { svg.removeAttribute(k); svg.style.removeProperty(k); }); svg.style.removeProperty("min-width"); }
    else {
      var esc = opts.escala || 1;
      svg.setAttribute("width", R(ancho * esc)); svg.setAttribute("height", R(alto * esc));
      svg.style.width = R(ancho * esc) + "px"; svg.style.height = R(alto * esc) + "px"; svg.style.minWidth = "0";
    }
    res.ancho = ancho; res.alto = alto; res.altoGrafo = Math.ceil(altoGrafo);
    /* sin elegir fase se ve el grafo completo: la última fase (los puentes provisionales quedan ocultos) */
    if (nF) BP.mostrarFase(svg, nF - 1);
    res.puentes = puentes.map(function (pz) { return { de: pz.As[0].de, a: pz.As[pz.As.length - 1].a, por: pz.As.slice(0, -1).map(function (A) { return A.a; }), fases: pz.fases.slice() }; });
    return res;
  }

  /* Leyenda: solo lo que este grafo usa, con los mismos glifos. Primero se arma y se mide; después se pinta.
     Cada renglón sabe en qué fases aparece lo que explica (así la leyenda de una fase no lista lo que todavía no se ve). */
  function armarLeyenda(M, nota, ctx, anchoMax, extra) {
    var items = [], f = FU.leyenda, nF = M.fases.length, ley = nota.leyenda || {};
    var fasesDe = function (xs) {
      var s = new Set();
      xs.forEach(function (x) { for (var q = M.idxFase(x.fase); q < nF && q <= x.hastaN; q++) s.add(q); });
      return s;
    };
    var agregar = function (w, texto, pinta, xs, fases) { items.push({ w: w, texto: texto, pinta: pinta, fases: fases || (xs ? fasesDe(xs) : null) }); };
    var tipos = BP.TIPOS.concat(TIPOS_INTERNOS);
    tipos.forEach(function (t) {
      var ns = M.nodos.filter(function (n) { return n.tipo === t; });
      if (!ns.length) return;
      var def = nota.nodo(t);
      if (t === "elemento" && def.lateral) {
        /* un renglón por operación usada: + suma, ⊙ producto, max (escrito dentro)… */
        var grupos = new Map();
        ns.forEach(function (n) {
          var s = textoPlano(n.label).trim(), v = SIMBOLO_ELEMENTO[s], nombre = v ? v[1] : (NOMBRE_ELEMENTO[s.toLowerCase()] ? s + ": " + NOMBRE_ELEMENTO[s.toLowerCase()] : def.nombre);
          asegurar(grupos, nombre, function () { return { v: v, s: s, ns: [] }; }).ns.push(n);
        });
        grupos.forEach(function (gr, nombre) {
          var txt = gr.v ? null : (gr.s && medirTexto(gr.s, FU.marca) <= 40 ? gr.s : null);
          agregar(txt ? Math.max(24, medirTexto(txt, FU.marca) + 14) : 20, nombre, function (g, c) { def.muestra(g, c, ctx, gr.ns[0], gr.v ? gr.v[0] : null, txt); }, gr.ns);
        });
        return;
      }
      var nombreT = t === "perdida" && ns.every(function (n) { return n.sentido === ns[0].sentido; }) && ns[0].sentido ? def.nombre + " (" + { min: "se minimiza", max: "se maximiza", minmax: "uno la sube, otro la baja" }[ns[0].sentido] + ")" : def.nombre;
      agregar(def.lateral ? 20 : 30, nombreT, function (g, c) { def.muestra(g, c, ctx, ns[0]); }, ns);
    });
    BP.ESTILOS.forEach(function (e) {
      var as = M.aristas.filter(function (a) { return a.estilo === e; });
      if (!as.length) return;
      var def = nota.arista(e, as[0]), ac = acentoDe(as[0]);
      var colorNom = as.every(function (a) { return acentoDe(a) === ac; }) && ac ? ac : def.color;
      agregar(34, def.nombre, function (g, c) {
        var y = c.y + c.h / 2;
        trazarArista(g, [[c.x + 1, y], [c.x + c.w - 1, y]], Object.assign({}, def, { marca: def.marca === "barrera" || def.marca === "cuadro" ? def.marca : null }), V(colorNom), nota, null);
      }, as);
    });
    if (extra && extra.uniones && extra.uniones.length) agregar(34, ley.union || "el mismo tensor sigue por dos caminos", function (g, c) {
      var y = c.y + c.h / 2, x = c.x + 9, col = V("tinta"), tr = { fill: "none", stroke: col, "stroke-width": 1.5 };
      el("path", Object.assign({ d: "M" + c.x + "," + y + "H" + (c.x + c.w - 7) + "M" + x + "," + y + "V" + (c.y + 1) + "H" + (c.x + c.w - 7) }, tr), g);
      (nota.union || tipada.union)(g, [x, y], col);
    }, [].concat.apply([], extra.uniones.map(function (u) { return u.As; })));
    /* lo nuevo: un renglón por acento si el spec dice qué es cada uno (leyenda: { azul, magenta }) */
    var acentos = new Map(), textoAc = (M.spec && M.spec.leyenda) || {};
    [].concat(M.nodos, M.aristas, M.grupos).forEach(function (x) { var a = acentoDe(x); if (a) asegurar(acentos, a, function () { return []; }).push(x); });
    var muestraAc = function (g, x, y, h, a) { el("rect", { x: x, y: y + 2, width: 14, height: h - 4, rx: 3, fill: V(a + "-suave"), stroke: V(a), "stroke-width": 1.4 }, g); if (a === "magenta") pestana(g, x + 1, y + 2, V(a), false); };
    if (acentos.size && (textoAc.azul || textoAc.magenta)) ["azul", "magenta"].forEach(function (a) { if (acentos.has(a)) agregar(14, textoAc[a] || ley.nuevo || "lo nuevo del paper", function (g, c) { muestraAc(g, c.x, c.y, c.h, a); }, acentos.get(a)); });
    else if (acentos.size) {
      var lista = Array.from(acentos.keys()).sort();
      agregar(lista.length * 17 - 3, ley.nuevo || "lo nuevo del paper", function (g, c) { lista.forEach(function (a, i) { muestraAc(g, c.x + i * 17, c.y, c.h, a); }); }, [].concat.apply([], lista.map(function (a) { return acentos.get(a); })));
    }
    var nodosCon = function (p) { return M.nodos.filter(p); };
    var n1 = nodosCon(function (n) { return tieneCandado(n); });
    if (n1.length) agregar(14, ley.candado || "no se entrena por gradiente (fijo o EMA)", function (g, c) { glifo("candado", g, c.x, c.y + 2, V("tinta2"), 1, null); }, n1);
    var n2 = nodosCon(function (n) { return n.diferenciable === false; });
    if (n2.length) agregar(30, ley.muro || "no diferenciable (el gradiente no la atraviesa)", function (g, c) {
      el("path", { d: rr(c.x, c.y + 1, c.w, c.h - 2, 3), fill: V("fondo"), stroke: V("tinta"), "stroke-width": 1.25 }, g);
      el("path", { d: linea(c.x + 4, c.y + c.h - 4, c.x + c.w - 4, c.y + c.h - 4), stroke: V("tinta"), "stroke-width": 1.5, "stroke-linecap": "round" }, g);
    }, n2);
    var n3 = nodosCon(function (n) { return n.descarta; });
    if (n3.length) agregar(30, ley.descarta || "se descarta al terminar de entrenar", function (g, c) { el("path", { d: rr(c.x, c.y + 1, c.w, c.h - 2, 3), fill: V("fondo"), stroke: V("tinta"), "stroke-width": 1.5, "stroke-dasharray": "6 3.5" }, g); }, n3);
    var conP = nodosCon(function (n) { return n.pesos; }).concat(M.grupos.filter(function (G) { return G.pesos; }));
    if (conP.length) agregar(medirTexto("θ", FU.marca) + 26, ley.pesos || "mismos pesos (misma clave, misma red)", function (g, c) { marcaPesos(g, "θ", c.x, c.y + c.h / 2); }, conP);
    var n4 = nodosCon(function (n) { return n.eje; });
    if (n4.length) agregar(36, ley.eje || "eje sobre el que opera", function (g, c) { el("rect", { x: c.x, y: c.y + 0.5, width: c.w, height: 17, rx: 3, fill: "none", stroke: V("gris"), "stroke-width": 1 }, g); ponerTexto(g, "eje", c.x + c.w / 2, c.y + 9, FU.marca, "middle", V("tenue")); }, n4);
    var par = M.grupos.filter(function (G) { return G.paralelo; }).concat(nodosCon(function (n) { return n.copias; }));
    if (par.length) agregar(30, ley.paralelo || "copias en paralelo", function (g, c) {
      [6, 3, 0].forEach(function (d) { el("rect", { x: c.x + d, y: c.y + 6 - d, width: c.w - 6, height: c.h - 6, rx: 3, fill: V("fondo"), stroke: V(d ? "gris" : "tinta"), "stroke-width": 1.1 }, g); });
    }, par);
    var ser = M.grupos.filter(function (G) { return G.repite && !G.paralelo; });
    if (ser.length) agregar(36, ley.repite || "se repite en serie", function (g, c) {
      el("rect", { x: c.x, y: c.y - 1, width: c.w, height: c.h + 2, rx: (c.h + 2) / 2, fill: V("tinta") }, g);
      ponerTexto(g, "× N", c.x + c.w / 2, c.y + c.h / 2, FU.insignia, "middle", V("fondo"));
    }, ser);
    var conForma = M.aristas.filter(function (a) { return a.forma && !a.lazo; });
    if (conForma.length) agregar(38, ley.forma || "forma del tensor", function (g, c) {
      el("rect", { x: c.x, y: c.y - 1, width: c.w, height: c.h + 2, rx: (c.h + 2) / 2, fill: V("fondo"), stroke: V("linea"), "stroke-width": 1 }, g);
      ponerTexto(g, "B×d", c.x + c.w / 2, c.y + c.h / 2, FU.pildora, "middle", V("tinta2"));
    }, conForma);
    var conZoom = nodosCon(function (n) { return n.zoom; });
    if (conZoom.length) agregar(20, ley.zoom || "tiene zoom (clic)", function (g, c) {
      var cx = c.x + c.w / 2, cy = c.y + c.h / 2;
      el("circle", { cx: cx, cy: cy, r: 8.5, fill: V("fondo"), stroke: V("azul"), "stroke-width": 1.5 }, g);
      glifo("lupa", g, cx - 6.4, cy - 6.4, V("azul"), 0.95, null);
    }, conZoom);
    var raros = nodosCon(function (n) { return n.desconocido; });
    if (raros.length) agregar(18, "tipo desconocido (revisar el spec)", function (g, c) { el("circle", { cx: c.x + 9, cy: c.y + 9, r: 8.5, fill: V("magenta") }, g); ponerTexto(g, "?", c.x + 9, c.y + 9, Object.assign({}, FU.marca, { peso: 700 }), "middle", V("fondo")); }, raros);
    /* renglones que agrega la notación */
    if (typeof ley.items === "function") (ley.items(M, ctx) || []).forEach(function (it) { agregar(it.w || 30, it.texto, it.pinta, null, null); });
    /* el renglón de los puentes va al final: solo se ve en las fases tempranas y así no deja un hueco en medio */
    if (extra && extra.puentes && extra.puentes.length) {
      var fp = new Set(); extra.puentes.forEach(function (pz) { pz.fases.forEach(function (q) { fp.add(q); }); });
      agregar(34, ley.puente || "pasa por algo que se muestra después", function (g, c) { var y = c.y + c.h / 2; trazarArista(g, [[c.x + 1, y], [c.x + c.w - 1, y]], { ancho: 1.5, guion: "2 3.5", punta: "llena" }, V("tenue"), nota, null); }, null, fp);
    }
    if (!items.length) return null;
    var altoFila = 27, x = 0, y = 0, sepItem = 20, anchoReal = 0;
    items.forEach(function (it) {
      var w = it.w + 7 + medirTexto(it.texto, f); it.ancho = w;
      if (x > 0 && x + w > anchoMax) { x = 0; y += altoFila; }
      it.x = x; it.y = y; x += w + sepItem; anchoReal = Math.max(anchoReal, x - sepItem);
    });
    return { items: items, w: Math.ceil(anchoReal), h: 13 + y + altoFila - 5, anchoMax: anchoMax };
  }
  function pintarLeyenda(svg, ley, x0, y0, anchoLinea, nF) {
    var g = el("g", { "class": "bpg-leyenda", "data-ancho": R(Math.max(ley.w, anchoLinea)), role: "img", "aria-label": "Leyenda: " + ley.items.map(function (it) { return textoPlano(it.texto); }).join("; ") }, svg);
    el("path", { d: "M" + R(x0) + "," + R(y0) + "h" + R(anchoLinea), stroke: V("linea"), "stroke-width": 1 }, g);
    ley.items.forEach(function (it) {
      var enTodas = !it.fases || !nF || it.fases.size >= nF;
      var gi = el("g", { "class": "bpg-ley-item", "data-fases": enTodas ? null : Array.from(it.fases).sort(function (a, b) { return a - b; }).join(" "), "data-x": it.x, "data-y": it.y, "data-w": R(it.ancho) }, g), c = { x: x0 + it.x, y: y0 + 13 + it.y, w: it.w, h: 18 };
      it.pinta(gi, c);
      ponerTexto(gi, it.texto, c.x + it.w + 7, c.y + c.h / 2, FU.leyenda, "start", V("tenue"));
    });
    return g;
  }

  /* Muestra el grafo en una fase (clave o índice): lo que todavía no aparece, o que ya se retiró («hasta»), queda oculto
     ("ocultar", por defecto) o apagado ("atenuar"). Los puentes provisionales y los renglones de la leyenda siguen la fase. */
  BP.mostrarFase = function (svg, fase, modo) {
    var n = typeof fase === "number" ? fase : -1, nF = +(svg.getAttribute("data-nfases") || 0);
    if (n < 0) { var e = svg.querySelector('[data-fase="' + String(fase).replace(/"/g, "") + '"][data-fase-n]'); n = e ? +e.getAttribute("data-fase-n") : Infinity; }
    var nl = nF ? Math.min(n, nF - 1) : n, atenuar = modo === "atenuar";
    svg.querySelectorAll("[data-fase-n], [data-fases]").forEach(function (x) {
      var lista = x.getAttribute("data-fases"), vis;
      if (lista !== null) vis = lista.split(" ").indexOf(String(nl)) >= 0;
      else { var a = +x.getAttribute("data-fase-n"), h = x.hasAttribute("data-hasta-n") ? +x.getAttribute("data-hasta-n") : Infinity; vis = a <= n && n <= h; }
      var puente = x.classList.contains("bpg-puente"), ley = x.classList.contains("bpg-ley-item");
      var ocultar = !vis && (!atenuar || puente || ley) && !(atenuar && ley);
      if (atenuar && puente) ocultar = true;
      var apagar = !vis && atenuar && !puente && !ley;
      x.toggleAttribute("data-oculto", ocultar); x.toggleAttribute("data-tenue", apagar);
      if (ocultar) x.setAttribute("aria-hidden", "true"); else x.removeAttribute("aria-hidden");
      if (x.hasAttribute("data-activo")) x.setAttribute("tabindex", ocultar ? -1 : 0);
    });
    /* la leyenda se reacomoda con los renglones que quedan a la vista (sin huecos) */
    svg.querySelectorAll(".bpg-leyenda").forEach(function (lg) {
      var am = +lg.getAttribute("data-ancho"), x = 0, y = 0;
      lg.querySelectorAll(".bpg-ley-item").forEach(function (it) {
        if (it.hasAttribute("data-oculto")) return;
        var w = +it.getAttribute("data-w");
        if (x > 0 && x + w > am) { x = 0; y += 27; }
        var dx = x - +it.getAttribute("data-x"), dy = y - +it.getAttribute("data-y");
        if (dx || dy) it.setAttribute("transform", "translate(" + R(dx) + "," + R(dy) + ")"); else it.removeAttribute("transform");
        x += w + 20;
      });
    });
    return n;
  };
  BP.util = { medirTexto: medirTexto, ponerTexto: ponerTexto, textoPlano: textoPlano, textoRaro: textoRaro, tramos: tramos, partirLineas: partirLineas, el: el, color: V,
    siluetas: SILUETAS, glifo: glifo, fuentes: FU, alturas: LH, camino: camino, marcaPesos: marcaPesos, pestana: pestana, trazarArista: trazarArista };
  global.BPGrafo = BP;
})(typeof window !== "undefined" ? window : this);
