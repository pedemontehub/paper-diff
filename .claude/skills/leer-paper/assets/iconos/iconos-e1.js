/*
 * Íconos por tipo de componente: familias 21 «Trazo grueso» y 22 «Sello».
 *
 * Las dos familias dibujan el mecanismo de cada componente y cambian la mano:
 *   21  contorno grueso de puntas redondas; en tinta lo que actúa, en gris el contexto sobre el que actúa
 *   22  formas llenas en blanco sobre una ficha de tinta, como un sello; grueso lo que actúa, fino el contexto
 *
 * Los dibujos se definen en un cuadrado de 15 unidades centrado en (0, 0), con «y» hacia abajo: a s = 15 una unidad
 * es un píxel. Los grosores se dan en píxeles a ese tamaño y no se achican con s.
 *
 * Matemática que los dibujos respetan:
 *   ReLU     0 para x < 0 e identidad para x > 0: tramo plano sobre el eje, quiebre en el origen, rampa a 45°.
 *   SiLU     x·σ(x) muestreada de la función. El eje «y» está estirado (4.9 unidades de dibujo por unidad, contra 1.75
 *            en «x») para que el valle (mínimo ≈ −0.278 en x ≈ −1.28) se vea a 15 px; a la izquierda vuelve a 0 desde abajo.
 *   GELU     x·Φ(x) muestreada, con el mismo estiramiento (mínimo ≈ −0.17 en x ≈ −0.75).
 *   Softmax  barras positivas cuyas alturas (0.14, 0.60, 0.26) suman 1.
 *   Norma    RMSNorm solo cambia la escala: el vector sale del origen, conserva su dirección y llega justo al borde
 *            de la bola de radio fijo (el cuarto de disco); no hay corrimiento del origen.
 *   Máscara  causal: la fila i ve las columnas j ≤ i (triángulo inferior); el resto queda tapado.
 *   Cuantiz. el punto hueco queda unido a la entrada más cercana del codebook (distancias 7.3 contra 8.1 y 11.3).
 *   Pérdida  parábola (ŷ − y)²: el fondo es el objetivo y la bolita, apoyada en la pared, la predicción.
 */
(function () {
  "use strict";
  var B = window.BASE;
  var TINTA = B.C.ink, BLANCO = B.C.white, GRIS = "#9D9EA8", GRIS_SOBRE_OSCURO = "#C9C9D1";

  function r2(v) { return Math.round(v * 100) / 100; }
  function sigma(x) { return 1 / (1 + Math.exp(-x)); }
  function silu(x) { return x * sigma(x); }
  function tanh(x) { var e = Math.exp(2 * x); return (e - 1) / (e + 1); }
  // Distribución normal acumulada (Abramowitz y Stegun 26.2.17), para GELU(x) = x·Φ(x).
  function fi(x) {
    var t = 1 / (1 + 0.2316419 * Math.abs(x));
    var q = 0.3989422804 * Math.exp(-x * x / 2) * t *
      (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return x >= 0 ? 1 - q : q;
  }
  function gelu(x) { return x * fi(x); }
  // Curva muestreada: fx(u), fy(u) en unidades de dibujo, u de u0 a u1.
  function muestras(fx, fy, u0, u1, n) {
    var t = [], i, u;
    for (i = 0; i <= n; i += 1) { u = u0 + (u1 - u0) * i / n; t.push(i ? "L" : "M", fx(u), fy(u)); }
    return t;
  }

  /* Pluma: traduce las unidades de dibujo al cuadrado de lado s centrado en (cx, cy). */
  function pluma(g, cx, cy, s) {
    var k = s / 15;
    var raiz = B.el(g, "g", { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" });
    function X(u) { return r2(cx + u * k); }
    function Y(u) { return r2(cy + u * k); }
    // t: lista plana de comandos de path con coordenadas en unidades de dibujo (M, L, H, V, C, Q, A, Z).
    function d(t) {
      var out = [], i = 0, c, n, j, seg;
      while (i < t.length) {
        c = t[i]; i += 1;
        if (c === "Z") { out.push("Z"); continue; }
        if (c === "H") { out.push("H" + X(t[i])); i += 1; continue; }
        if (c === "V") { out.push("V" + Y(t[i])); i += 1; continue; }
        if (c === "A") {
          out.push("A" + r2(t[i] * k) + "," + r2(t[i + 1] * k) + " " + t[i + 2] + " " + t[i + 3] + "," + t[i + 4] + " " + X(t[i + 5]) + "," + Y(t[i + 6]));
          i += 7; continue;
        }
        n = c === "C" ? 3 : c === "Q" ? 2 : 1;
        seg = c;
        for (j = 0; j < n; j += 1) { seg += (j ? " " : "") + X(t[i]) + "," + Y(t[i + 1]); i += 2; }
        out.push(seg);
      }
      return out.join(" ");
    }
    var api = {
      trazo: function (t, color, w) { return B.el(raiz, "path", { d: d(t), stroke: color, "stroke-width": r2(w) }); },
      // forma llena; borde (px) le redondea las esquinas con un trazo del mismo color
      lleno: function (t, color, borde) {
        return B.el(raiz, "path", { d: d(t), fill: color, stroke: borde ? color : null, "stroke-width": borde ? r2(borde) : null });
      },
      punto: function (x, y, r, color) { return B.el(raiz, "circle", { cx: X(x), cy: Y(y), r: r2(r * k), fill: color }); },
      anillo: function (x, y, r, color, w) { return B.el(raiz, "circle", { cx: X(x), cy: Y(y), r: r2(r * k), stroke: color, "stroke-width": r2(w) }); },
      celda: function (x, y, lado, color, rx) {
        return B.el(raiz, "rect", { x: X(x - lado / 2), y: Y(y - lado / 2), width: r2(lado * k), height: r2(lado * k), rx: r2((rx === undefined ? 0.8 : rx) * k), fill: color });
      },
      caja: function (x0, y0, x1, y1, rx, color) {
        return B.el(raiz, "rect", { x: X(x0), y: Y(y0), width: r2((x1 - x0) * k), height: r2((y1 - y0) * k), rx: r2(rx * k), fill: color });
      },
      marco: function (x0, y0, x1, y1, rx, color, w) {
        return B.el(raiz, "rect", { x: X(x0), y: Y(y0), width: r2((x1 - x0) * k), height: r2((y1 - y0) * k), rx: r2(rx * k), stroke: color, "stroke-width": r2(w) });
      },
      // punta de flecha: dos patas que salen de (x, y) hacia atrás; ang es la dirección de avance
      punta: function (x, y, ang, largo, color, w, ap) {
        ap = ap || 0.75;
        return api.trazo(["M", x - largo * Math.cos(ang - ap), y - largo * Math.sin(ang - ap), "L", x, y,
          "L", x - largo * Math.cos(ang + ap), y - largo * Math.sin(ang + ap)], color, w);
      }
    };
    return api;
  }

  /* Curva de una activación sobre sus ejes. Devuelve { ox, oy, t, eje }: origen, comandos de la curva y los tramos
     del eje x que la curva deja libres (los usa la versión de una sola tinta, que no puede separar eje y curva por tono). */
  function curvaActivacion(variante) {
    var ox, oy, a, b;
    if (variante === "relu") {
      ox = -0.8; oy = 3.8;
      return { ox: ox, oy: oy, eje: [[ox + 3.6, 6.6]], t: ["M", -6.4, oy, "L", ox, oy, "L", ox + 7.1, oy - 7.1] };
    }
    if (variante === "silu" || variante === "swish") {
      ox = 2.5; oy = 3.0; a = 1.75; b = 4.9;
      return { ox: ox, oy: oy, eje: [[ox + 1.6, 6.6]], t: muestras(function (u) { return ox + a * u; }, function (u) { return oy - b * silu(u); }, -5, 2.107, 40) };
    }
    if (variante === "gelu") {
      ox = 2.0; oy = 3.0; a = 2.1; b = 4.9;
      return { ox: ox, oy: oy, eje: [[ox + 1.8, 6.6]], t: muestras(function (u) { return ox + a * u; }, function (u) { return oy - b * gelu(u); }, -4, 1.93, 40) };
    }
    if (variante === "sigmoid" || variante === "sigmoide") {
      ox = 0; oy = 4.5;
      return { ox: ox, oy: oy, eje: [[0.4, 6.6]], t: muestras(function (u) { return u; }, function (u) { return oy - 9 * sigma(u / 1.2); }, -6.2, 6.2, 36) };
    }
    // genérica y tanh: curva en S que pasa por el origen
    ox = 0; oy = 0;
    return { ox: ox, oy: oy, eje: [[-6.6, -2.0], [2.0, 6.6]], t: muestras(function (u) { return u; }, function (u) { return -4.6 * tanh(u / 1.9); }, -6.2, 6.2, 36) };
  }

  /*
   * El dibujo de cada tipo. e = { a, b, f, mono, fondo }:
   *   a     color de lo que actúa          b      color del contexto (en mono, el mismo que a)
   *   f     factor de grosor (1 a s = 15)  mono   una sola tinta: el contexto se distingue por trazo fino o forma chica
   *   fondo (solo mono) color sobre el que se estampa, para calar una forma dentro de otra llena
   * Con s >= 18 («rico») la suma muestra el nudo como el operador de la lámina; más chico, como un punto.
   * Signos: solo dos tipos llevan uno, y como marca secundaria: el × del producto y el + del nudo de la suma.
   */
  function dibuja(g, tipo, cx, cy, s, e, variante) {
    var p = pluma(g, cx, cy, s), a = e.a, b = e.b, mono = e.mono, rico = s >= 18;
    function w(x) { return x * e.f; }
    var M = w(mono ? 1.9 : 1.8);                                  // trazo principal
    function ctx(x) { return w(mono ? 1.2 : x); }                 // trazo de contexto
    var t, i, j, q, c, sg, ux, uy, dist;

    switch (tipo) {

    /* ---------- módulos ---------- */
    case "encoder":   // embudo: de la entrada ancha a la representación angosta
    case "decoder":   // el embudo al revés: de la representación a la salida
      sg = tipo === "encoder" ? 1 : -1;
      t = ["M", -6 * sg, -5.6, "L", 6 * sg, -2.3, "L", 6 * sg, 2.3, "L", -6 * sg, 5.6, "Z"];
      if (mono) p.lleno(t, a, w(1.2)); else p.trazo(t, a, M);
      break;

    case "bloque":    // un marco con las dos subcapas adentro: feed forward arriba, atención abajo
      p.marco(-6, -6, 6, 6, 2.2, a, w(mono ? 1.6 : 1.8));
      p.trazo(["M", -2.5, -2.2, "L", 2.5, -2.2], b, w(2.4));
      p.trazo(["M", -2.5, 2.2, "L", 2.5, 2.2], a, w(2.4));
      break;

    case "predictor": // de lo visible (celda llena) a lo que falta (celda hueca)
      p.celda(-4.2, 4.3, 5, a, 1.2);
      p.marco(2.45, 2.55, 5.95, 6.05, 0.9, a, w(1.5));
      p.trazo(["M", -4.2, 1.6, "L", -4.2, -1, "C", -4.2, -7, 4.2, -7, 4.2, -1.2, "L", 4.2, -0.5], a, M);
      p.punta(4.2, -0.5, Math.PI / 2, 2.9, a, M);
      break;

    case "mlp":       // red chica con capa oculta: lineal, activación, lineal
      q = [[0, -5.2], [0, 0], [0, 5.2]];
      for (i = 0; i < 3; i += 1) p.trazo(["M", -5.6, 0, "L", q[i][0], q[i][1], "L", 5.6, 0], a, w(mono ? 1.25 : 1.4));
      p.punto(-5.6, 0, 1.9, a); p.punto(5.6, 0, 1.9, a);
      for (i = 0; i < 3; i += 1) p.punto(q[i][0], q[i][1], 1.9, a);
      break;

    /* ---------- capas con pesos ---------- */
    case "embedding": // una tabla de filas; la fila elegida sale
      p.trazo(["M", -6, -4.7, "L", 0.4, -4.7], b, ctx(2.0));
      p.trazo(["M", -6, 4.7, "L", 0.4, 4.7], b, ctx(2.0));
      p.trazo(["M", -6, 0, "L", 5.8, 0], a, M);
      p.punta(5.8, 0, 0, 3.3, a, M);
      break;

    case "posicion":  // una onda que da un valor distinto a cada posición de la secuencia
      p.trazo(muestras(function (u) { return u; }, function (u) { return -2.4 - 3.0 * Math.sin((u + 6.1) / 12.2 * 2 * Math.PI); }, -6.1, 6.1, 40), a, M);
      for (i = -1; i <= 1; i += 1) p.punto(i * 5, 5.1, mono ? 1.3 : 1.4, b);
      break;

    case "lineal":    // cada entrada conectada con cada salida: los pesos
      q = [[-5.2, -4.3], [-5.2, 4.3], [5.2, -4.3], [5.2, 4.3]];
      for (i = 0; i < 2; i += 1) for (j = 2; j < 4; j += 1) p.trazo(["M", q[i][0], q[i][1], "L", q[j][0], q[j][1]], a, w(mono ? 1.3 : 1.4));
      for (i = 0; i < 4; i += 1) p.punto(q[i][0], q[i][1], 1.9, a);
      break;

    case "conv":      // una ventana chica (el kernel) sobre una grilla
      if (mono) {
        p.caja(-6.4, -6.4, 1.7, 1.7, 1.6, a);
        q = [[4.7, -4.7], [4.7, 0], [4.7, 4.7], [0, 4.7], [-4.7, 4.7]];
        for (i = 0; i < q.length; i += 1) p.celda(q[i][0], q[i][1], 3.1, a, 0.8);
      } else {
        for (i = -1; i <= 1; i += 1) for (j = -1; j <= 1; j += 1) p.celda(i * 4.6 + 0.4, j * 4.6 + 0.4, 3.3, b, 0.8);
        p.marco(-6.1, -6.1, 2.7, 2.7, 2.2, a, M);
      }
      break;

    /* ---------- mezcla ---------- */
    case "atencion":  // el último token mira a los anteriores con pesos distintos
      p.trazo(["M", 5.2, 2.6, "C", 5.2, -8.2, -5.2, -8.2, -5.2, 2.6], b, ctx(1.7));
      p.trazo(["M", 5.2, 2.6, "C", 5.2, -2.6, 0, -2.6, 0, 2.6], a, w(mono ? 2.0 : 1.8));
      p.punto(-5.2, 4.9, 1.9, b); p.punto(0, 4.9, 1.9, b); p.punto(5.2, 4.9, 1.9, a);
      break;

    /* ---------- no linealidades ---------- */
    case "activacion":
      c = curvaActivacion(variante);
      if (mono) {   // una sola tinta: solo el eje x, y solo donde la curva lo deja libre
        for (i = 0; i < c.eje.length; i += 1) p.trazo(["M", c.eje[i][0], c.oy, "L", c.eje[i][1], c.oy], a, w(1.2));
      } else {
        p.trazo(["M", -6.6, c.oy, "L", 6.6, c.oy, "M", c.ox, -6.6, "L", c.ox, 6.6], b, w(1.2));
      }
      p.trazo(c.t, a, w(mono ? 2.0 : 1.9));
      break;

    case "softmax":   // barras positivas que suman 1 (0.14, 0.60, 0.26 de una unidad de 19)
      q = [[-4.5, 2.7], [0, 11.4], [4.5, 4.9]];
      if (mono) {
        for (i = 0; i < 3; i += 1) p.caja(q[i][0] - 1.5, 6.1 - q[i][1] * 12 / 11.4, q[i][0] + 1.5, 6.1, 0.9, a);
      } else {
        for (i = 0; i < 3; i += 1) p.caja(q[i][0] - 1.5, 5.5 - q[i][1], q[i][0] + 1.5, 5.5, 0.9, a);
        p.trazo(["M", -6.3, 6.1, "L", 6.3, 6.1], b, w(1.3));
      }
      break;

    /* ---------- normalización ---------- */
    case "norma":     // el vector conserva su dirección y se acorta hasta el borde de la bola de radio fijo
      if (mono) {
        p.lleno(["M", -6.2, 6.2, "L", -6.2, -5.6, "A", 11.8, 11.8, 0, 0, 1, 5.6, 6.2, "Z"], a, w(0.8));
        p.trazo(["M", -4.4, 4.4, "L", 0.7, -0.7], e.fondo, w(1.7));
        p.punto(0.7, -0.7, 2.1, e.fondo);
      } else {
        p.lleno(["M", -6.2, 6.2, "L", -6.2, -3.0, "A", 9.2, 9.2, 0, 0, 1, 3.0, 6.2, "Z"], b, w(0.8));
        p.trazo(["M", 2.2, -2.2, "L", 5.0, -5.0], b, w(1.5));   // de dónde venía: el vector original, más largo
        p.punto(5.0, -5.0, 1.5, b);
        p.trazo(["M", -6.2, 6.2, "L", 0.3, -0.3], a, M);
        p.punto(0.3, -0.3, 2.2, a);
      }
      break;

    /* ---------- combinación ---------- */
    case "suma":      // el camino principal pasa por la subcapa; el desvío la rodea y vuelve a entrar: suma residual
      p.trazo(["M", -2.8, 5.6, "H", 2.4, "Q", 4.8, 5.6, 4.8, 3.2, "V", -1.2, "Q", 4.8, -3.6, 2.4, -3.6, "H", rico ? 0.2 : -2.8], b, ctx(1.7));
      p.celda(-2.8, 2.0, 3.8, a, 0.9);
      if (rico) {   // el nudo, como el operador de la lámina
        p.trazo(["M", -2.8, 6.4, "V", 2.0, "M", -2.8, 0.1, "V", -0.6], a, M);
        p.anillo(-2.8, -3.6, 2.9, a, w(mono ? 1.3 : 1.4));
        p.trazo(["M", -4.3, -3.6, "H", -1.3, "M", -2.8, -5.1, "V", -2.1], a, w(1.1));
      } else {
        p.trazo(["M", -2.8, 6.4, "V", -6.4], a, M);
        p.punto(-2.8, -3.6, 2.1, a);
      }
      break;

    case "producto":  // dos vectores multiplicados celda a celda
      for (i = -1; i <= 1; i += 1) { p.celda(-5.4, i * 4.5, 3.0, b, 0.7); p.celda(5.4, i * 4.5, 3.0, b, 0.7); }
      p.trazo(["M", -1.7, -1.7, "L", 1.7, 1.7, "M", -1.7, 1.7, "L", 1.7, -1.7], a, w(mono ? 1.6 : 1.7));
      break;

    case "concat":    // dos tensores pegados lado a lado
      p.caja(-6.6, -4.6, 0.2, 4.6, 1.5, b);
      if (mono) p.marco(2.05, -3.85, 5.85, 3.85, 0.9, a, w(1.5)); else p.caja(1.3, -4.6, 6.6, 4.6, 1.5, a);
      break;

    case "pooling":   // una región de cuatro celdas se reduce a un solo valor
      if (mono) {
        for (i = -1; i <= 1; i += 2) for (j = -1; j <= 1; j += 2) {
          p.lleno(["M", 6.0 * i, 6.0 * j, "H", 1.05 * i, "V", 3.8 * j, "H", 3.8 * i, "V", 1.05 * j, "H", 6.0 * i, "Z"], a, w(0.6));
        }
        p.celda(0, 0, 4.0, a, 0.9);
      } else {
        for (i = -1; i <= 1; i += 2) for (j = -1; j <= 1; j += 2) p.celda(3.4 * i, 3.4 * j, 5.7, b, 1.3);
        p.celda(0, 0, 5.0, a, 1.2);
      }
      break;

    /* ---------- selección y azar ---------- */
    case "mascara":   // máscara causal: la fila i ve las columnas j ≤ i; lo demás queda tapado
      for (i = 0; i < 3; i += 1) for (j = 0; j < 3; j += 1) {
        if (j <= i) p.celda((j - 1) * 4.6, (i - 1) * 4.6, 3.5, a, 0.8);
        else if (mono) p.punto((j - 1) * 4.6, (i - 1) * 4.6, 0.85, a);
        else p.celda((j - 1) * 4.6, (i - 1) * 4.6, 3.5, b, 0.8);
      }
      break;

    case "muestreo":  // una distribución y el valor que se saca de ella; en mono, un dado
      if (mono) {
        p.caja(-5.9, -5.9, 5.9, 5.9, 2.6, a);
        q = [[-2.9, -2.9], [2.9, -2.9], [0, 0], [-2.9, 2.9], [2.9, 2.9]];
        for (i = 0; i < q.length; i += 1) p.punto(q[i][0], q[i][1], 1.25, e.fondo);
        break;
      }
      p.trazo(muestras(function (u) { return u; }, function (u) { return 5.4 - 10.6 * Math.exp(-u * u / 10.125); }, -6.4, 6.4, 40), b, ctx(1.6));
      uy = 5.4 - 10.6 * Math.exp(-2.4 * 2.4 / 10.125);
      p.trazo(["M", 2.4, 5.6, "L", 2.4, uy], a, M);
      p.punto(2.4, uy, 2.1, a);
      break;

    case "cuantizacion": // el punto hueco queda unido a la entrada más cercana del codebook
      q = [[-5.0, -4.6], [-5.0, 4.4], [4.4, -3.8]];      // codebook; la última es la elegida
      c = [3.0, 3.4];                                      // el vector de entrada
      dist = Math.sqrt((q[2][0] - c[0]) * (q[2][0] - c[0]) + (q[2][1] - c[1]) * (q[2][1] - c[1]));
      ux = (q[2][0] - c[0]) / dist; uy = (q[2][1] - c[1]) / dist;
      p.punto(q[0][0], q[0][1], 2.0, b); p.punto(q[1][0], q[1][1], 2.0, b);
      p.trazo(["M", c[0] + ux * 2.1, c[1] + uy * 2.1, "L", q[2][0], q[2][1]], a, w(1.7));
      p.punto(q[2][0], q[2][1], 2.2, a);
      p.anillo(c[0], c[1], 2.1, a, w(1.5));
      break;

    /* ---------- entrenamiento ---------- */
    case "perdida":   // el valle de la pérdida: el fondo es el objetivo, la bolita es la predicción y su altura, la pérdida
      p.trazo(["M", -6, -5.3, "Q", 0, 15.5, 6, -5.3], b, ctx(1.7));
      ux = -4.6; uy = 5.1 - 10.4 * (ux / 6) * (ux / 6);   // punto de la pared donde apoya la bolita
      c = -2 * 10.4 * ux / 36;                             // pendiente de la parábola en ese punto
      dist = Math.sqrt(1 + c * c);
      p.punto(ux + (c / dist) * 3.0, uy - (1 / dist) * 3.0, 2.2, a);
      break;

    case "stopgrad":  // hacia adelante pasa; el gradiente, de vuelta, choca con la barrera
      p.trazo(["M", -6.2, -3.7, "L", 6.1, -3.7], a, M);
      p.punta(6.1, -3.7, 0, 3.2, a, M);
      p.trazo(["M", 6.2, 3.7, "L", 0.9, 3.7], b, ctx(1.7));
      p.punta(0.9, 3.7, Math.PI, 3.0, b, ctx(1.7));
      p.trazo(["M", -2.0, 1.0, "L", -2.0, 6.4], a, w(2.0));
      break;

    case "ema":       // una serie que salta y su promedio móvil, que la sigue despacio
      p.trazo(["M", -6.2, 0.2, "L", -4.1, -3.8, "L", -2.0, -0.6, "L", 0.1, -4.9, "L", 2.2, -1.6, "L", 4.3, -6.0, "L", 6.2, -3.4], b, ctx(1.5));
      p.trazo(["M", -6.2, 5.3, "C", -2.0, 5.3, 2.2, 4.2, 6.2, 2.0], a, w(mono ? 2.0 : 1.9));
      break;

    default:          // tipo desconocido: un punto, para no dejar la ficha vacía
      p.punto(0, 0, 2.2, a);
    }
  }

  /* ---------- 21. Trazo grueso ---------- */
  function estilo21(s, tono) {
    var oscuro = tono === "oscuro";
    return { a: oscuro ? BLANCO : TINTA, b: oscuro ? GRIS_SOBRE_OSCURO : GRIS, f: Math.max(1, s * 0.105 / 1.8), mono: false };
  }
  window.ICONOS.push({
    n: 21, modulos: true, id: "trazo-grueso", nombre: "Trazo grueso",
    idea: "Pictogramas de contorno grueso y redondeado que dibujan el mecanismo de cada componente: en tinta lo que actúa y en gris el contexto sobre el que actúa.",
    glifo: function (g, tipo, cx, cy, s, tono, variante) { dibuja(g, tipo, cx, cy, s, estilo21(s, tono), variante); }
  });

  /* ---------- 22. Sello ---------- */
  function estilo22(s, color, fondo) {
    return { a: color, b: color, fondo: fondo, f: Math.max(1, s * 0.118 / 1.7), mono: true };
  }
  // El sello: cuadrado redondeado de tinta con un filete blanco que lo despega de la caja, y el glifo en blanco.
  function sello(g, tipo, cx, cy, t, variante) {
    var h = t / 2 + 0.8;
    B.el(g, "rect", { x: r2(cx - h), y: r2(cy - h), width: r2(2 * h), height: r2(2 * h), rx: r2(t * 0.3 + 0.8), fill: BLANCO });
    B.el(g, "rect", { x: r2(cx - t / 2), y: r2(cy - t / 2), width: t, height: t, rx: r2(t * 0.3), fill: TINTA });
    dibuja(g, tipo, cx, cy, t * 0.72, estilo22(t * 0.72, BLANCO, TINTA), variante);
  }
  window.ICONOS.push({
    n: 22, modulos: true, id: "sello", nombre: "Sello",
    idea: "Sello de tinta: el mecanismo de cada componente reducido a formas llenas y estampado en blanco sobre una ficha negra, con trazo grueso para lo que actúa y fino para el contexto.",
    glifo: function (g, tipo, cx, cy, s, tono, variante) {
      var oscuro = tono === "oscuro";
      dibuja(g, tipo, cx, cy, s, estilo22(s, oscuro ? BLANCO : TINTA, oscuro ? B.C.dark : BLANCO), variante);
    },
    ficha: function (g, tipo, cx, cy, t, variante) { sello(g, tipo, cx, cy, t, variante); },
    muestra: function (g, t, cx, cy) { sello(g, t.id, cx, cy, 26, t.variante); }
  });
})();
