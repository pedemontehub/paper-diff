/*
 * Familias 25 y 26 de íconos por tipo de componente (contrato: cabecera de base.js).
 *   25 «Rejilla de tensor»: cada ícono es una rejilla de celdas (tinta + tres grises) que muestra qué le pasa al tensor.
 *   26 «Matriz»: pictogramas de álgebra lineal, corchetes con entradas cuadradas.
 * Las dos dibujan el mismo glifo con dos juegos de medidas enteras, uno para 15 px (ficha) y otro para 22 px (alfabeto y
 * tarjeta), y ajustan el origen a la retícula de píxeles del dispositivo para que las celdas salgan nítidas también a 1x.
 */
(function () {
  "use strict";
  var B = window.BASE, el = B.el;
  var K = "#111111", D = "#6B6B6B", M = "#A6A6A6", L = "#D0D0D0";
  var TONO = { K: K, D: D, M: M, L: L };

  function R(g, x, y, w, h, f, rx) { el(g, "rect", { x: x, y: y, width: w, height: h, rx: rx || 0, fill: f }); }
  function hueco(g, x, y, w, h, sw, rx, color) {
    el(g, "rect", { x: x + sw / 2, y: y + sw / 2, width: w - sw, height: h - sw, rx: rx || 0, fill: "none", stroke: color || K, "stroke-width": sw });
  }
  function r1(v) { return Math.round(v * 10) / 10; }
  /* Ajuste a la retícula de píxeles del dispositivo: a 1x cae en píxeles enteros (celdas nítidas, a costa de medio píxel
     de descentrado en los glifos de lado impar); a 2x o más queda centrado exacto. */
  function px(v) {
    var d = window.devicePixelRatio, q = d > 1 ? Math.min(4, Math.round(d)) : 1;
    return Math.round(v * q) / q;
  }

  /* Funciones de activación, para dibujarlas con su forma real. */
  function sig(x) { return 1 / (1 + Math.exp(-x)); }
  function tanh(x) { var a = Math.exp(x), b = Math.exp(-x); return (a - b) / (a + b); }
  var FN = {
    relu: function (x) { return x > 0 ? x : 0; },
    silu: function (x) { return x * sig(x); },
    gelu: function (x) { return 0.5 * x * (1 + tanh(0.7978845608 * (x + 0.044715 * x * x * x))); }
  };
  FN.swish = FN.silu;
  /* Curva y = f(x) con el origen en (ox, oy) y escalas sx, sy (px por unidad), de xa a xb. */
  function curva(g, f, ox, oy, sx, sy, xa, xb, lw, quiebre) {
    var d = "", n = quiebre ? 2 : 28, i, x;
    if (quiebre) d = "M" + r1(ox + xa * sx) + "," + r1(oy - f(xa) * sy) + " L" + r1(ox) + "," + r1(oy) + " L" + r1(ox + xb * sx) + "," + r1(oy - f(xb) * sy);
    else for (i = 0; i <= n; i++) { x = xa + (xb - xa) * i / n; d += (i ? " L" : "M") + r1(ox + x * sx) + "," + r1(oy - f(x) * sy); }
    el(g, "path", { d: d, fill: "none", stroke: K, "stroke-width": lw, "stroke-linecap": "round", "stroke-linejoin": quiebre ? "miter" : "round" });
  }

  /* =====================================================================================================
   * 25. Rejilla de tensor
   * ===================================================================================================== */
  function met25(s) {
    var big = s >= 19, f = Math.max(1, Math.round(s / (big ? 22 : 15)));
    return big ? { c3: 6 * f, g3: 2 * f, c4: 4 * f, g4: 2 * f, rx: 1 * f, sw: 1.5 * f, lw: 1.8 * f }
               : { c3: 4 * f, g3: 1 * f, c4: 3 * f, g4: 1 * f, rx: 0.5 * f, sw: 1.2 * f, lw: 1.4 * f };
  }
  function rej(g, cx, cy, cols, rows, c, gp, rx) {
    var p = c + gp, x0 = px(cx - (cols * c + (cols - 1) * gp) / 2), y0 = px(cy - (rows * c + (rows - 1) * gp) / 2);
    var q = {
      x: x0, y: y0, p: p, c: c,
      cel: function (i, j, f, ci, rj) { R(g, x0 + i * p, y0 + j * p, c + ((ci || 1) - 1) * p, c + ((rj || 1) - 1) * p, TONO[f] || f, rx); },
      hue: function (i, j, sw) { hueco(g, x0 + i * p, y0 + j * p, c, c, sw, rx); },
      pat: function (filas) {
        for (var j = 0; j < filas.length; j++) for (var i = 0; i < filas[j].length; i++) if (TONO[filas[j].charAt(i)]) q.cel(i, j, filas[j].charAt(i));
      }
    };
    return q;
  }

  function glifo25(g, tipo, cx, cy, s, tono, variante) {
    var m = met25(s), q, i, j, k, n, T, w, x0, y0;
    function q3(c, r) { return rej(g, cx, cy, c, r, m.c3, m.g3, m.rx); }
    function q4(c, r) { return rej(g, cx, cy, c, r, m.c4, m.g4, m.rx); }
    switch (tipo) {
      case "encoder":       // embudo: muchas celdas claras se comprimen en una oscura
        q = q4(4, 4); T = ["L", "M", "D", "K"];
        for (i = 0; i < 4; i++) for (k = 0; k < 4 - i; k++) q.cel(i, i / 2 + k, T[i]);
        break;
      case "decoder":       // escalera autoregresiva: cada paso ve lo anterior (gris) y agrega un token (tinta)
        q = q4(4, 4);
        for (j = 0; j < 4; j++) for (i = 0; i <= j; i++) q.cel(i, j, i === j ? "K" : "M");
        break;
      case "bloque":        // minimapa del bloque: atención (oscura) abajo, feed forward (gris) arriba, carril residual al costado
        q = q4(4, 4); q.cel(0, 0, "M", 3, 2); q.cel(0, 2, "K", 3, 2); q.cel(3, 0, "D", 1, 4);
        break;
      case "predictor":     // contexto visible (gris) y la parte que falta, por predecir (celdas huecas)
        q = q3(3, 3);
        for (j = 0; j < 3; j++) { q.cel(0, j, "M"); q.cel(1, j, "M"); q.hue(2, j, m.sw); }
        break;
      case "mlp":           // angosto, ancho, angosto: expande, activa y vuelve a proyectar
        q = q4(4, 4);
        for (k = 0; k < 4; k++) q.cel(1.5, k, "K");
        for (k = 1; k < 3; k++) { q.cel(0, k, "M"); q.cel(3, k, "M"); }
        break;
      case "embedding":     // tabla alta con una fila elegida
        q = q4(3, 4);
        for (j = 0; j < 4; j++) for (i = 0; i < 3; i++) q.cel(i, j, j === 1 ? "K" : "L");
        break;
      case "posicion":      // cada columna (posición) con su propio tono, en orden
        q = q4(4, 4); T = ["L", "M", "D", "K"];
        for (j = 0; j < 4; j++) for (i = 0; i < 4; i++) q.cel(i, j, T[i]);
        break;
      case "lineal":        // matriz densa de pesos
        q3(3, 3).pat(["KKK", "KKK", "KKK"]);
        break;
      case "conv":          // ventana 2x2 que se desliza sobre la rejilla (estela gris)
        q4(4, 4).pat(["KKML", "KKML", "LLLL", "LLLL"]);
        break;
      case "atencion":      // mapa de pesos entre pares de posiciones
        q3(3, 3).pat(["KDL", "MKD", "LMK"]);
        break;
      case "activacion":    // papel cuadriculado con la curva de la función; los ejes son las calles de la rejilla
        q = q3(3, 3); q.pat(["LLL", "LLL", "LLL"]);
        T = 3 * m.c3 + 2 * m.g3; w = 2 * m.c3 + 1.5 * m.g3;
        if (FN[variante]) curva(g, FN[variante], q.x + w, q.y + w, w / 3.8, w / 1.8, -3.55, 1.68, m.lw, variante === "relu");
        else curva(g, tanh, q.x + T / 2, q.y + T / 2, T / 5.6, T / 2 - m.lw / 2 - 0.3, -2.55, 2.55, m.lw);
        break;
      case "softmax":       // barras, todas positivas, con un pico
        q = q4(4, 4); T = [1, 4, 2, 1];
        for (i = 0; i < 4; i++) for (k = 0; k < T[i]; k++) q.cel(i, 3 - k, "K");
        break;
      case "norma":         // columnas de alturas dispares llevadas al mismo nivel (lo que sobra queda en gris claro)
        q = q4(4, 4); T = [4, 2, 3, 1];
        for (i = 0; i < 4; i++) for (k = 0; k < Math.max(T[i], 2); k++) q.cel(i, 3 - k, k < 2 ? "K" : "L");
        break;
      case "suma":          // signo más hecho de celdas
        q3(3, 3).pat(["LKL", "KKK", "LKL"]);
        break;
      case "producto":      // signo por hecho de celdas
        q3(3, 3).pat(["KLK", "LKL", "KLK"]);
        break;
      case "concat":        // dos tensores pegados lado a lado
        q4(4, 3).pat(["KKMM", "KKMM", "KKMM"]);
        break;
      case "pooling":       // una región 2x2 se reduce a una sola celda
        n = 2 * m.c3 + m.g3; w = 2;
        x0 = px(cx - (n + w + m.c3) / 2); y0 = px(cy - n / 2);
        q = rej(g, x0 + n / 2, y0 + n / 2, 2, 2, m.c3, m.g3, m.rx); q.pat(["MM", "MM"]);
        R(g, x0 + n + w, y0 + Math.floor((n - m.c3) / 2), m.c3, m.c3, K, m.rx);
        break;
      case "mascara":       // posiciones tapadas en negro
        q4(4, 4).pat(["LKLK", "KLLL", "LLKK", "LKLL"]);
        break;
      case "muestreo":      // distribución en gris y la barra que salió sorteada, en tinta
        q = q4(4, 4); T = [2, 4, 3, 1];
        for (i = 0; i < 4; i++) for (k = 0; k < T[i]; k++) q.cel(i, 3 - k, i === 2 ? "K" : "M");
        break;
      case "cuantizacion":  // cuatro códigos en la rejilla; el vector suelto (gris) salta al más cercano (tinta)
        q = q3(3, 3); q.cel(0, 0, "L"); q.cel(2, 0, "K"); q.cel(0, 2, "L"); q.cel(2, 2, "L");
        R(g, q.x + Math.round(1.2 * q.p), q.y + Math.round(0.8 * q.p), m.c3, m.c3, D, m.rx);
        break;
      case "perdida":       // predicción y objetivo fila por fila; la fila que no coincide resalta
        T = 3 * m.c3 + 2 * m.g3; w = (T - 2) / 2; x0 = px(cx - T / 2); y0 = px(cy - T / 2);
        for (j = 0; j < 3; j++) {
          k = y0 + j * (m.c3 + m.g3);
          R(g, x0, k, w, m.c3, j === 1 ? K : M, m.rx);
          if (j === 1) hueco(g, x0 + w + 2, k, w, m.c3, m.sw, m.rx); else R(g, x0 + w + 2, k, w, m.c3, M, m.rx);
        }
        break;
      case "stopgrad":      // carril de ida (arriba) que pasa de largo; carril de vuelta (abajo) que choca con un muro
        q = q4(4, 4); T = m.c4; w = q.p; x0 = q.x; y0 = q.y; n = T / 3;
        for (i = 0; i < 3; i++) R(g, x0 + i * w, y0 + n, T, T, D, m.rx);
        el(g, "path", { d: "M" + (x0 + 3 * w) + "," + (y0 + n - 1) + " L" + (x0 + 3 * w + T) + "," + (y0 + n + T / 2) + " L" + (x0 + 3 * w) + "," + (y0 + n + T + 1) + " Z", fill: K });
        k = y0 + 3 * w - 2 * n;
        R(g, x0 + 2 * w, k, T, T, M, m.rx); R(g, x0 + 3 * w, k, T, T, M, m.rx);
        el(g, "path", { d: "M" + (x0 + 2 * w - n) + "," + (k - 1) + " L" + (x0 + 2 * w - n - T) + "," + (k + T / 2) + " L" + (x0 + 2 * w - n) + "," + (k + T + 1) + " Z", fill: M });
        R(g, x0 + n, k - 2 * n, 2 * n, T + 4 * n, K, m.rx);
        break;
      case "ema":           // los pesos (tinta) y su copia rezagada, más tenue, detrás
        q = q3(3, 3); q.cel(1, 0, "M"); q.cel(2, 0, "M"); q.cel(2, 1, "M");
        q.cel(0, 1, "K"); q.cel(1, 1, "K"); q.cel(0, 2, "K"); q.cel(1, 2, "K");
        break;
      default:
        q3(3, 3).pat(["LLL", "LLL", "LLL"]);
    }
  }

  window.ICONOS.push({
    n: 25, id: "rejilla-tensor", nombre: "Rejilla de tensor", modulos: true,
    idea: "Cada ícono es una rejilla de celdas en tinta y tres grises que muestra qué le hace el componente a un tensor.",
    glifo: glifo25
  });

  /* =====================================================================================================
   * 26. Matriz
   * ===================================================================================================== */
  function met26(s) {
    var big = s >= 19, f = Math.max(1, Math.round(s / (big ? 22 : 15)));
    return big ? { S: 22 * f, e: 4 * f, gp: 2 * f, o: 3 * f, sw: 1.5 * f, ft: 3.8 * f, rx: 0.6 * f, pt: 2 * f, hw: 1.3 * f, big: true }
               : { S: 15 * f, e: 3 * f, gp: 1 * f, o: 2 * f, sw: 1.3 * f, ft: 2.6 * f, rx: 0.4 * f, pt: 1.6 * f, hw: 1.1 * f, big: false };
  }
  /* Par de corchetes alrededor de la caja de entradas (xe, ye, W, H); sobresalen m.o por lado. */
  function cor(g, xe, ye, W, H, m) {
    var xl = xe - m.o + m.sw / 2, xr = xe + W + m.o - m.sw / 2, yt = ye - m.o + m.sw / 2, yb = ye + H + m.o - m.sw / 2, f = m.ft - m.sw / 2;
    el(g, "path", {
      d: "M" + (xl + f) + "," + yt + " H" + xl + " V" + yb + " H" + (xl + f) + " M" + (xr - f) + "," + yt + " H" + xr + " V" + yb + " H" + (xr - f),
      fill: "none", stroke: K, "stroke-width": m.sw, "stroke-linejoin": "miter"
    });
  }
  /* Entrada en la celda (x, y): tono lleno ("K", "D", "M", "L"), "o" hueca o "." punto (entrada nula o no elegida). */
  function ent(g, x, y, m, k, lado) {
    var e = m.e, t;
    if (k === "o") hueco(g, x, y, e, e, m.hw, m.rx);
    else if (k === ".") R(g, x + (e - m.pt) / 2, y + (e - m.pt) / 2, m.pt, m.pt, D, m.pt / 4);
    else if (TONO[k]) { t = lado || e; R(g, x + px((e - t) / 2), y + px((e - t) / 2), t, t, TONO[k], m.rx); }
  }
  function mat(g, xe, ye, cols, rows, m, fn) {
    var p = m.e + m.gp, i, j;
    cor(g, xe, ye, cols * m.e + (cols - 1) * m.gp, rows * m.e + (rows - 1) * m.gp, m);
    for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) ent(g, xe + i * p, ye + j * p, m, fn(i, j));
  }
  var RUIDO = [[0.5, 1, 2], [4.5, 0, 3], [8.6, 2, 1.6], [1.4, 5.4, 1.6], [5.4, 4.8, 2], [8, 7, 3], [2, 8.4, 2.4], [5.8, 9.2, 1.6]];

  function glifo26(g, tipo, cx, cy, s, tono, variante) {
    var m = met26(s), S = m.S, e = m.e, p = m.e + m.gp, o = m.o, W3 = 3 * e + 2 * m.gp, H2 = 2 * e + m.gp;
    var X0 = px(cx - S / 2), Y0 = px(cy - S / 2), xe = X0 + o, ye = Y0 + o, xd = X0 + S - o - e, ym = Y0 + S / 2;
    var i, j, T, a, y1, f, sx, xb;
    function M3(fn) { mat(g, xe, ye, 3, 3, m, fn); }
    switch (tipo) {
      case "encoder":       // vector largo (entrada) que pasa a un vector corto y denso (representación)
        mat(g, xe, ye, 1, 3, m, function () { return "M"; });
        mat(g, xd, Y0 + (S - H2) / 2, 1, 2, m, function () { return "K"; });
        break;
      case "decoder":       // de la representación a la salida, que se genera entrada por entrada (la última, hueca, es la que sigue)
        mat(g, xe, Y0 + (S - H2) / 2, 1, 2, m, function () { return "K"; });
        mat(g, xd, ye, 1, 3, m, function (i2, j2) { return j2 < 2 ? "M" : "o"; });
        break;
      case "bloque":        // matriz por bloques: feed forward (gris) sobre atención (tinta)
        cor(g, xe, ye, W3, W3, m); a = (W3 - m.gp) / 2;
        R(g, xe, ye, W3, a, M, m.rx * 2); R(g, xe, ye + a + m.gp, W3, a, K, m.rx * 2);
        break;
      case "predictor":     // columnas conocidas y la columna que falta, por completar
        M3(function (i2) { return i2 < 2 ? "M" : "o"; });
        break;
      case "mlp":           // dimensiones 2, 3, 2: expande, activa y contrae
        cor(g, xe, ye, W3, W3, m);
        for (j = 0; j < 3; j++) ent(g, xe + p, ye + j * p, m, "K");
        for (j = 0; j < 2; j++) { ent(g, xe, ye + p / 2 + j * p, m, "M"); ent(g, xe + 2 * p, ye + p / 2 + j * p, m, "M"); }
        break;
      case "embedding":     // matriz con una fila seleccionada
        M3(function (i2, j2) { return j2 === 1 ? "K" : "."; });
        break;
      case "posicion":      // vector fila con entradas que crecen: primera, segunda, tercera
        T = m.big ? [3, 5, 6] : [2, 3, 4]; a = T[2]; y1 = px(cy - a / 2);
        cor(g, xe, y1, W3, a, m);
        for (i = 0, f = xe; i < 3; i++) { R(g, f, y1 + a - T[i], T[i], T[i], K, m.rx); f += T[i] + 1; }
        break;
      case "lineal":        // la matriz de pesos, densa
        M3(function () { return "K"; });
        break;
      case "conv":          // núcleo 2x2 apoyado en una esquina de la matriz
        M3(function (i2, j2) { return i2 < 2 && j2 < 2 ? "K" : "."; });
        break;
      case "atencion":      // diagrama de Hinton: el tamaño de cada entrada es el peso entre dos posiciones
        cor(g, xe, ye, W3, W3, m); T = m.big ? [4, 2.4, 1.4] : [3, 2, 1.2];
        for (j = 0; j < 3; j++) for (i = 0; i < 3; i++) ent(g, xe + i * p, ye + j * p, m, "K", T[Math.abs(i - j)]);
        break;
      case "activacion":    // la función que se aplica a cada entrada, dibujada entre los corchetes
        cor(g, xe, ye, W3, W3, m);
        if (FN[variante]) {
          a = Math.round(W3 * 0.7); y1 = Math.round(W3 * 0.72) - 0.5; sx = a / 3.8; xb = (W3 - a - 0.7) / sx;
          R(g, xe, ye + y1 - 0.5, W3, 1, M);
          curva(g, FN[variante], xe + a, ye + y1, sx, (y1 - 0.4) / xb, -3.45, xb, m.sw + 0.1, variante === "relu");
        } else curva(g, tanh, xe + W3 / 2, ye + W3 / 2, W3 / 5.6, W3 / 2 - 0.8, -2.45, 2.45, m.sw + 0.1);
        break;
      case "softmax":       // vector de probabilidades: barras positivas cuyas alturas suman el alto completo
        cor(g, xe, ye, W3, W3, m); T = m.big ? [3, 11, 2] : [2, 8, 1];
        for (i = 0; i < 3; i++) R(g, xe + i * p, ye + W3 - T[i], e, T[i], K, m.rx);
        break;
      case "norma":         // el vector entre barras dobles de norma
        a = m.big ? [0.75, 3.75, 7, 14.25, 17.25, 18] : [0.65, 3, 5, 10, 12.35, 13];
        f = px(cx - a[5] / 2);
        el(g, "path", {
          d: "M" + (f + a[0]) + "," + Y0 + " V" + (Y0 + S) + " M" + (f + a[1]) + "," + Y0 + " V" + (Y0 + S) + " M" + (f + a[3]) + "," + Y0 + " V" + (Y0 + S) + " M" + (f + a[4]) + "," + Y0 + " V" + (Y0 + S),
          fill: "none", stroke: K, "stroke-width": m.sw
        });
        for (j = 0; j < 3; j++) ent(g, f + a[2], ye + j * p, m, "K");
        break;
      case "suma": case "producto": case "perdida":   // el operador y el vector que se suma, multiplica o resta (el objetivo, hueco)
        mat(g, xd, ye, 1, 3, m, function () { return tipo === "perdida" ? "o" : "K"; });
        a = X0 + (S - e - 2 * o - (m.big ? 2 : 1)) / 2; f = m.big ? 3.5 : 2.5;
        if (tipo === "producto") el(g, "circle", { cx: a, cy: ym, r: m.big ? 2.5 : 1.9, fill: K });
        else el(g, "path", { d: "M" + (a - f) + "," + ym + " H" + (a + f) + (tipo === "suma" ? " M" + a + "," + (ym - f) + " V" + (ym + f) : ""), fill: "none", stroke: K, "stroke-width": m.sw + 0.2 });
        break;
      case "concat":        // dos vectores columna dentro de un mismo par de corchetes
        mat(g, px(cx - H2 / 2), ye, 2, 3, m, function (i2) { return i2 === 0 ? "K" : "M"; });
        break;
      case "pooling":       // una submatriz 2x2 que se reduce a un escalar
        mat(g, xe, Y0 + (S - H2) / 2, 2, 2, m, function () { return "M"; });
        R(g, X0 + S - e, Y0 + (S - e) / 2, e, e, K, m.rx);
        break;
      case "mascara":       // triangular inferior: lo de arriba de la diagonal queda apagado
        M3(function (i2, j2) { return i2 <= j2 ? "K" : "L"; });
        break;
      case "muestreo":      // vector aleatorio: entradas de tamaño y lugar irregulares
        cor(g, xe, ye, W3, W3, m); a = W3 / 11;
        for (i = 0; i < RUIDO.length; i++) R(g, xe + RUIDO[i][0] * a, ye + RUIDO[i][1] * a, RUIDO[i][2] * a, RUIDO[i][2] * a, i % 3 === 2 ? D : K, m.rx);
        break;
      case "cuantizacion":  // diccionario de códigos (puntos); el vector suelto (gris) cae en el código más cercano (tinta)
        cor(g, xe, ye, W3, W3, m); a = m.big ? 2 : 1;
        for (j = 0; j < 3; j++) for (i = 0; i < 3; i++) if (!(i === 1 && j === 1)) ent(g, xe + i * p, ye + j * p, m, i === 2 && j === 0 ? "K" : ".");
        R(g, xe + p + a, ye + p - a, e, e, M, m.rx);
        break;
      case "stopgrad":      // el vector pasa; lo que vuelve desde la derecha choca con una barra
        mat(g, xe, ye, 1, 3, m, function () { return "K"; });
        a = X0 + e + 2 * o + (m.big ? 2 : 1); f = m.big ? 3 : 2; y1 = m.big ? 4.5 : 3.2;
        R(g, a, Y0 + 1, f, S - 2, K, 0.5);
        el(g, "path", { d: "M" + (X0 + S - 0.8) + "," + (ym - y1) + " L" + (a + f + (m.big ? 2.2 : 1.6)) + "," + ym + " L" + (X0 + S - 0.8) + "," + (ym + y1), fill: "none", stroke: K, "stroke-width": m.sw, "stroke-linejoin": "round", "stroke-linecap": "round" });
        break;
      case "ema":           // la matriz con barra de promedio encima; las columnas se desvanecen hacia el pasado
        y1 = px(cy - (m.big ? 10 : 7));
        R(g, X0 + 1, y1, S - 2, m.sw, K, 0.5);
        mat(g, xe, y1 + (m.big ? 7 : 5), 3, 2, m, function (i2) { return ["L", "M", "K"][i2]; });
        break;
      default:
        M3(function () { return "."; });
    }
  }

  window.ICONOS.push({
    n: 26, id: "matriz", nombre: "Matriz", modulos: true,
    idea: "Pictogramas de álgebra lineal: corchetes con entradas cuadradas que muestran la operación como matriz o vector.",
    glifo: glifo26
  });
})();
