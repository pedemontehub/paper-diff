/*
 * Base común de las opciones de íconos por tipo de componente.
 *
 * Dibuja siempre la misma lámina de prueba con el estilo actual de los blueprints (cajas blancas de borde negro,
 * bloque rosa repetido, caja oscura de atención, círculos de suma) y le pide a cada opción solo lo que cambia:
 * el ícono de cada tipo de componente y cómo se monta en una caja.
 *
 * Lienzo: viewBox "0 0 360 808", pensado para verse 1:1 en un teléfono. Tres zonas:
 *   A. «En la lámina»  bloque de Llama 3.2 (1B) tal como sale hoy en la lámina principal
 *   B. «En el zoom»    la feed-forward SwiGLU, donde aparece una activación
 *   C. «Alfabeto»      los íconos con su nombre: 24 si la opción declara modulos: true, 20 si no
 *
 * Contrato de una opción:
 *   window.ICONOS.push({
 *     n, id, nombre, idea,
 *     glifo(g, tipo, cx, cy, s, tono, variante)   // obligatorio: ícono del tipo en un cuadrado de lado s centrado en (cx, cy);
 *                                                 // tono "claro" (caja blanca o gris) u "oscuro" (caja oscura de atención)
 *     caja(g, b)                                  // opcional: cómo se monta el ícono en una caja; por defecto, adentro a la izquierda
 *     operador(g, tipo, cx, cy, r)                // opcional: círculo de suma o producto; por defecto, el círculo actual
 *     muestra(g, t, cx, cy)                       // opcional: celda del alfabeto (t = {id, nombre, variante}); por defecto, glifo de 22 px
 *     modulos: true                               // la opción dibuja también los tipos de módulo: encoder, decoder, bloque, predictor
 *     ficha(g, tipo, cx, cy, t, variante)         // opcional: la ficha de la esquina entera (fondo y glifo), de lado t = 20
 *                                                 // centrada en (cx, cy); por defecto, cuadrado blanco de borde negro con el glifo a 15 px
 *     contenedor(g, c)                            // opcional: marca de tipo de un contenedor (el modelo, el bloque repetido);
 *                                                 // c = { x, y, w, h, tipo, clave }; por defecto, la ficha en su esquina superior izquierda
 *   });
 *   b = { x, y, w, h, lineas: [..], tipo, variante, estilo: "blanca" | "gris" | "oscura" | "zoom" | "tensor", negrita, clave }
 *
 * BASE.render(svg, opcion, { montaje }): montaje "propio" (el de la opción) o "esquina" (el ícono en una ficha
 * arriba a la izquierda de la caja, a caballo del borde). Cada caja queda en un <g class="caja" data-caja="clave">
 * con una zona de toque encima; BASE.INFO[clave] trae lo que muestra su ficha: categoría, subtipo, fórmula y atributos.
 */
window.ICONOS = window.ICONOS || [];
window.BASE = (function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var W = 360, H = 808;   // H es el alto con 20 celdas; con módulos el lienzo mide 852 (render lo ajusta y lo devuelve)
  // Colores del estándar. Magenta y azul quedan reservados para «lo nuevo del paper»: los íconos no los usan.
  var C = {
    ink: "#111111", outer: "#D6D6D6", block: "#D9B0C4", dark: "#5E5E5E", white: "#FFFFFF", zoom: "#EDEDED",
    panel: "#F3F4F7", muted: "#5B5B66", line: "#DCDCE2", mag: "#D11F7A", blue: "#1F73B7"
  };
  var SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  var SERIF = 'Georgia, "Times New Roman", serif';
  var MONO = '"SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

  // Los tipos de componente que el sistema necesita nombrar. «familia» es una agrupación sugerida para el color.
  var TIPOS = [
    { id: "encoder", nombre: "Encoder", familia: "modulo", modulo: true },
    { id: "decoder", nombre: "Decoder", familia: "modulo", modulo: true },
    { id: "bloque", nombre: "Bloque", familia: "modulo", modulo: true },
    { id: "predictor", nombre: "Predictor", familia: "modulo", modulo: true },
    { id: "mlp", nombre: "Feed forward", familia: "modulo" },
    { id: "embedding", nombre: "Embedding", familia: "pesos" },
    { id: "posicion", nombre: "Posición", familia: "pesos" },
    { id: "lineal", nombre: "Lineal", familia: "pesos" },
    { id: "conv", nombre: "Convolución", familia: "pesos" },
    { id: "atencion", nombre: "Atención", familia: "mezcla" },
    { id: "activacion", nombre: "Activación", familia: "no-lineal" },
    { id: "activacion", variante: "relu", nombre: "ReLU", familia: "no-lineal" },
    { id: "softmax", nombre: "Softmax", familia: "no-lineal" },
    { id: "norma", nombre: "Normalización", familia: "norma" },
    { id: "suma", nombre: "Suma residual", familia: "aritmetica" },
    { id: "producto", nombre: "Producto", familia: "aritmetica" },
    { id: "concat", nombre: "Concatenación", familia: "aritmetica" },
    { id: "pooling", nombre: "Pooling", familia: "aritmetica" },
    { id: "mascara", nombre: "Máscara", familia: "azar" },
    { id: "muestreo", nombre: "Muestreo", familia: "azar" },
    { id: "cuantizacion", nombre: "Cuantización", familia: "azar" },
    { id: "perdida", nombre: "Pérdida", familia: "entrenamiento" },
    { id: "stopgrad", nombre: "Stop-gradient", familia: "entrenamiento" },
    { id: "ema", nombre: "EMA", familia: "entrenamiento" }
  ];
  var FAMILIA = {}, NOMBRE = {};
  TIPOS.forEach(function (t) { FAMILIA[t.id] = t.familia; if (!t.variante) NOMBRE[t.id] = t.nombre; });
  // Nombre visible de cada familia: es la categoría que anuncia el ícono.
  var CATEGORIA = {
    modulo: "Módulo compuesto", pesos: "Capa con pesos", mezcla: "Mezcla de posiciones", "no-lineal": "No linealidad", norma: "Normalización",
    aritmetica: "Combinación", azar: "Selección y azar", entrenamiento: "Entrenamiento"
  };
  // Ficha de cada caja de la lámina de prueba. Cifras y fórmulas: blueprints/componentes/*.json (Llama 3.2 1B).
  var RMS = {
    tipo: "norma", subtipo: "RMSNorm",
    hace: "Divide el vector de cada token por su RMS y lo multiplica por una ganancia aprendida g. No resta la media.",
    formula: "<i>ā<sub>i</sub></i> = (<i>a<sub>i</sub></i> / RMS(<b>a</b>)) · <i>g<sub>i</sub></i><br>RMS(<b>a</b>) = √( (1/<i>n</i>) Σ <i>a<sub>i</sub></i><sup>2</sup> + <i>ε</i> )",
    attrs: [["n", "2,048"], ["ε", "1e-5"], ["Aprende", "la ganancia g"]]
  };
  var INFO = {
    modelo: { tipo: "decoder", subtipo: "Transformer solo decoder (autoregresivo)",
      hace: "Predice el próximo token: cada posición solo puede mirar a las anteriores, por la máscara causal de la atención.",
      attrs: [["Bloques", "16"], ["Dimensión", "2,048"], ["Vocabulario", "128,256 tokens"]] },
    blk: { tipo: "bloque", subtipo: "Bloque transformer pre-norm",
      hace: "Dos subcapas, atención y feed forward, cada una con su normalización antes y su suma residual después.",
      formula: "<i>h</i> = <i>x</i> + Attention(RMSNorm(<i>x</i>))<br><i>y</i> = <i>h</i> + FFN(RMSNorm(<i>h</i>))",
      attrs: [["Se repite", "16 veces"], ["Dimensión", "2,048 por token"]] },
    emb: { tipo: "embedding", subtipo: "Token embedding",
      hace: "Cambia el id de cada token por un vector: copia la fila k de la tabla U.",
      formula: "<i>U</i><sup>⊤</sup><i>c</i> = <i>U<sub>k</sub></i>",
      attrs: [["Vocabulario", "128,256 tokens"], ["Dimensión", "2,048"], ["Parámetros", "262,668,288 (cuenta: 128,256 × 2,048)"], ["Pesos", "los mismos que la capa de salida"]] },
    rms1: RMS, rms2: RMS,
    attn: { tipo: "atencion", subtipo: "Self-attention causal con grouped-query (GQA)",
      hace: "Cada token compara su consulta Q con las claves K de los tokens anteriores; la máscara M tapa los futuros y softmax da los pesos para promediar los valores V.",
      formula: "softmax( <i>QK</i><sup>⊤</sup> / √<i>d<sub>k</sub></i> + <i>M</i> ) <i>V</i>",
      attrs: [["Cabezas Q", "32"], ["Grupos K/V", "8"], ["d_k", "64 (cuenta: 2,048 / 32)"]] },
    suma1: { tipo: "suma", subtipo: "Residual pre-norm",
      hace: "Suma la salida de la atención al vector que entró: la subcapa solo aprende una corrección.",
      formula: "<i>h</i> = <i>x</i> + Attention(RMSNorm(<i>x</i>))", attrs: [["Dimensión", "2,048 por token"]] },
    ff: { tipo: "mlp", subtipo: "Feed forward SwiGLU",
      hace: "Dos proyecciones lineales en paralelo: una pasa por SiLU y hace de compuerta de la otra; la última capa vuelve a 2,048.",
      formula: "FFN(<i>x</i>) = ( Swish<sub>1</sub>(<i>xW</i>) ⊗ <i>xV</i> ) <i>W</i><sub>2</sub>",
      attrs: [["Entrada y salida", "2,048"], ["Capa oculta", "8,192"], ["Detalle", "en el zoom de abajo"]] },
    suma2: { tipo: "suma", subtipo: "Residual pre-norm",
      hace: "Suma la salida de la feed forward al vector que entró a la subcapa.",
      formula: "<i>y</i> = <i>h</i> + FFN(RMSNorm(<i>h</i>))", attrs: [["Dimensión", "2,048 por token"]] },
    out: { tipo: "lineal", subtipo: "Capa de salida (logits)",
      hace: "Multiplica el vector final por V y da un puntaje (logit) por cada token del vocabulario.",
      formula: "<i>h</i><sub>3</sub> = <i>V h</i><sub>2</sub>",
      attrs: [["Entrada", "2,048"], ["Salida", "128,256"], ["Pesos", "los mismos que el token embedding"]] },
    "z-x": { subtipo: "Tensor de entrada", hace: "El vector de cada token que entra a la feed forward.", attrs: [["Dimensión", "2,048"]] },
    "z-w": { tipo: "lineal", subtipo: "Proyección W, rama con compuerta",
      hace: "Proyecta la entrada a la capa oculta; su salida pasa por SiLU.", formula: "<i>a</i> = <i>xW</i>", attrs: [["Entrada", "2,048"], ["Salida", "8,192"]] },
    "z-v": { tipo: "lineal", subtipo: "Proyección V, rama lineal",
      hace: "Proyecta la misma entrada a la capa oculta, sin activación.", formula: "<i>b</i> = <i>xV</i>", attrs: [["Entrada", "2,048"], ["Salida", "8,192"]] },
    "z-silu": { tipo: "activacion", variante: "silu", subtipo: "SiLU (la misma función que Swish₁)",
      hace: "Función no lineal que se aplica a cada número por separado.", formula: "SiLU(<i>a</i>) = <i>a</i> · σ(<i>a</i>)", attrs: [["Dimensión", "8,192"], ["Parámetros", "ninguno"]] },
    "z-prod": { tipo: "producto", subtipo: "Producto elemento a elemento",
      hace: "Multiplica las dos ramas número por número: la rama con SiLU hace de compuerta de la otra.",
      formula: "<i>h</i> = SiLU(<i>xW</i>) ⊗ <i>xV</i>", attrs: [["Dimensión", "8,192"]] },
    "z-w2": { tipo: "lineal", subtipo: "Proyección W₂",
      hace: "Vuelve de la capa oculta a la dimensión del modelo.", formula: "<i>y</i> = <i>hW</i><sub>2</sub>", attrs: [["Entrada", "8,192"], ["Salida", "2,048"]] }
  };

  var ESTILOS = {
    blanca: { fill: C.white, stroke: C.ink, text: C.ink, tono: "claro" },
    gris: { fill: C.outer, stroke: C.ink, text: C.ink, tono: "claro" },
    oscura: { fill: C.dark, stroke: C.ink, text: C.white, tono: "oscuro" },
    zoom: { fill: C.zoom, stroke: C.ink, text: C.ink, tono: "claro" },
    tensor: { fill: C.white, stroke: C.ink, text: C.ink, tono: "claro" }
  };

  var serie = 0;
  function uid(prefijo) { serie += 1; return (prefijo || "base") + "-" + serie; }

  function el(parent, tag, attrs, text) {
    var e = document.createElementNS(NS, tag), k;
    for (k in attrs) if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    if (text !== null && text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, o) {
    o = o || {};
    return el(parent, "text", {
      x: x, y: y, "font-size": o.size || 11.5, "font-weight": o.weight || 400, fill: o.fill || C.ink,
      "text-anchor": o.anchor || "middle", "font-family": o.family || SANS, "font-style": o.italic ? "italic" : null,
      "letter-spacing": o.spacing || null
    }, s);
  }

  /* Caja con el estilo actual. o: { padIzq, padDer, padArr, padAba, rx, fill, stroke, sw, color, size, sinRect } */
  function cajaBase(g, b, o) {
    o = o || {};
    var est = ESTILOS[b.estilo || "blanca"];
    if (!o.sinRect) {
      el(g, "rect", {
        x: b.x, y: b.y, width: b.w, height: b.h, rx: o.rx === undefined ? (b.estilo === "tensor" ? b.h / 2 : 7) : o.rx,
        fill: o.fill || est.fill, stroke: o.stroke || est.stroke, "stroke-width": o.sw || 1.5
      });
    }
    var x0 = b.x + (o.padIzq || 0), x1 = b.x + b.w - (o.padDer || 0), cx = (x0 + x1) / 2;
    var y0 = b.y + (o.padArr || 0), y1 = b.y + b.h - (o.padAba || 0);
    var size = o.size || 11.5, lh = size * 1.18, ls = b.lineas || [];
    var base = (y0 + y1) / 2 - ((ls.length - 1) * lh) / 2 + size * 0.36;
    ls.forEach(function (l, i) {
      txt(g, cx, base + i * lh, l, { size: size, weight: b.negrita ? 700 : 400, fill: o.color || est.text });
    });
    return { cx: cx, tono: est.tono, texto: est.text };
  }

  /* Montaje por defecto: el ícono adentro, a la izquierda, y el rótulo centrado en lo que queda. */
  function cajaIzquierda(g, b, op, s) {
    s = s || 16;
    var r = cajaBase(g, b, { padIzq: b.tipo ? s + 8 : 0 });
    if (b.tipo) op.glifo(g, b.tipo, b.x + 8 + s / 2, b.y + b.h / 2, s, r.tono, b.variante);
    return r;
  }

  /* La ficha de la esquina: 20 px, centrada en (cx, cy). Por defecto, cuadrado blanco redondeado de borde negro con el
     glifo a 15 px; una opción puede dibujar la suya entera con ficha(g, tipo, cx, cy, t, variante). */
  function fichaEsquina(g, op, tipo, cx, cy, variante) {
    var t = 20;
    if (op.ficha) { op.ficha(g, tipo, cx, cy, t, variante); return; }
    el(g, "rect", { x: cx - t / 2, y: cy - t / 2, width: t, height: t, rx: 6, fill: C.white, stroke: C.ink, "stroke-width": 1.2 });
    op.glifo(g, tipo, cx, cy, 15, "claro", variante);
  }

  /* Montaje «esquina»: el ícono en una ficha blanca arriba a la izquierda, a caballo del borde de la caja. */
  function cajaEsquina(g, b, op) {
    var r = cajaBase(g, b, { padIzq: b.tipo && b.w < 100 ? 12 : 0 });
    if (!b.tipo) return r;
    fichaEsquina(g, op, b.tipo, b.x + 9, b.y + 1, b.variante);
    return r;
  }

  /* Marca de tipo de un contenedor: la misma ficha de la esquina, sobre el borde del contenedor. */
  function contenedorEsquina(g, c, op) {
    fichaEsquina(g, op, c.tipo, c.x + 9, c.y + 1);
  }

  /* Círculo de suma o producto como se dibuja hoy. */
  function operadorBase(g, tipo, cx, cy, r) {
    el(g, "circle", { cx: cx, cy: cy, r: r, fill: C.white, stroke: C.ink, "stroke-width": 1.5 });
    if (tipo === "suma") {
      el(g, "path", { d: "M" + (cx - r * 0.55) + "," + cy + " H" + (cx + r * 0.55) + " M" + cx + "," + (cy - r * 0.55) + " V" + (cy + r * 0.55), stroke: C.ink, "stroke-width": 1.5, fill: "none" });
    } else {
      el(g, "circle", { cx: cx, cy: cy, r: r * 0.22, fill: C.ink });
    }
  }

  function render(svg, op, cfg) {
    cfg = cfg || {};
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var tipos = TIPOS.filter(function (t) { return op.modulos || !t.modulo; });
    var alto = 584 + 44 * Math.ceil(tipos.length / 4) + 4;
    svg.setAttribute("viewBox", "0 0 " + W + " " + alto);
    var ah = uid("base-ah");
    var defs = el(svg, "defs", {});
    var mk = el(defs, "marker", { id: ah, viewBox: "0 0 10 10", refX: 8.5, refY: 5, markerWidth: 6.5, markerHeight: 6.5, orient: "auto-start-reverse" });
    el(mk, "path", { d: "M0,0.8 L9.5,5 L0,9.2 Z", fill: C.ink });
    el(svg, "rect", { x: 0, y: 0, width: W, height: alto, fill: C.white });

    var fondo = el(svg, "g", {}), lineas = el(svg, "g", {}), cajas = el(svg, "g", {});
    function flecha(d) { el(lineas, "path", { d: d, fill: "none", stroke: C.ink, "stroke-width": 1.5, "marker-end": "url(#" + ah + ")" }); }
    function titulo(y, a, b2) {
      txt(svg, 12, y, a, { size: 10, weight: 700, anchor: "start", fill: C.muted, spacing: ".08em" });
      if (b2) txt(svg, W - 12, y, b2, { size: 10.5, anchor: "end", fill: C.muted });
    }
    function grupo(clave, tipo, rotulo) {
      return el(cajas, "g", { "class": "caja", "data-caja": clave, "data-tipo": tipo || "", tabindex: 0, role: "button", "aria-label": rotulo });
    }
    function caja(b) {
      var g = grupo(b.clave, b.tipo, (b.lineas || []).join(" "));
      if (cfg.montaje === "esquina") cajaEsquina(g, b, op); else if (op.caja) op.caja(g, b); else cajaIzquierda(g, b, op);
      el(g, "rect", { "class": "hit", x: b.x - 3, y: b.y - 3, width: b.w + 6, height: b.h + 6, rx: 9, fill: "transparent", "pointer-events": "all" });
    }
    function operador(clave, tipo, cx, cy, r) {
      var g = grupo(clave, tipo, tipo === "suma" ? "Suma residual" : "Producto elemento a elemento");
      if (op.operador) op.operador(g, tipo, cx, cy, r); else operadorBase(g, tipo, cx, cy, r);
      el(g, "circle", { "class": "hit", cx: cx, cy: cy, r: r + 5, fill: "transparent", "pointer-events": "all" });
    }

    /* ---------- A. En la lámina ---------- */
    titulo(20, "EN LA LÁMINA", "bloque de Llama 3.2 (1B)");
    var X = 180, bx = 86, bw = 188, rx = 284;
    el(fondo, "rect", { x: 38, y: 36, width: 284, height: 364, rx: 16, fill: C.outer, stroke: C.ink, "stroke-width": 1.5 });
    el(fondo, "rect", { x: 72, y: 88, width: 222, height: 258, rx: 13, fill: C.block, stroke: C.ink, "stroke-width": 1.5 });
    txt(fondo, 55, 342, "16 ×", { size: 11, weight: 700, fill: C.mag });
    flecha("M" + X + ",360 V329.5");
    flecha("M" + X + ",300 V287.5");
    flecha("M" + X + ",248 V237.5");
    flecha("M" + X + ",218 V199.5");
    flecha("M" + X + ",170 V157.5");
    flecha("M" + X + ",128 V117.5");
    flecha("M" + X + ",98 V77.5");
    flecha("M" + X + ",48 V26");
    flecha("M" + X + ",337 H" + rx + " V227 H190.5");
    flecha("M" + X + ",208 H" + rx + " V107 H190.5");
    caja({ clave: "out", x: bx, y: 48, w: bw, h: 28, lineas: ["Linear output layer"], tipo: "lineal", estilo: "blanca" });
    operador("suma2", "suma", X, 107, 9);
    caja({ clave: "ff", x: bx, y: 128, w: bw, h: 28, lineas: ["Feed forward"], tipo: "mlp", estilo: "gris" });
    caja({ clave: "rms2", x: bx, y: 170, w: bw, h: 28, lineas: ["RMSNorm 2"], tipo: "norma", estilo: "blanca" });
    operador("suma1", "suma", X, 227, 9);
    caja({ clave: "attn", x: bx, y: 248, w: bw, h: 38, lineas: ["Masked grouped-query", "attention"], tipo: "atencion", estilo: "oscura" });
    caja({ clave: "rms1", x: bx, y: 300, w: bw, h: 28, lineas: ["RMSNorm 1"], tipo: "norma", estilo: "blanca" });
    caja({ clave: "emb", x: bx, y: 360, w: bw, h: 28, lineas: ["Token embedding layer"], tipo: "embedding", estilo: "blanca" });
    // Tipo de los contenedores: el modelo entero (decoder) y el bloque que se repite (bloque transformer).
    if (op.modulos) {
      [{ clave: "modelo", tipo: "decoder", x: 38, y: 36, w: 284, h: 364, rotulo: "Llama 3.2 (1B)" },
       { clave: "blk", tipo: "bloque", x: 72, y: 88, w: 222, h: 258, rotulo: "Bloque repetido 16 veces" }].forEach(function (c) {
        var g = grupo(c.clave, c.tipo, c.rotulo);
        if (op.contenedor) op.contenedor(g, c); else contenedorEsquina(g, c, op);
        el(g, "rect", { "class": "hit", x: c.x - 4, y: c.y - 12, width: 26, height: 26, rx: 8, fill: "transparent", "pointer-events": "all" });
      });
    }
    // Marca de zoom del estándar, en la esquina superior derecha de «Feed forward». Esa esquina queda reservada.
    var mz = el(svg, "g", {});
    el(mz, "circle", { cx: bx + bw, cy: 128, r: 6, fill: C.mag, stroke: C.white, "stroke-width": 1.2 });
    el(mz, "path", { d: "M" + (bx + bw - 3) + ",128 h6 M" + (bx + bw) + ",125 v6", stroke: C.white, "stroke-width": 1.4, fill: "none" });

    /* ---------- B. En el zoom ---------- */
    titulo(424, "EN EL ZOOM", "feed forward SwiGLU");
    el(fondo, "rect", { x: 10, y: 434, width: 340, height: 114, rx: 10, fill: C.panel, stroke: C.line, "stroke-width": 1 });
    flecha("M48,491 H54 V466 H58.5");
    flecha("M54,491 V516 H58.5");
    flecha("M142,466 H152.5");
    flecha("M222,466 H244 V479.5");
    flecha("M142,516 H244 V502.5");
    flecha("M254,491 H268.5");
    caja({ clave: "z-x", x: 22, y: 479, w: 26, h: 24, lineas: ["x"], estilo: "tensor" });
    caja({ clave: "z-w", x: 60, y: 451, w: 82, h: 30, lineas: ["Linear"], tipo: "lineal", estilo: "zoom", negrita: true });
    caja({ clave: "z-v", x: 60, y: 501, w: 82, h: 30, lineas: ["Linear"], tipo: "lineal", estilo: "zoom", negrita: true });
    caja({ clave: "z-silu", x: 154, y: 451, w: 68, h: 30, lineas: ["SiLU"], tipo: "activacion", variante: "silu", estilo: "zoom", negrita: true });
    operador("z-prod", "producto", 244, 491, 10);
    caja({ clave: "z-w2", x: 270, y: 476, w: 76, h: 30, lineas: ["Linear"], tipo: "lineal", estilo: "zoom", negrita: true });

    /* ---------- C. Alfabeto ---------- */
    titulo(572, "ALFABETO", "un ícono por tipo de componente");
    var alf = el(svg, "g", {});
    tipos.forEach(function (t, i) {
      var col = i % 4, fila = Math.floor(i / 4), cx = 10 + 85 * col + 42.5, top = 584 + 44 * fila;
      var g = el(alf, "g", { "data-tipo": t.id });
      if (op.muestra) op.muestra(g, t, cx, top + 15); else op.glifo(g, t.id, cx, top + 15, 22, "claro", t.variante);
      txt(g, cx, top + 39, t.nombre, { size: 10.5, fill: C.ink });
    });
    return { alto: alto };
  }

  return {
    W: W, H: H, C: C, SANS: SANS, SERIF: SERIF, MONO: MONO, TIPOS: TIPOS, FAMILIA: FAMILIA, NOMBRE: NOMBRE, CATEGORIA: CATEGORIA,
    INFO: INFO, ESTILOS: ESTILOS, uid: uid, el: el, txt: txt, cajaBase: cajaBase, cajaIzquierda: cajaIzquierda, cajaEsquina: cajaEsquina,
    contenedorEsquina: contenedorEsquina, operadorBase: operadorBase, render: render
  };
})();
