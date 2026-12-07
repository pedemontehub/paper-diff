/*
 * Íconos por tipo de componente, tanda E2: dos familias que dibujan el EFECTO del componente.
 *   23  «Efecto sobre una señal»   qué le hace el componente a una onda chica
 *   24  «Efecto sobre un vector»   qué le hace el componente a un gráfico de barras chico
 * Convención de las dos: la entrada va en gris, la salida en tinta. Coordenadas internas u, v en [-1, 1]
 * (v hacia arriba) dentro del cuadrado de lado s; los trazos no se achican con s.
 */
(function () {
  "use strict";
  var B = window.BASE;
  var INK = "#111111", GS = "#85858F", GL = "#D3D3D9", AUX = "#A3A3AC", WH = "#FFFFFF";
  var L = -0.86, R = 0.86, PI = Math.PI;

  function r2(n) { return Math.round(n * 100) / 100; }
  function M(cx, cy, s) {
    var h = s / 2;
    return { h: h, s: s, x: function (u) { return r2(cx + u * h); }, y: function (v) { return r2(cy - v * h); } };
  }
  function capa(g) { return B.el(g, "g", { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" }); }
  function trazo(g, d, col, w, dash) {
    return B.el(g, "path", { d: d, stroke: col, "stroke-width": w, "stroke-dasharray": dash || null, fill: "none" });
  }
  function curva(g, m, fn, u0, u1, n, col, w, dash) {
    var d = "", i, u;
    for (i = 0; i <= n; i++) { u = u0 + (u1 - u0) * i / n; d += (i ? "L" : "M") + m.x(u) + "," + m.y(fn(u)); }
    return trazo(g, d, col, w, dash);
  }
  function seg(g, m, u0, v0, u1, v1, col, w, dash) {
    return trazo(g, "M" + m.x(u0) + "," + m.y(v0) + "L" + m.x(u1) + "," + m.y(v1), col, w, dash);
  }
  function punto(g, m, u, v, r, col) { return B.el(g, "circle", { cx: m.x(u), cy: m.y(v), r: r, fill: col, stroke: "none" }); }
  function tri(g, m, pts, col) {
    var d = pts.map(function (p, i) { return (i ? "L" : "M") + m.x(p[0]) + "," + m.y(p[1]); }).join("") + "Z";
    return B.el(g, "path", { d: d, fill: col, stroke: col, "stroke-width": 0.6, "stroke-linejoin": "round" });
  }
  function caja(g, m, u0, v0, u1, v1, o) {
    o = o || {};
    return B.el(g, "rect", {
      x: m.x(Math.min(u0, u1)), y: m.y(Math.max(v0, v1)), width: r2(Math.abs(u1 - u0) * m.h), height: r2(Math.abs(v1 - v0) * m.h),
      rx: o.rx === undefined ? 0 : o.rx, fill: o.fill || "none", stroke: o.stroke || "none", "stroke-width": o.sw || null,
      "stroke-dasharray": o.dash || null
    });
  }
  // Seno con origen u0, período per (en unidades u), amplitud amp y centro c.
  function sn(u0, per, amp, c) { return function (u) { return c + amp * Math.sin(2 * PI * (u - u0) / per); }; }
  function marca(g, m, u, v, a, cruz, w) {   // marca secundaria: + o ×
    var d = cruz
      ? "M" + m.x(u - a) + "," + m.y(v - a) + "L" + m.x(u + a) + "," + m.y(v + a) + "M" + m.x(u - a) + "," + m.y(v + a) + "L" + m.x(u + a) + "," + m.y(v - a)
      : "M" + m.x(u - a) + "," + m.y(v) + "L" + m.x(u + a) + "," + m.y(v) + "M" + m.x(u) + "," + m.y(v - a) + "L" + m.x(u) + "," + m.y(v + a);
    return trazo(g, d, INK, w || 1.2);
  }

  // Funciones de activación exactas (para que la curva o las barras sean las de verdad).
  function sig(x) { return 1 / (1 + Math.exp(-x)); }
  function erf(x) {
    var t = 1 / (1 + 0.3275911 * Math.abs(x));
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return x >= 0 ? y : -y;
  }
  var ACT = {
    relu: function (x) { return x > 0 ? x : 0; },
    silu: function (x) { return x * sig(x); },
    gelu: function (x) { return 0.5 * x * (1 + erf(x / Math.SQRT2)); },
    sigmoid: sig,
    tanh: function (x) { var a = Math.exp(x), b = Math.exp(-x); return (a - b) / (a + b); },
    generica: function (x) { return x > 0 ? x : 0.45 * x; }
  };
  function act(variante) { return ACT[variante] || ACT.generica; }

  /* ================= 23. Efecto sobre una señal ================= */
  function senal(g0, tipo, cx, cy, s, tono, variante) {
    var m = M(cx, cy, s), ch = s < 18, W = ch ? 1.3 : 1.5, Wg = ch ? 1.2 : 1.35, Wa = 1, rp = ch ? 1.3 : 1.7;
    var g = capa(g0), f, f2, i, d, b, k;
    switch (tipo) {
      case "encoder":   // onda gris que entra, tres valores en tinta que salen
        curva(g, m, sn(L, 0.98, 0.52, 0), L, 0.12, 24, GS, Wg);
        [0.58, 0, -0.58].forEach(function (v) { punto(g, m, 0.62, v, rp, INK); });
        break;
      case "decoder":   // tres valores grises que entran, onda en tinta que sale
        [0.58, 0, -0.58].forEach(function (v) { punto(g, m, -0.62, v, rp, GS); });
        curva(g, m, sn(-0.12, 0.98, 0.52, 0), -0.12, R, 24, INK, W);
        break;
      case "bloque":    // la señal pasa por dos etapas y cada una tiene su puente residual
        b = -0.44;
        trazo(g, "M" + m.x(L) + "," + m.y(b) + "A" + r2(0.43 * m.h) + "," + r2(1.08 * m.h) + " 0 0 1 " + m.x(0) + "," + m.y(b) +
          "A" + r2(0.43 * m.h) + "," + r2(1.08 * m.h) + " 0 0 1 " + m.x(R) + "," + m.y(b), GS, Wg);
        curva(g, m, sn(L, 0.86, 0.17, b), L, R, 40, INK, W);
        punto(g, m, 0, b, rp, INK); punto(g, m, R - 0.06, b, rp, INK);
        break;
      case "predictor": // la onda visible sigue como extrapolación punteada
        f = sn(L, 0.92, 0.56, 0);
        curva(g, m, f, L, 0.06, 30, INK, W);
        curva(g, m, f, 0.2, R, 22, INK, W, ch ? "1.4 2" : "2 2.4");
        break;
      case "mlp":       // lineal, activación, lineal: onda chica, tramo ampliado y recortado, onda chica
        b = -0.42;
        f = function (u) {
          if (u < -0.5) return b + 0.17 * Math.sin(2 * PI * (u - L) / 0.36);
          if (u > 0.5) return b + 0.17 * Math.sin(2 * PI * (u - 0.5) / 0.36);
          return b + 1.2 * Math.max(0, Math.sin(PI * (u + 0.32) / 0.64));
        };
        curva(g, m, f, L, R, 86, INK, W);
        break;
      case "embedding": // banco de ondas: un índice elige una fila
        seg(g, m, -0.42, 0.66, R, 0.66, GS, Wg); seg(g, m, -0.42, -0.66, R, -0.66, GS, Wg);
        curva(g, m, sn(-0.42, 0.64, 0.3, 0), -0.42, R, 36, INK, W);
        tri(g, m, [[-0.9, 0.3], [-0.9, -0.3], [-0.6, 0]], INK);
        break;
      case "posicion":  // dos senos de distinta frecuencia sobre una regla de posiciones
        if (ch) {
          curva(g, m, sn(L, 1.15, 0.4, 0.34), L, R, 40, INK, W);
        } else {
          curva(g, m, sn(L, 1.72, 0.26, 0.58), L, R, 30, INK, W);
          curva(g, m, sn(L, 0.573, 0.2, -0.06), L, R, 48, GS, Wg);
        }
        [-0.78, -0.26, 0.26, 0.78].forEach(function (u) { seg(g, m, u, -0.88, u, ch ? -0.5 : -0.6, INK, ch ? 1.2 : 1.3); });
        break;
      case "lineal":    // ganancia aprendida: la misma onda con otra escala
        curva(g, m, sn(L, 1.72, 0.4, 0), L, R, 30, GS, Wg + 0.1);
        curva(g, m, sn(L, 1.72, 0.84, 0), L, R, 36, INK, W);
        break;
      case "conv":      // una ventana chica se desliza sobre la onda
        f = sn(L, 1.15, 0.34, 0.32);
        curva(g, m, f, L, R, 40, GS, Wg);
        caja(g, m, -0.66, -0.2, -0.04, 0.84, { rx: 1.5, fill: WH, stroke: INK, sw: ch ? 1.1 : 1.2 });
        curva(g, m, f, -0.6, -0.1, 16, INK, W);
        seg(g, m, -0.66, -0.66, 0.44, -0.66, INK, W);
        tri(g, m, [[0.42, -0.42], [0.42, -0.9], [0.8, -0.66]], INK);
        break;
      case "atencion":  // una posición mira a las otras con pesos distintos
        f = ch ? function () { return -0.56; } : sn(L, 1.2, 0.14, -0.56);
        curva(g, m, f, L, R, 30, GS, ch ? 1 : Wg);
        trazo(g, "M" + m.x(0.64) + "," + m.y(f(0.64)) + "Q" + m.x(0) + "," + m.y(2.05) + " " + m.x(-0.66) + "," + m.y(f(-0.66)), INK, ch ? 1 : 1.1);
        trazo(g, "M" + m.x(0.64) + "," + m.y(f(0.64)) + "Q" + m.x(0.3) + "," + m.y(1.05) + " " + m.x(-0.04) + "," + m.y(f(-0.04)), INK, ch ? 1.7 : 2.1);
        [-0.66, -0.04, 0.64].forEach(function (u) { punto(g, m, u, f(u), rp, INK); });
        break;
      case "activacion": activacionSenal(g, m, variante, W, Wg); break;
      case "softmax":   // todo positivo y con masa total 1: el pico mayor se queda con casi todo
        f = function (u) {
          var x = 0.55 * Math.exp(-Math.pow((u + 0.42) / 0.2, 2)) + Math.exp(-Math.pow((u - 0.3) / 0.2, 2));
          return -0.82 + 1.62 * Math.exp(2.2 * (x - 1));
        };
        d = "M" + m.x(L) + "," + m.y(-0.82);
        for (i = 0; i <= 60; i++) { k = L + (R - L) * i / 60; d += "L" + m.x(k) + "," + m.y(f(k)); }
        d += "L" + m.x(R) + "," + m.y(-0.82) + "Z";
        B.el(g, "path", { d: d, fill: INK, stroke: INK, "stroke-width": 0.8, "stroke-linejoin": "round" });
        break;
      case "norma":     // reescala la amplitud a una banda fija, sin correr el cero
        if (!ch) curva(g, m, sn(L, 1.15, 0.88, 0), L, R, 44, GL, 1.3);
        seg(g, m, L, 0.6, R, 0.6, GS, Wa, "2 1.6"); seg(g, m, L, -0.6, R, -0.6, GS, Wa, "2 1.6");
        curva(g, m, sn(L, 1.15, 0.6, 0), L, R, 44, INK, W);
        break;
      case "suma":      // suma en columna: dos ondas grises, raya, la onda suma
        f = sn(-0.5, 1.36, 0.17, 0); f2 = sn(-0.5, 0.544, 0.12, 0);
        curva(g, m, function (u) { return 0.68 + f(u); }, -0.5, R, 30, GS, Wg);
        curva(g, m, function (u) { return 0.22 + f2(u); }, -0.5, R, 48, GS, Wg);
        marca(g, m, -0.74, 0.22, 0.13, false, 1.2);
        seg(g, m, L, -0.1, R, -0.1, INK, 1);
        curva(g, m, function (u) { return -0.54 + 1.3 * (f(u) + f2(u)); }, -0.5, R, 48, INK, W);
        break;
      case "producto":  // la envolvente gris multiplica a la onda: modulación de amplitud
        f = function (u) { return 0.84 * Math.sin(PI * (u - L) / 1.72); };
        curva(g, m, f, L, R, 30, GS, Wg);
        curva(g, m, function (u) { return -f(u); }, L, R, 30, GS, Wg);
        curva(g, m, function (u) { return f(u) * Math.sin(2 * PI * (u - L) / 0.43); }, L, R, 96, INK, W);
        break;
      case "concat":    // dos ondas distintas, una a continuación de la otra
        seg(g, m, 0, -0.9, 0, 0.9, GS, Wa, "1.6 1.6");
        curva(g, m, sn(L, 0.76, 0.62, 0), L, -0.1, 30, INK, W);
        curva(g, m, sn(0.1, 0.304, 0.3, 0), 0.1, R, 40, INK, W);
        break;
      case "pooling":   // un tramo entero de la onda se reduce a un solo valor
        curva(g, m, sn(L, 0.86, 0.24, 0.56), L, R, 40, GS, Wg);
        trazo(g, "M" + m.x(L) + "," + m.y(0.08) + "L" + m.x(0) + "," + m.y(-0.56) + "L" + m.x(R) + "," + m.y(0.08), INK, W);
        punto(g, m, 0, -0.62, ch ? 1.7 : 2.2, INK);
        break;
      case "mascara":   // un tramo de la onda queda tapado y vale cero
        curva(g, m, sn(L, 1.15, 0.62, 0), L, R, 44, INK, W);
        caja(g, m, -0.16, -0.88, 0.5, 0.88, { rx: 1.2, fill: INK });
        seg(g, m, -0.02, 0, 0.36, 0, WH, 1.1);
        break;
      case "muestreo":  // muestras con ruido alrededor de la curva
        f = sn(L, 1.72, 0.44, 0);
        curva(g, m, f, L, R, 30, GS, Wg);
        [[-0.76, 0.32], [-0.46, -0.3], [-0.15, 0.26], [0.16, -0.3], [0.47, 0.36], [0.77, -0.2]].forEach(function (p) {
          punto(g, m, p[0], f(p[0]) + p[1], ch ? 1.15 : 1.5, INK);
        });
        break;
      case "cuantizacion": // la curva suave pasa a una escalera de niveles
        curva(g, m, function (u) { return 0.72 * Math.sin(PI * u / 1.72); }, L, R, 30, GS, Wg);
        trazo(g, "M" + m.x(L) + "," + m.y(-0.72) + "H" + m.x(-0.4) + "V" + m.y(-0.24) + "H" + m.x(0) + "V" + m.y(0.24) +
          "H" + m.x(0.4) + "V" + m.y(0.72) + "H" + m.x(R), INK, W);
        break;
      case "perdida":   // la distancia entre la curva objetivo (gris) y la predicha (tinta)
        f = function (u) { return -0.06 + 0.86 * Math.sin(PI * (u - L) / 1.72); };
        f2 = function (u) { var t = (u - L) / 1.72; return -0.62 + 0.3 * Math.sin(PI * t) + 0.25 * t; };
        [-0.43, 0, 0.43].forEach(function (u) { seg(g, m, u, f2(u) + 0.16, u, f(u) - 0.16, INK, ch ? 1 : 1.1); });
        curva(g, m, f, L, R, 30, GS, Wg);
        curva(g, m, f2, L, R, 30, INK, W);
        break;
      case "stopgrad":  // la señal pasa hacia adelante; el gradiente que vuelve choca con una barrera
        curva(g, m, sn(L, 0.66, 0.24, 0.48), L, 0.46, 40, INK, W);
        seg(g, m, 0.46, 0.48, 0.58, 0.48, INK, W);
        tri(g, m, [[0.54, 0.7], [0.54, 0.26], [0.88, 0.48]], INK);
        seg(g, m, 0.86, -0.5, 0.2, -0.5, GS, Wg, ch ? "1.6 1.8" : "2 2");
        tri(g, m, [[0.16, -0.3], [0.16, -0.7], [-0.14, -0.5]], GS);
        seg(g, m, -0.36, -0.88, -0.36, -0.12, INK, W + 0.4);
        break;
      case "ema":       // promedio lento (tinta) de una serie ruidosa (gris)
        emaSenal(g, m, W, Wg);
        break;
      default:
        curva(g, m, sn(L, 1.72, 0.5, 0), L, R, 30, INK, W);
    }
  }

  // Activación sobre una onda: la curva de salida es f(A·sen), con A = 1.28 para que el valle de SiLU llegue a su mínimo.
  function activacionSenal(g, m, variante, W, Wg) {
    var fn = act(variante), A = 1.28, per = 1.72 / 1.5, i, x, lo = 0, hi = 0, y;
    for (i = 0; i <= 60; i++) {
      x = A * Math.sin(2 * PI * i / 60); y = fn(x);
      lo = Math.min(lo, y, x < 0 ? x : 0); hi = Math.max(hi, y);
    }
    var k = 1.68 / (hi - lo), v0 = -0.84 - lo * k;                    // v = v0 + k·y
    var en = function (u) { return A * Math.sin(2 * PI * (u - L) / per); };
    seg(g, m, L, v0, R, v0, AUX, 1);                                   // el cero
    curva(g, m, function (u) { return v0 + k * en(u); }, L + per / 2, L + per, 20, GS, Wg);   // lóbulo negativo de la entrada
    curva(g, m, function (u) { return v0 + k * fn(en(u)); }, L, R, 72, INK, W);
  }

  function emaSenal(g, m, W, Wg) {
    var ys = [-0.56, 0.02, -0.5, 0.36, -0.18, 0.62, 0.06, 0.8, 0.28], n = ys.length, i, d = "", e = ys[0], es = [], u;
    for (i = 0; i < n; i++) { u = L + (R - L) * i / (n - 1); d += (i ? "L" : "M") + m.x(u) + "," + m.y(ys[i]); e = e + 0.3 * (ys[i] - e); es.push([u, e]); }
    trazo(g, d, GS, Wg);
    d = "M" + m.x(es[0][0]) + "," + m.y(es[0][1]);
    for (i = 1; i < n - 1; i++) {
      d += "Q" + m.x(es[i][0]) + "," + m.y(es[i][1]) + " " + m.x((es[i][0] + es[i + 1][0]) / 2) + "," + m.y((es[i][1] + es[i + 1][1]) / 2);
    }
    d += "L" + m.x(es[n - 1][0]) + "," + m.y(es[n - 1][1]);
    trazo(g, d, INK, W + 0.2);
  }

  window.ICONOS.push({
    n: 23, id: "efecto-senal", nombre: "Efecto sobre una señal", modulos: true,
    idea: "Cada ícono muestra qué le hace el componente a una onda chica: la entrada va en gris y la salida en tinta.",
    glifo: senal
  });

  /* ================= 24. Efecto sobre un vector ================= */
  // Se dibuja sobre una grilla de 15 × 15 (los píxeles reales de la ficha): barras de 2 o 3 de ancho con 1 de aire,
  // así los bordes caen en píxeles enteros a 15 px. A 22 px es la misma grilla, ampliada.
  var GB = "#8E8E99", GH = "#C3C3CB", GM = "#5A5A64", LIN = "#9A9AA4";
  function vector(g0, tipo, cx, cy, s, tono, variante) {
    var ch = s < 18, q = s / 15, SW = ch ? 1.2 : 1.5, FN = ch ? 1 : 1.2;
    var ox = ch ? Math.round(cx - s / 2) : Math.round((cx - s / 2) * 2) / 2;
    var oy = ch ? Math.round(cy - s / 2) : Math.round((cy - s / 2) * 2) / 2;
    var g = capa(g0), i, k, f, vals, lo, hi, z, d, e;
    function X(x) { return r2(ox + x * q); }
    function Y(y) { return r2(oy + y * q); }
    function P(x, y) { return X(x) + "," + Y(y); }
    // Bordes de los rectángulos en píxeles enteros: en x siempre; en y solo al ampliar (a 15 px la grilla ya es entera).
    function xi(x) { return ox + Math.round(x * q); }
    function yi(y) { return ch ? r2(oy + y * q) : oy + Math.round(y * q); }
    function Rt(x, y, w, h, fill) {
      if (w <= 0 || h <= 0) return;
      var x0 = xi(x), y0 = yi(y), x1 = Math.max(xi(x + w), x0 + 1), y1 = Math.max(yi(y + h), y0 + 0.5);
      B.el(g, "rect", { x: x0, y: y0, width: r2(x1 - x0), height: r2(y1 - y0), fill: fill, stroke: "none" });
    }
    function cuadro(x, y, fill) { var x0 = xi(x), w = xi(x + 3) - x0; B.el(g, "rect", { x: x0, y: yi(y), width: w, height: w, fill: fill, stroke: "none" }); }
    function piso(x, w, h, fl, fill) { Rt(x, fl - h, w, h, fill); }                 // barra parada sobre el piso fl
    function sube(x, w, v, zr, fill) { if (v > 0) Rt(x, zr - v, w, v + 1, fill); }  // barra positiva; la fila del cero es zr..zr+1
    function baja(x, w, v, zr, fill) { if (v > 0) Rt(x, zr, w, v + 1, fill); }      // barra negativa
    function val(x, w, v, zr, fill) { if (v >= 0) sube(x, w, v, zr, fill); else baja(x, w, -v, zr, fill); }
    function fila(x0, x1, y, col) { Rt(x0, y, x1 - x0, 1, col || LIN); }            // raya horizontal de 1
    function hueco(x, y, w, h, sw, dash, rx, cuad) {
      var x0 = xi(x), y0 = yi(y), x1 = xi(x + w), y1 = cuad ? y0 + (x1 - x0) : yi(y + h);
      B.el(g, "rect", { x: r2(x0 + sw / 2), y: r2(y0 + sw / 2), width: r2(x1 - x0 - sw), height: r2(y1 - y0 - sw), rx: rx || 0, fill: WH, stroke: INK, "stroke-width": sw, "stroke-dasharray": dash || null, "stroke-linecap": "butt" });
    }
    function lin(d0, col, w, dash) { return trazo(g, d0, col || INK, w || SW, dash); }
    function flecha(pts, col) {
      B.el(g, "path", { d: "M" + P(pts[0][0], pts[0][1]) + "L" + P(pts[1][0], pts[1][1]) + "L" + P(pts[2][0], pts[2][1]) + "Z", fill: col, stroke: col, "stroke-width": 0.6, "stroke-linejoin": "round" });
    }
    function redondo(v) { var a = Math.round(Math.abs(v) * 2) / 2; if (a < 1 && Math.abs(v) > 0.45) a = 1; return v < 0 ? -a : a; }

    switch (tipo) {
      case "encoder":   // entran datos (cuadros grises), sale un vector (barras en tinta)
        [1, 6, 11].forEach(function (y) { cuadro(0, y, GB); });
        fila(6, 15, 7);
        val(7, 2, 6, 7, INK); val(10, 2, -4, 7, INK); val(13, 2, 3, 7, INK);
        break;
      case "decoder":   // entra un vector (barras grises), salen datos uno por uno: el de arriba está por generarse
        fila(0, 9, 7);
        val(0, 2, 6, 7, GB); val(3, 2, -4, 7, GB); val(6, 2, 3, 7, GB);
        cuadro(12, 6, INK); cuadro(12, 11, INK);
        hueco(12, 1, 3, 3, 1, null, 0, true);
        break;
      case "bloque":    // barras apiladas: la entrada, más lo que suma la atención, más lo que suma la feed forward
        [[0, 4, 3, 3], [5, 5, 3, 5], [10, 3, 5, 3]].forEach(function (c) {
          var y = 14;
          [GH, GB, INK].forEach(function (col, t) { y -= c[t + 1]; Rt(c[0], y, 4, c[t + 1], col); });
        });
        break;
      case "predictor": // tres barras conocidas y la que falta, predicha (hueca)
        fila(0, 15, 7);
        val(0, 3, 5, 7, INK); val(4, 3, -4, 7, INK); val(8, 3, 6, 7, INK);
        hueco(12, 3, 3, 5, 1, ch ? null : "1.5 1.1");
        break;
      case "mlp":       // tres capas apiladas: 2 valores, 4 (uno apagado por la activación), 2
        piso(4, 3, 3, 15, GB); piso(8, 3, 2, 15, GB);
        piso(0, 3, 4, 10, GM); piso(4, 3, 1, 10, GM); piso(8, 3, 3, 10, GM); piso(12, 3, 2, 10, GM);
        piso(4, 3, 3, 4, INK); piso(8, 3, 4, 4, INK);
        break;
      case "embedding": // tabla de filas: el índice elige una y sale como vector
        Rt(4, 0, 11, 2, GH); Rt(4, 13, 11, 2, GH);
        piso(4, 3, 4, 11, INK); piso(8, 3, 7, 11, INK); piso(12, 3, 3, 11, INK);
        flecha([[0, 5], [0, 10], [2.7, 7.5]], INK);
        break;
      case "posicion":  // la barra crece con el índice: 1, 2, 3, 4
        [4, 7, 10, 13].forEach(function (h, j) { piso(4 * j, 3, h, 14, INK); });
        break;
      case "lineal":    // una capa: el vector gris de abajo sale arriba como otro vector, de otro tamaño
        piso(4, 3, 5, 15, GB); piso(8, 3, 3, 15, GB);
        [5, 8, 3, 6].forEach(function (h, j) { piso(4 * j, 3, h, 8, INK); });
        break;
      case "conv":      // una ventana chica se desliza sobre las barras
        piso(10, 2, 6, 9, GB); piso(13, 2, 3, 9, GB);
        hueco(0, 0, 9, 11, FN, null, 1.5);
        piso(2, 2, 6, 9, INK); piso(5, 2, 4, 9, INK);
        lin("M" + P(1, 13.2) + "L" + P(11, 13.2), INK, SW);
        flecha([[11, 11.4], [11, 15], [14.6, 13.2]], INK);
        break;
      case "atencion":  // la última barra junta a las demás con pesos distintos
        piso(0, 3, 3, 15, GB); piso(4, 3, 5, 15, GB); piso(8, 3, 3, 15, GB); piso(12, 3, 4, 15, INK);
        lin("M" + P(13.5, 10.2) + "Q" + P(7.5, -8.4) + " " + P(1.5, 11), INK, ch ? 1 : 1.2);
        lin("M" + P(13.5, 10.2) + "Q" + P(9.5, -0.4) + " " + P(5.5, 9.2), INK, ch ? 1.8 : 2.2);
        break;
      case "activacion":  // cada barra pasa por la función; el fantasma gris es lo que había antes
        f = act(variante); vals = [1.2, -1.28, 0.7, -0.9]; lo = 0; hi = 0;
        vals.forEach(function (x) { lo = Math.min(lo, x, f(x)); hi = Math.max(hi, x, f(x)); });
        k = 14 / (hi - lo); z = Math.round(hi * k);
        vals.forEach(function (x, j) { val(4 * j, 3, redondo(x * k), z, GH); });
        fila(0, 15, z);
        vals.forEach(function (x, j) { val(4 * j, 3, redondo(f(x) * k), z, INK); });
        break;
      case "softmax":   // todas positivas y suman 1: la raya de arriba marca el 1
        vals = [2, 0, 1, -0.4].map(Math.exp); k = 0;   // softmax de estos logits: 0.63, 0.08, 0.23, 0.06
        vals.forEach(function (x) { k += x; });
        for (i = 0; i < 5; i++) Rt(3 * i, 0, 2, 1, GB);
        fila(0, 15, 14);
        vals.forEach(function (x, j) { piso(4 * j, 3, Math.max(1, Math.round(26 * x / k) / 2), 14, INK); });
        break;
      case "norma":     // misma forma y mismos signos, reescalada: las rayas marcan ±1 y el RMS de las barras es 1
        fila(0, 15, 2, GB); fila(0, 15, 12, GB);
        fila(1, 14, 7, GH);
        val(2, 3, 6.5, 7, INK); val(6, 3, -3, 7, INK); val(10, 3, 5, 7, INK);
        break;
      case "suma":      // a más b: la tercera barra es las dos apiladas
        piso(0, 3, 6, 14, GB); piso(8, 3, 4, 14, GH);
        lin("M" + P(4.2, 11) + "L" + P(6.8, 11) + "M" + P(5.5, 9.7) + "L" + P(5.5, 12.3), INK, 1.2);
        piso(12, 3, 6, 14, INK); piso(12, 3, 4, 7, INK);
        break;
      case "producto":  // a por b: dos negativos dan un positivo (b = −1, así que el resultado es a con el signo cambiado)
        fila(0, 15, 8);
        baja(0, 3, 6, 8, GB); baja(8, 3, 4, 8, GH);
        lin("M" + P(4.4, 10.9) + "L" + P(6.6, 13.1) + "M" + P(4.4, 13.1) + "L" + P(6.6, 10.9), INK, 1.2);
        sube(12, 3, 6, 8, INK);
        break;
      case "concat":    // dos vectores quedan uno al lado del otro en uno solo
        piso(0, 3, 8, 11, INK); piso(4, 3, 5, 11, INK); piso(8, 3, 6, 11, GB); piso(12, 3, 10, 11, GB);
        lin("M" + P(0.6, 12.6) + "V" + Y(14.4) + "H" + X(14.4) + "V" + Y(12.6) + "M" + P(7.5, 14.4) + "V" + Y(12.8), INK, FN + 0.1);
        break;
      case "pooling":   // de varias barras queda una: la más alta
        piso(0, 3, 6, 14, GH); piso(4, 3, 12, 14, GB); piso(8, 3, 8, 14, GH);
        fila(7.5, 12, 2, GB);
        piso(12, 3, 12, 14, INK);
        break;
      case "mascara":   // dos posiciones quedan tapadas
        fila(0, 8, 7);
        val(0, 3, 5, 7, INK); val(4, 3, -4, 7, INK);
        hueco(8.5, 0.5, 6, 14, FN, null, 1.5);
        lin("M" + P(10, 12.8) + "L" + P(13, 2.2), INK, FN);
        break;
      case "muestreo":  // de una distribución (histograma gris) sale un valor
        [2, 5, 9, 5, 2].forEach(function (h, j) { piso(3 * j, 2, h, 10, j === 3 ? INK : GB); });
        punto(g, { x: X, y: Y }, 10, 13, ch ? 1.6 : 2.1, INK);
        break;
      case "cuantizacion": // las barras se ajustan a los niveles permitidos
        fila(0, 15, 14, GB); fila(0, 15, 10); fila(0, 15, 6); fila(0, 15, 2);
        piso(2, 3, 8, 14, INK); piso(6, 3, 12, 14, INK); piso(10, 3, 4, 14, INK);
        break;
      case "perdida":   // objetivo (gris) contra predicción (tinta): la diferencia es la pérdida
        piso(0, 4, 12, 14, GB); piso(5, 4, 6, 14, INK);
        lin("M" + P(12.7, 2.6) + "V" + Y(7.4) + "M" + P(11, 2.6) + "H" + X(14.4) + "M" + P(11, 7.4) + "H" + X(14.4), INK, SW);
        break;
      case "stopgrad":  // los valores pasan; el gradiente que vuelve choca con una barrera
        fila(0, 15, 8);
        piso(2, 3, 4, 8, INK); piso(6, 3, 7, 8, INK); piso(10, 3, 5, 8, INK);
        lin("M" + P(15, 12.2) + "L" + P(9, 12.2), GB, ch ? 1.2 : 1.35, ch ? "1.6 1.6" : "2 2");
        flecha([[8.6, 10.6], [8.6, 13.8], [6, 12.2]], GB);
        lin("M" + P(4, 10.2) + "V" + Y(14.6), INK, SW + 0.5);
        break;
      case "ema":       // barras que saltan (gris) y su promedio lento (línea en tinta)
        vals = [4, 10, 3, 12, 7]; e = vals[0]; d = "";
        vals.forEach(function (h, j) {
          piso(3 * j, 2, h, 15, GH);
          e = e + 0.4 * (h - e);
          d += (j ? "L" : "M" + P(-0.2, 15 - e + 0.3) + "L") + P(1 + 3 * j, 15 - e);
        });
        lin(d + "L" + P(14.2, 15 - e), INK, SW + 0.2);
        break;
      default:
        fila(0, 15, 7);
        val(0, 3, 5, 7, INK); val(4, 3, -4, 7, INK); val(8, 3, 3, 7, INK); val(12, 3, -2, 7, INK);
    }
  }

  window.ICONOS.push({
    n: 24, id: "efecto-vector", nombre: "Efecto sobre un vector", modulos: true,
    idea: "Cada ícono muestra qué le hace el componente a un vector dibujado como barras: lo que entra va en gris y lo que sale en tinta.",
    glifo: vector
  });
})();
