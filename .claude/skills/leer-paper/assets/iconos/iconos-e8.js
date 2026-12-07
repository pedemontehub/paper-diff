/*
 * Familias 35 «Boceto» y 36 «Plano técnico».
 *
 * Las dos dibujan el mecanismo de cada componente, no su inicial. Coordenadas de diseño: una grilla de 15 px centrada
 * en el glifo (de -7.5 a 7.5, con «y» hacia abajo); a s = 22 la misma geometría se agranda y suma algún detalle.
 * Los grosores son fijos en px (ficha de 15 y alfabeto de 22) y solo acompañan si se pide un tamaño mayor a 24.
 * Nada es aleatorio: el temblor del boceto sale de la propia geometría, así que cada tipo se dibuja siempre igual.
 * Donde hay matemática, se calcula: las activaciones son la función verdadera, el EMA es la media móvil de la serie
 * dibujada, las barras de softmax suman 1 y la escalera de cuantización queda centrada sobre la identidad.
 */
(function () {
  "use strict";
  var B = window.BASE, INK = B.C.ink;

  function n(v) { return Math.round(v * 100) / 100; }
  function ruido(a, b, c) { var v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + 1.3) * 43758.5453; return 2 * (v - Math.floor(v)) - 1; }
  function sig(x) { return 1 / (1 + Math.exp(-x)); }
  function erf(x) {
    var sg = x < 0 ? -1 : 1, a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
    return sg * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a));
  }
  var FUN = {
    relu: function (x) { return x > 0 ? x : 0; },
    silu: function (x) { return x * sig(x); },
    gelu: function (x) { return 0.5 * x * (1 + erf(x / Math.SQRT2)); },
    sigmoid: sig,
    tanh: function (x) { var e = Math.exp(2 * x); return (e - 1) / (e + 1); }
  };
  /* Ejes de cada activación: origen (ox, oy) y escala en px de diseño por unidad. La curva es la función verdadera;
     en SiLU y GELU el eje vertical está estirado para que el valle bajo cero (-0.28 en x = -1.28 para SiLU) se vea. */
  var EJES = {
    relu: { ox: -0.5, oy: 3, kx: 3, ky: 3 },
    silu: { ox: 2.5, oy: 2.5, kx: 2.25, ky: 5.9 },
    gelu: { ox: 2.5, oy: 2.5, kx: 2.25, ky: 5.9 },
    sigmoid: { ox: 0, oy: 4.5, kx: 1.45, ky: 10 },
    tanh: { ox: 0, oy: 0, kx: 2.3, ky: 5.2 }
  };
  function trazado(variante) {
    var k = FUN[variante] ? variante : "tanh", e = EJES[k], f = FUN[k], pts = [], x, y;
    for (x = -6.5; x <= 6.5001; x += 0.5) {
      y = e.oy - e.ky * f((x - e.ox) / e.kx);
      if (y < -6.5 && pts.length) { // corta en el borde superior
        var xp = pts[pts.length - 1][0], yp = pts[pts.length - 1][1], t = (-6.5 - yp) / (y - yp);
        pts.push([xp + (x - xp) * t, -6.5]);
        break;
      }
      pts.push([x, y]);
    }
    return { clave: k, e: e, pts: pts };
  }
  function bez(a, c, b, N) { // cuadrática muestreada
    var out = [], i, t;
    for (i = 0; i <= N; i++) { t = i / N; out.push([(1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]]); }
    return out;
  }
  function arco(cx, cy, rx, ry, a0, a1, N) { // ángulos en grados, sentido de pantalla
    var out = [], i, a;
    for (i = 0; i <= N; i++) { a = (a0 + (a1 - a0) * i / N) * Math.PI / 180; out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    return out;
  }
  function rumbo(pts) { var a = pts[pts.length - 2], b = pts[pts.length - 1]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }
  /* Serie con ruido fijo y su media móvil exponencial (alfa = 0.22): la curva de EMA es la calculada, no un adorno. */
  var RUIDO = [0, 2.4, -2.2, 2.6, -1.8, 2.2, -2.6, 2, -2.2, 2.2, -1];
  function serieEma() {
    var cruda = [], ema = [], m = 0, i, x, v, N = RUIDO.length;
    for (i = 0; i < N; i++) {
      x = -6.4 + 12.8 * i / (N - 1);
      v = -4.6 + 0.95 * i + RUIDO[i];
      m = i === 0 ? v : m + 0.22 * (v - m);
      cruda.push([x, 1.2 - v]);
      ema.push([x, 1.2 - m]);
    }
    return { cruda: cruda, ema: ema };
  }
  /* Softmax: cuatro probabilidades positivas que suman 1. En el plano se dibujan contra una escala de 0 a 1;
     en el boceto, a toda la altura (lo que vale son las proporciones). */
  var PROB = [0.16, 0.56, 0.2, 0.08];
  var OCULTAS = [[0, 2], [1, 0], [1, 1], [2, 2]]; // celdas tapadas de la máscara (fila, columna)

  /* ═════════════════════════ Familia 35 · Boceto ═════════════════════════ */
  var AMA = "#FFD84A", GRAF = "#7D7A75", GRAF2 = "#55524E";

  function Boceto(g, cx, cy, s) {
    var u = s / 15, mini = s < 18, G = s > 24 ? s / 24 : 1; // G: solo si se pide más grande que el alfabeto
    var W = (mini ? 1.4 : 1.65) * G, F = (mini ? 0.95 : 1.1) * G, AMP = (mini ? 0.45 : 0.75) * G, SOBRA = (mini ? 0.55 : 0.85) * G, BAILE = (mini ? 0.28 : 0.42) * G;
    function X(x) { return cx + x * u; }
    function Y(y) { return cy + y * u; }
    function tr(d, o) {
      return B.el(g, "path", { d: d, fill: "none", stroke: o.c || INK, "stroke-width": n(o.w || W), "stroke-linecap": o.cap || "round", "stroke-linejoin": "round", "stroke-dasharray": o.dash || null });
    }
    /* Un trazo recto a mano: las puntas bailan un poco, el medio se comba y, si se pide, se pasa de largo. */
    function r(x1, y1, x2, y2, o) {
      o = o || {};
      var k = o.firme ? 0 : 1, ax = X(x1), ay = Y(y1), bx = X(x2), by = Y(y2);
      ax += BAILE * k * ruido(x1, y1, 3.1); ay += BAILE * k * ruido(y1, x1, 5.3);
      bx += BAILE * k * ruido(x2, y2, 3.1); by += BAILE * k * ruido(y2, x2, 5.3);
      var dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy) || 1, tx = dx / L, ty = dy / L;
      var a = Math.min(AMP, L * 0.06) * (o.amp === undefined ? 1 : o.amp);
      var h1 = ruido(x1, y1, x2 * 1.3 + y2), h2 = ruido(x2, y2, x1 * 0.7 - y1), h3 = ruido(x1 + y2, x2 - y1, 2.1);
      var e = (o.sobra || 0) * SOBRA, e1 = e * (1 + 0.6 * h3), e2 = e * (1 - 0.6 * h3);
      ax -= tx * e1; ay -= ty * e1; bx += tx * e2; by += ty * e2;
      dx = bx - ax; dy = by - ay;
      return tr("M" + n(ax) + "," + n(ay) + " C" + n(ax + dx / 3 - ty * a * h1) + "," + n(ay + dy / 3 + tx * a * h1) + " " +
        n(ax + 2 * dx / 3 - ty * a * h2) + "," + n(ay + 2 * dy / 3 + tx * a * h2) + " " + n(bx) + "," + n(by), o);
    }
    function f(x1, y1, x2, y2, o) { o = o || {}; o.c = o.c || GRAF; o.w = o.w || F; return r(x1, y1, x2, y2, o); }
    function poli(pts, o) { // polígono cerrado: cada lado es un trazo que se pasa un poco en las esquinas
      o = o || {};
      var i, a, b;
      for (i = 0; i < pts.length; i++) {
        a = pts[i]; b = pts[(i + 1) % pts.length];
        r(a[0], a[1], b[0], b[1], { c: o.c, w: o.w, dash: o.dash, cap: o.cap, sobra: o.sobra === undefined ? 1 : o.sobra });
      }
    }
    function caja(x, y, w, h, o) { poli([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o); }
    function curva(pts, o) {
      o = o || {};
      var P = [], i, t, N = pts.length, a = AMP * (o.amp === undefined ? 0.5 : o.amp);
      var fase = ruido(pts[0][0], pts[0][1], N) * Math.PI;
      for (i = 0; i < N; i++) {
        var x = X(pts[i][0]), y = Y(pts[i][1]);
        if (a && i > 0 && i < N - 1) {
          var ex = pts[i + 1][0] - pts[i - 1][0], ey = pts[i + 1][1] - pts[i - 1][1], el = Math.sqrt(ex * ex + ey * ey) || 1;
          t = i / (N - 1);
          var w = a * Math.sin(fase + t * Math.PI * 2.6) * Math.sin(t * Math.PI);
          x += -ey / el * w; y += ex / el * w;
        }
        P.push([x, y]);
      }
      var d = "M" + n(P[0][0]) + "," + n(P[0][1]);
      if (o.quebrada || N < 3) { for (i = 1; i < N; i++) d += " L" + n(P[i][0]) + "," + n(P[i][1]); }
      else {
        d += " L" + n((P[0][0] + P[1][0]) / 2) + "," + n((P[0][1] + P[1][1]) / 2);
        for (i = 1; i < N - 1; i++) d += " Q" + n(P[i][0]) + "," + n(P[i][1]) + " " + n((P[i][0] + P[i + 1][0]) / 2) + "," + n((P[i][1] + P[i + 1][1]) / 2);
        d += " L" + n(P[N - 1][0]) + "," + n(P[N - 1][1]);
      }
      return tr(d, o);
    }
    function circ(x, y, rad, o) { // círculo a mano: la vuelta se pasa un poco y no cierra justo
      var pts = [], i, N = 28, f0 = ruido(x, y, rad) * 0.6 - 2.2, total = Math.PI * 2 * 1.07, th, rr;
      for (i = 0; i <= N; i++) {
        th = f0 + total * i / N;
        rr = rad * (1 + 0.05 * Math.sin(th * 2 + f0) - 0.07 * (i / N - 0.5));
        pts.push([x + rr * Math.cos(th), y + rr * Math.sin(th)]);
      }
      o = o || {}; o.amp = 0;
      return curva(pts, o);
    }
    function punto(x, y, rad, o) { o = o || {}; return B.el(g, "circle", { cx: n(X(x)), cy: n(Y(y)), r: n(rad * (mini ? 1 : 1.22) * G), fill: o.c || INK }); }
    function punta(x, y, ang, o) { // punta abierta en V
      o = o || {};
      var L = (o.l || (mini ? 2.5 : 3.3)) * G / u, ab = o.ab || 0.56;
      r(x, y, x - L * Math.cos(ang - ab), y - L * Math.sin(ang - ab), { c: o.c, w: o.w, amp: 0, firme: true });
      r(x, y, x - L * Math.cos(ang + ab), y - L * Math.sin(ang + ab), { c: o.c, w: o.w, amp: 0, firme: true });
    }
    function flecha(x1, y1, x2, y2, o) {
      o = o || {};
      var ax = X(x1), ay = Y(y1), bx = X(x2), by = Y(y2), a = Math.min(AMP, 0.6) * ruido(x1, y1, x2 + y2), mx = (ax + bx) / 2, my = (ay + by) / 2, L = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)) || 1;
      tr("M" + n(ax) + "," + n(ay) + " Q" + n(mx - (by - ay) / L * a) + "," + n(my + (bx - ax) / L * a) + " " + n(bx) + "," + n(by), o);
      punta(x2, y2, Math.atan2(y2 - y1, x2 - x1), { c: o.c, w: o.w, l: o.l });
    }
    function hl(x1, y1, x2, y2, w) { // resaltador: va primero, debajo de la tinta
      B.el(g, "path", { d: "M" + n(X(x1)) + "," + n(Y(y1)) + " L" + n(X(x2)) + "," + n(Y(y2)), stroke: AMA, "stroke-width": n((w || 3.2) * u), "stroke-linecap": "round", fill: "none" });
    }
    function gar(x, y, w, h, o) { // relleno a marcador: un zigzag apretado
      o = o || {};
      var ww = o.w || W, m = ww / 2 / u, xa = x + m, xb = x + w - m, ya = y + m, yb = y + h - m, pts = [], i, pasos, j;
      if (xb < xa) xa = xb = x + w / 2;
      if (yb < ya) ya = yb = y + h / 2;
      pasos = Math.max(1, Math.ceil((yb - ya) / (ww * 0.42 / u)));
      for (i = 0; i <= pasos; i++) {
        j = 0.16 * ruido(x + i * 1.7, y, w) / u;
        pts.push([(i % 2 ? xb : xa) + j, ya + (yb - ya) * i / pasos]);
      }
      if (xa === xb) pts = [[xa, ya], [xa, yb + (ya === yb ? 0.01 : 0)]];
      return curva(pts, { c: o.c, w: ww, quebrada: true, amp: 0 });
    }
    return { u: u, mini: mini, W: W, F: F, r: r, f: f, poli: poli, caja: caja, curva: curva, circ: circ, punto: punto, punta: punta, flecha: flecha, hl: hl, gar: gar };
  }

  var BOC = {
    encoder: function (p) { // embudo: entrada ancha, representación angosta
      p.hl(4, 0.7, 6.5, -0.6, 3.2);
      p.poli([[-6.3, -5.8], [2.2, -2.2], [2.2, 2.2], [-6.3, 5.8]]);
      p.punto(5.3, 0, 1.5);
    },
    decoder: function (p) { // de la representación se abre hacia la salida; a lápiz, lo que sale vuelve a entrar
      var lazo = bez([5.6, -4.6], [0.4, -9], [-4.9, -2.2], 12);
      p.hl(-6.5, 2, -4.1, 0.9, 3.2);
      p.poli([[-2.2, -0.9], [6.3, -3.4], [6.3, 6.2], [-2.2, 3.7]]);
      p.curva(lazo, { c: GRAF, w: p.F, amp: 0.3 });
      p.punta(-4.9, -2.2, rumbo(lazo), { c: GRAF, w: p.F, l: p.mini ? 2.1 : 2.8 });
      p.punto(-5.3, 1.4, 1.5);
    },
    bloque: function (p) { // dos subcapas apiladas (atención oscura, feed forward clara) y el desvío residual al costado
      var a1 = bez([3.6, 5.6], [8.6, 0.2], [3.5, -5.2], 10);
      p.hl(5.2, 2.4, 5.6, -1.6, 2.6);
      p.gar(-6.5, 1.4, 8.2, 4.6);
      p.caja(-6.5, -6, 8.2, 4.6);
      p.curva(a1, { amp: 0.2 });
      p.punta(3.5, -5.2, rumbo(a1));
    },
    predictor: function (p) { // de la parte visible a la parte que falta
      var salto = bez([-4, 0.2], [0.2, -11.6], [4, -0.4], 12);
      p.hl(2.9, 4.4, 5.1, 3, 3.6);
      p.gar(-6.5, 1.3, 5, 5);
      p.caja(1.5, 1.3, 5, 5, { c: GRAF, w: p.F, dash: p.mini ? "1.7 1.5" : "2.2 1.9", cap: "butt", sobra: 0 });
      p.curva(salto, { w: p.W * 0.9, amp: 0.3 });
      p.punta(4, -0.4, rumbo(salto), { w: p.W * 0.9 });
    },
    mlp: function (p) { // se abre a la capa oculta y vuelve a cerrarse
      var L = [-5.6, 0], R = [5.6, 0], M = [[0, -5.4], [0, 0], [0, 5.4]];
      p.hl(0, -4.9, 0, 4.9, 3);
      M.forEach(function (m) { p.f(L[0], L[1], m[0], m[1], { firme: true, c: GRAF2 }); p.f(m[0], m[1], R[0], R[1], { firme: true, c: GRAF2 }); });
      p.punto(L[0], L[1], 1.55); p.punto(R[0], R[1], 1.55);
      M.forEach(function (m) { p.punto(m[0], m[1], 1.55); });
    },
    embedding: function (p) { // tabla: sale la fila elegida
      p.hl(-4.7, -1.55, -0.2, -1.55, 2.3);
      p.caja(-6.3, -6.2, 7.8, 12.4);
      [-3.1, 0, 3.1].forEach(function (y) { p.r(-6.3, y, 1.5, y, { w: p.W * 0.72 }); });
      p.flecha(2.1, -1.55, 6.6, -1.55);
    },
    posicion: function (p) { // regla con una marca: «este es tu lugar»
      p.hl(1.4, -3.4, 4.2, -4.4, 3.2);
      p.r(-6.5, 4.6, 6.5, 4.6);
      [-5.5, -2.75, 0, 2.75, 5.5].forEach(function (x, i) { p.r(x, 4.6, x, i % 2 ? 2.4 : 0.6, { w: p.W * 0.8 }); });
      p.flecha(2.75, -6.4, 2.75, -1.1);
    },
    lineal: function (p) { // cada entrada pesa en cada salida
      var A = [[-5.5, -3.2], [-5.5, 3.2]], Z = [[5.5, -5.5], [5.5, 0], [5.5, 5.5]];
      p.hl(-1.6, 1.1, 1.9, -1.1, 3.4);
      A.forEach(function (a) { Z.forEach(function (z) { p.f(a[0], a[1], z[0], z[1], { firme: true, c: GRAF2 }); }); });
      A.concat(Z).forEach(function (q) { p.punto(q[0], q[1], 1.55); });
    },
    conv: function (p) { // una ventana chica que recorre la grilla
      var m = p.mini ? 6 : 6.5, c = 2 * m / 3, i, q;
      p.hl(-m + 0.4 * c, -m + c, -m + 1.6 * c, -m + c, 5.4);
      for (i = 0; i <= 3; i++) { q = -m + c * i; p.f(q, -m, q, m, { firme: true }); p.f(-m, q, m, q, { firme: true }); }
      p.caja(-m, -m, 2 * c, 2 * c);
      if (!p.mini) p.flecha(-m + 2 * c + 0.8, -m + c, m - 0.1, -m + c, { w: p.W * 0.9, l: 2.8 });
    },
    atencion: function (p) { // un token mira a los otros con pesos distintos
      p.hl(4.1, 5.2, 6.7, 4.1, 3.2);
      p.curva(arco(0, 3.4, 5.5, 9.6, 0, -180, 16), { w: p.F, amp: 0.3 });
      p.curva(arco(2.75, 3.4, 2.75, 4.6, 0, -180, 12), { w: p.W * 1.45, amp: 0.2 });
      [-5.5, 0, 5.5].forEach(function (x) { p.punto(x, 4.6, 1.55); });
    },
    activacion: function (p, v) {
      var t = trazado(v), e = t.e;
      if (t.clave === "silu" || t.clave === "gelu") p.hl(-2.6, e.oy + 1.4, 0.6, e.oy + 1.4, 2.8);
      else if (t.clave === "relu") p.hl(e.ox - 1.3, e.oy + 0.2, e.ox + 1.3, e.oy - 1.4, 3);
      else p.hl(-1.2, 1, 1.2, -1, 3);
      p.f(-6.6, e.oy, 6.6, e.oy);
      p.f(e.ox, -6.6, e.ox, 6.6);
      if (v === "tanh") { p.f(1.5, -5.2, 6.5, -5.2, { dash: "0.01 2.4", firme: true }); p.f(-6.5, 5.2, -1.5, 5.2, { dash: "0.01 2.4", firme: true }); }
      if (t.clave === "sigmoid") p.f(-6.5, e.oy - e.ky, 6.5, e.oy - e.ky, { dash: "0.01 2.4", firme: true });
      if (t.clave === "relu") { p.r(-6.5, e.oy, e.ox, e.oy, { amp: 0.3, firme: true }); p.r(e.ox, e.oy, e.ox + 6.5, e.oy - 6.5, { amp: 0.3, firme: true }); }
      else p.curva(t.pts, { amp: 0.15 });
    },
    softmax: function (p) { // barras positivas que juntas llenan la altura
      var H = 11.8 / PROB[1], base = 5.9, xs = [-4.9, -1.6, 1.7, 5];
      p.hl(-1.6, base - 1.8, -1.6, base - H * PROB[1] + 1.4, 4.4);
      p.f(-6.6, base, 6.6, base, { firme: true });
      PROB.forEach(function (q, i) { p.r(xs[i], base + 0.3, xs[i] + 0.25 * ruido(i, q, 1), base - H * q, { w: 2.3 * p.u, cap: "butt", amp: 0.5, firme: true }); });
    },
    norma: function (p) { // vectores de cualquier largo quedan todos del mismo largo
      var ox = -5.8, oy = 5.8, R = 11.4, a;
      p.hl(ox + R * 0.93, oy - R * 0.37, ox + R * 0.37, oy - R * 0.93, 2.4);
      p.curva(arco(ox, oy, R, R, -4, -86, 14), { c: GRAF, w: p.F, amp: 0.3 });
      [-16, -45, -74].forEach(function (g2) { a = g2 * Math.PI / 180; p.flecha(ox, oy, ox + (R - 0.5) * Math.cos(a), oy + (R - 0.5) * Math.sin(a), { w: p.W * 0.9, l: p.mini ? 2.3 : 3 }); });
      p.punto(ox, oy, 1.5);
    },
    suma: function (p) { // el camino directo vuelve a entrar por el costado
      p.hl(-2.6, -1.6, -0.6, -2.9, 4.2);
      p.r(-1.6, 6.5, -1.6, 2.6);
      p.r(-1.6, 5.3, 5.8, 5.3); p.r(5.8, 5.3, 5.8, -2.2); p.flecha(5.8, -2.2, 3.3, -2.2);
      p.circ(-1.6, -2.2, 4.4);
      p.r(-4, -2.2, 0.8, -2.2, { firme: true }); p.r(-1.6, -4.6, -1.6, 0.2, { firme: true });
    },
    producto: function (p) { // dos ramas se multiplican número por número
      p.hl(-1.1, 0.9, 1.1, -0.9, 4);
      p.r(0, -6.6, 0, -5); p.r(0, 6.6, 0, 5); p.r(5, 0, 6.6, 0);
      p.circ(0, 0, 4.5);
      p.punto(0, 0, 1.6);
    },
    concat: function (p) { // dos tensores pegados lado a lado
      var i;
      p.hl(-0.6, -2.8, -0.6, 2.8, 2.2);
      p.caja(-6.5, -3.6, 5.9, 7.2);
      p.caja(-0.6, -3.6, 7.1, 7.2);
      for (i = 0; i < 3; i++) p.f(0.9 + i * 2, 2.9, 2.5 + i * 2, -2.9, { c: INK, w: p.F, firme: true });
    },
    pooling: function (p) { // una región queda en un solo valor
      p.hl(4.4, 0.6, 5.7, -0.6, 2.6);
      p.caja(-6.5, -3.6, 6.8, 7.2);
      p.r(-3.1, -3.6, -3.1, 3.6, { w: p.W * 0.72 }); p.r(-6.5, 0, 0.3, 0, { w: p.W * 0.72 });
      p.flecha(1.1, 0, 3, 0, { l: p.mini ? 1.9 : 2.6, w: p.W * 0.9 });
      p.caja(3.6, -1.5, 2.9, 3, { sobra: 0.5 });
    },
    mascara: function (p) { // algunas posiciones quedan tapadas
      var m = p.mini ? 6 : 6.5, c = 2 * m / 3, i, q;
      OCULTAS.forEach(function (o) { p.gar(-m + c * o[1] + 0.6, -m + c * o[0] + 0.5, c - 1.2, c - 1); });
      for (i = 1; i < 3; i++) { q = -m + c * i; p.f(q, -m, q, m, { firme: true }); p.f(-m, q, m, q, { firme: true }); }
      p.caja(-m, -m, 2 * m, 2 * m);
    },
    muestreo: function (p) { // de la distribución cae un valor
      var pts = [], x, sx = 2.4, base = 4.4;
      for (x = -6.5; x <= 6.501; x += 0.5) pts.push([x, base - 10.2 * Math.exp(-x * x / (2 * 2.3 * 2.3))]);
      p.hl(sx - 1.3, base + 0.6, sx + 1.3, base - 0.6, 3.6);
      p.f(-6.6, base, 6.6, base);
      p.curva(pts, { amp: 0.3 });
      p.r(sx, base - 10.2 * Math.exp(-sx * sx / (2 * 2.3 * 2.3)) + 1.2, sx, base - 1.2, { w: p.W * 0.72, dash: "0.01 2.3", firme: true });
      p.punto(sx, base, 1.7);
    },
    cuantizacion: function (p) { // el vector salta a la entrada más cercana del diccionario
      var cod = [[-4.5, -4.3], [5, 3.9], [4.4, -4.9]], near = [1.2, -0.9], v = [-4.7, 4.7];
      var dx = near[0] - v[0], dy = near[1] - v[1], L = Math.sqrt(dx * dx + dy * dy);
      dx /= L; dy /= L;
      p.hl(near[0] - 1.1, near[1] + 0.9, near[0] + 1.1, near[1] - 0.9, 4.2);
      cod.forEach(function (q) { p.circ(q[0], q[1], 1.9, { c: GRAF, w: p.F }); });
      p.circ(near[0], near[1], 1.9, { w: p.W * 0.9 });
      p.flecha(v[0] + 1.6 * dx, v[1] + 1.6 * dy, near[0] - 2.9 * dx, near[1] - 2.9 * dy, { w: p.W * 0.9, l: p.mini ? 2.2 : 2.9 });
      p.punto(v[0], v[1], 1.5);
    },
    perdida: function (p) { // lo que falta entre la predicción y el objetivo
      p.hl(-1.9, 1.9, 1.3, -1.3, 2.8);
      p.circ(3.9, -3.9, 2.5, { w: p.W * 0.9 });
      p.punto(3.9, -3.9, 0.9);
      p.punto(-4.4, 4.2, 1.7);
      p.r(-2.8, 2.7, 1.9, -1.9, { w: p.W * 0.8, dash: "0.01 2.3", firme: true });
    },
    stopgrad: function (p) { // hacia adelante pasa; el gradiente de vuelta choca
      p.hl(-0.6, 1.4, -0.6, 5.6, 2.8);
      p.flecha(-6.4, -3.3, 6.3, -3.3);
      p.r(-0.6, 0.4, -0.6, 6.5, { w: p.W * 1.5 });
      p.flecha(6.4, 3.4, 1.7, 3.4, { c: GRAF, w: p.W * 0.9 });
    },
    ema: function (p) { // la copia lenta sigue de lejos a los pesos que se mueven
      var s2 = serieEma();
      p.hl(-2, s2.ema[4][1] + 0.4, 3.4, s2.ema[8][1] + 0.4, 2.6);
      p.curva(s2.cruda, { c: GRAF, w: p.F, quebrada: true, amp: 0 });
      p.curva(s2.ema, { amp: 0.2 });
    }
  };

  window.ICONOS.push({
    n: 35, id: "boceto", nombre: "Boceto a marcador", modulos: true,
    idea: "El mecanismo de cada componente dibujado a mano como en un cuaderno: marcador de punta redonda apenas irregular, lápiz para lo secundario y una pasada de resaltador sobre la parte que importa.",
    glifo: function (g, tipo, cx, cy, s, tono, variante) {
      var fn = BOC[tipo];
      if (fn) fn(Boceto(g, cx, cy, s), variante);
    }
  });

  /* ═════════════════════════ Familia 36 · Plano técnico ═════════════════════════ */
  var GR = "#8C8C8C";

  function Plano(g, cx, cy, s) {
    var u = s / 15, mini = s < 18, G = s > 24 ? s / 24 : 1; // G: solo si se pide más grande que el alfabeto
    var W = (mini ? 1.2 : 1.3) * G, F = (mini ? 0.75 : 0.85) * G;
    function sn(v) { return Math.round(v - 0.5) + 0.5; }
    function X(x) { return sn(cx + x * u); }
    function Y(y) { return sn(cy + y * u); }
    function Xl(x) { return cx + x * u; }
    function Yl(y) { return cy + y * u; }
    function tr(d, o) {
      o = o || {};
      return B.el(g, "path", { d: d, fill: o.fill || "none", stroke: o.c || INK, "stroke-width": n(o.w || W), "stroke-linecap": o.cap || "butt", "stroke-linejoin": o.join || "miter", "stroke-dasharray": o.dash || null });
    }
    function poli(pts, o) { // vértices ajustados al centro del píxel: horizontales y verticales salen nítidas
      o = o || {};
      var d = "", i;
      for (i = 0; i < pts.length; i++) d += (i ? " L" : "M") + n(o.libre ? Xl(pts[i][0]) : X(pts[i][0])) + "," + n(o.libre ? Yl(pts[i][1]) : Y(pts[i][1]));
      if (o.cerrado) d += " Z";
      return tr(d, o);
    }
    function l(x1, y1, x2, y2, o) { return poli([[x1, y1], [x2, y2]], o); }
    function fino(x1, y1, x2, y2, o) { o = o || {}; o.c = o.c || GR; o.w = o.w || F; return l(x1, y1, x2, y2, o); }
    function eje(x1, y1, x2, y2) { return l(x1, y1, x2, y2, { c: GR, w: F, dash: mini ? "2.6 1 0.8 1" : "3.6 1.2 0.9 1.2" }); }
    function oculta(pts, o) { o = o || {}; o.dash = o.dash || (mini ? "1.6 1.2" : "2 1.4"); o.w = o.w || F + 0.15; return poli(pts, o); }
    function rect(x, y, w, h, o) { return poli([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { cerrado: true, c: o && o.c, w: o && o.w, fill: o && o.fill, dash: o && o.dash }); }
    function lleno(x, y, w, h, c) { var x0 = X(x) - 0.5, y0 = Y(y) - 0.5, x1 = X(x + w) + 0.5, y1 = Y(y + h) + 0.5; return B.el(g, "rect", { x: n(x0), y: n(y0), width: n(x1 - x0), height: n(y1 - y0), fill: c || INK }); }
    function barra(x0, x1, y0, y1) { // rectángulo lleno con los bordes en el borde del píxel
      var a = Math.round(Xl(x0)), b = Math.max(Math.round(Xl(x1)), a + 1), c = Math.round(Yl(y0)), d = Math.round(Yl(y1));
      return B.el(g, "rect", { x: a, y: Math.min(c, d), width: b - a, height: Math.max(Math.abs(d - c), 1), fill: INK });
    }
    function curva(pts, o) {
      o = o || {};
      var N = pts.length, i, P = pts.map(function (q) { return [Xl(q[0]), Yl(q[1])]; }), d = "M" + n(P[0][0]) + "," + n(P[0][1]);
      if (N < 3) { for (i = 1; i < N; i++) d += " L" + n(P[i][0]) + "," + n(P[i][1]); }
      else {
        d += " L" + n((P[0][0] + P[1][0]) / 2) + "," + n((P[0][1] + P[1][1]) / 2);
        for (i = 1; i < N - 1; i++) d += " Q" + n(P[i][0]) + "," + n(P[i][1]) + " " + n((P[i][0] + P[i + 1][0]) / 2) + "," + n((P[i][1] + P[i + 1][1]) / 2);
        d += " L" + n(P[N - 1][0]) + "," + n(P[N - 1][1]);
      }
      o.join = "round";
      return tr(d, o);
    }
    function circ(x, y, rad, o) { o = o || {}; return B.el(g, "circle", { cx: n(Xl(x)), cy: n(Yl(y)), r: n(rad * u), fill: o.fill || "none", stroke: o.c || INK, "stroke-width": n(o.w || W) }); }
    function punto(x, y, rad, o) { o = o || {}; return B.el(g, "circle", { cx: n(Xl(x)), cy: n(Yl(y)), r: n(rad * (mini ? 1 : 1.2) * G), fill: o.c || INK }); }
    function punta(x, y, ang, o) { // punta llena y angosta, como en una cota
      o = o || {};
      var L = (o.l || (mini ? 3.3 : 3.8)) * G, h = L * (o.ancho || (mini ? 0.44 : 0.36)), px = (o.libre ? Xl(x) : X(x)), py = (o.libre ? Yl(y) : Y(y));
      var bx = px - L * Math.cos(ang), by = py - L * Math.sin(ang);
      return B.el(g, "path", { d: "M" + n(px) + "," + n(py) + " L" + n(bx - h * Math.sin(ang)) + "," + n(by + h * Math.cos(ang)) + " L" + n(bx + h * Math.sin(ang)) + "," + n(by - h * Math.cos(ang)) + " Z", fill: o.c || INK });
    }
    function flecha(x1, y1, x2, y2, o) {
      o = o || {};
      var ang = Math.atan2(y2 - y1, x2 - x1), L = (o.l || (mini ? 3.3 : 3.8)) * G * 0.7 / u;
      l(x1, y1, x2 - L * Math.cos(ang), y2 - L * Math.sin(ang), { c: o.c, w: o.w, dash: o.dash });
      punta(x2, y2, ang, o);
    }
    function marca(x, y, ang, o) { // tic de cota: una rayita a 45° respecto de la línea
      o = o || {};
      var L = (o.l || (mini ? 0.95 : 1.5)) * G, a = ang + Math.PI / 4, px = X(x), py = Y(y);
      return tr("M" + n(px - L * Math.cos(a)) + "," + n(py - L * Math.sin(a)) + " L" + n(px + L * Math.cos(a)) + "," + n(py + L * Math.sin(a)), { c: o.c || INK, w: o.w || F + 0.1 });
    }
    function trama(x, y, w, h, paso, o) { // rayado a 45° recortado al rectángulo
      o = o || {};
      var c, xa, xb, p2 = paso || 2;
      for (c = x + y + p2 * 0.6; c < x + w + y + h - 0.2; c += p2) {
        xa = Math.max(x, c - (y + h)); xb = Math.min(x + w, c - y);
        if (xb - xa > 0.25) l(xa, c - xa, xb, c - xb, { c: o.c || INK, w: o.w || F, libre: true });
      }
    }
    function escuadras() { // las cuatro esquinas del recuadro del dibujo; solo en grande
      if (mini) return;
      var a = 7.3, b = 5.9;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { poli([[q[0] * b, q[1] * a], [q[0] * a, q[1] * a], [q[0] * a, q[1] * b]], { c: "#B9B9B9", w: 0.8 * G }); });
    }
    return { u: u, mini: mini, W: W, F: F, poli: poli, l: l, fino: fino, eje: eje, oculta: oculta, rect: rect, lleno: lleno, barra: barra, curva: curva, circ: circ, punto: punto, punta: punta, flecha: flecha, marca: marca, trama: trama, escuadras: escuadras };
  }

  var PLA = {
    encoder: function (p) { // tronco que se angosta sobre su eje: de la entrada a la representación
      p.eje(-6.9, 0, 6.9, 0);
      p.poli([[-5.5, -5.5], [2.5, -2], [2.5, 2], [-5.5, 5.5]], { cerrado: true, fill: "#FFFFFF" });
      p.punto(5.5, 0, 1.4);
    },
    decoder: function (p) { // tronco que se abre desde la representación; el retorno lleva la salida de vuelta a la entrada
      p.poli([[-2.5, 0.5], [5.5, -2.5], [5.5, 6.5], [-2.5, 3.5]], { cerrado: true });
      p.poli([[5.5, -2.5], [5.5, -5.5], [-5.5, -5.5], [-5.5, -2.4]], { w: p.F + 0.15 });
      p.punta(-5.5, -0.2, Math.PI / 2, { l: p.mini ? 2.8 : 3.4 });
      p.punto(-5.5, 2, 1.4);
    },
    bloque: function (p) { // corte de dos subcapas (la rayada es la atención) con el desvío residual acotado al costado
      p.rect(-6.5, 1.5, 8, 4.5);
      p.trama(-6.5, 1.5, 8, 4.5, 1.9);
      p.rect(-6.5, -6, 8, 4.5);
      p.poli([[3.5, 6], [5.5, 6], [5.5, -6], [4.6, -6]], { w: p.F + 0.15 });
      p.punta(3, -6, Math.PI, { l: p.mini ? 2.6 : 3.2 });
      if (!p.mini) { p.l(5.5, 0, 4.6, 0, { w: p.F + 0.15 }); p.punta(3, 0, Math.PI, { l: 3.2 }); }
    },
    predictor: function (p) { // lo visible en lleno, lo que falta en línea oculta, y la flecha que lo predice
      var salto = bez([-4, 0], [0.2, -11.6], [4, -0.2], 14);
      p.lleno(-6, 1.5, 4, 4);
      p.oculta([[2, 1.5], [6, 1.5], [6, 5.5], [2, 5.5]], { cerrado: true, w: p.F + 0.25 });
      p.curva(salto.slice(0, 13), { w: p.F + 0.15 });
      p.punta(4, 0.6, rumbo(salto), { libre: true, l: p.mini ? 2.8 : 3.4 });
    },
    mlp: function (p) { // de un nodo a la capa oculta (sobre su eje) y de vuelta a uno
      var L = [-5.5, 0], R = [5.5, 0], M = [[0, -5.5], [0, 0], [0, 5.5]];
      p.eje(0, -6.9, 0, 6.9);
      M.forEach(function (m) { p.l(L[0], L[1], m[0], m[1], { w: p.F + 0.15, libre: true }); p.l(m[0], m[1], R[0], R[1], { w: p.F + 0.15, libre: true }); });
      p.punto(L[0], L[1], 1.4); p.punto(R[0], R[1], 1.4);
      M.forEach(function (m) { p.punto(m[0], m[1], 1.4); });
    },
    embedding: function (p) { // tabla en la que se extrae una fila
      p.lleno(-6.5, -3.5, 7, 3);
      p.rect(-6.5, -6.5, 7, 13);
      [0.5, 3.5].forEach(function (y) { p.fino(-6.5, y, 0.5, y, { c: INK }); });
      p.flecha(0.5, -2, 6.9, -2);
    },
    posicion: function (p) { // escala graduada con un índice sobre una división
      p.l(-6.5, 4.5, 6.5, 4.5);
      [-5.5, -2.75, 0, 2.75, 5.5].forEach(function (x, i) { p.l(x, 4.5, x, i % 2 ? 2.5 : 0.5, { w: p.F + 0.1 }); });
      p.punta(2.75, 1.4, Math.PI / 2, { l: (p.mini ? 5 : 6.4), ancho: 0.42 });
      if (!p.mini) p.fino(2.75, -6.5, 2.75, -4.4);
    },
    lineal: function (p) { // cada entrada unida a cada salida: una matriz de pesos
      var A = [[-5.5, -3], [-5.5, 3]], Z = [[5.5, -5.5], [5.5, 0], [5.5, 5.5]];
      A.forEach(function (a) { Z.forEach(function (z) { p.l(a[0], a[1], z[0], z[1], { w: p.F + 0.15, libre: true }); }); });
      A.concat(Z).forEach(function (q) { p.punto(q[0], q[1], 1.4); });
    },
    conv: function (p) { // núcleo en trazo grueso sobre la grilla; en línea oculta, su posición siguiente
      var m = p.mini ? 5.5 : 6.5, c = 2 * m / 3, i, q;
      for (i = 0; i <= 3; i++) { q = -m + c * i; p.fino(q, -m, q, m); p.fino(-m, q, m, q); }
      if (!p.mini) p.oculta([[-m + c, -m + c], [m, -m + c], [m, m], [-m + c, m]], { cerrado: true });
      p.rect(-m, -m, 2 * c, 2 * c, { w: p.W + 0.3 });
    },
    atencion: function (p) { // arcos entre posiciones, con el grosor de línea como peso
      p.fino(-6.9, 4.5, 6.9, 4.5);
      p.curva(arco(0, 4.5, 5.5, 10, 0, -180, 18), { w: p.F });
      p.curva(arco(2.75, 4.5, 2.75, 5, 0, -180, 14), { w: p.W + 0.9 });
      [-5.5, 0, 5.5].forEach(function (x) { p.punto(x, 4.5, 1.5); });
    },
    activacion: function (p, v) { // la función sobre sus ejes
      var t = trazado(v), e = t.e, i;
      p.fino(-6.8, e.oy, 6.8, e.oy);
      p.fino(e.ox, -6.8, e.ox, 6.8);
      if (!p.mini) for (i = -2; i <= 2; i++) { if (i) { p.fino(e.ox + i * e.kx, e.oy - 0.7, e.ox + i * e.kx, e.oy + 0.7); } }
      if (v === "tanh") { p.eje(-6.5, -5.2, 6.5, -5.2); p.eje(-6.5, 5.2, 6.5, 5.2); }
      if (t.clave === "sigmoid") p.eje(-6.5, e.oy - e.ky, 6.5, e.oy - e.ky);
      if (t.clave === "relu") p.poli([[-6.5, e.oy], [e.ox, e.oy], [e.ox + 6.5, e.oy - 6.5]], { w: p.W + 0.25, libre: true });
      else p.curva(t.pts, { w: p.W + 0.25 });
    },
    softmax: function (p) { // barras positivas sobre una escala de 0 a 1: la marca de arriba es la unidad que suman entre todas
      var H = 11, base = 5.5, xs = [-5, -2, 1, 4];
      PROB.forEach(function (q, i) { p.barra(xs[i], xs[i] + 2, base, base - H * q); });
      p.fino(-6.5, base, -6.5, base - H);
      p.fino(-6.5, base - H, -4.9, base - H, { c: INK });
      if (!p.mini) p.fino(-6.5, base - H / 2, -5.5, base - H / 2, { c: INK });
      p.l(-6.9, base, 6.9, base);
    },
    norma: function (p) { // radios acotados: todo vector termina sobre el mismo arco
      var ox = -5.5, oy = 5.5, R = 11, a, c, s2;
      p.fino(ox - 1.3, oy, ox + R + 1, oy); p.fino(ox, oy + 1.3, ox, oy - R - 1);
      p.curva(arco(ox, oy, R, R, 0, -90, 18), { w: p.W });
      [-22, -58].forEach(function (g2) {
        a = g2 * Math.PI / 180; c = Math.cos(a); s2 = Math.sin(a);
        p.l(ox, oy, ox + (R - 2) * c, oy + (R - 2) * s2, { w: p.F + 0.15, libre: true });
        p.punta(ox + (R - 0.5) * c, oy + (R - 0.5) * s2, a, { libre: true, l: p.mini ? 2.9 : 3.5 });
      });
      if (!p.mini) { a = -58 * Math.PI / 180; p.oculta([[ox + (R + 0.7) * Math.cos(a), oy + (R + 0.7) * Math.sin(a)], [ox + (R + 2.6) * Math.cos(a), oy + (R + 2.6) * Math.sin(a)]], { libre: true, c: GR }); }
    },
    suma: function (p) { // círculo con sus ejes (el signo más) y la derivación que vuelve a entrar
      p.l(-1.5, 6.9, -1.5, 2);
      p.poli([[-1.5, 5.5], [5.5, 5.5], [5.5, -2.5], [4.6, -2.5]], { w: p.F + 0.15 });
      p.punta(2.9, -2.5, Math.PI, { l: p.mini ? 2.6 : 3.2 });
      p.circ(-1.5, -2.5, 4.3, { fill: "#FFFFFF" });
      p.l(-4.5, -2.5, 1.5, -2.5); p.l(-1.5, -5.5, -1.5, 0.5);
    },
    producto: function (p) { // círculo con centro marcado: el producto punto a punto de la lámina
      p.eje(-6.9, 0, 6.9, 0); p.eje(0, -6.9, 0, 6.9);
      p.circ(0, 0, 4.6, { fill: "#FFFFFF" });
      p.punto(0, 0, 1.7);
    },
    concat: function (p) { // dos piezas a tope y la cota en cadena de sus anchos
      p.rect(-6.5, -5.5, 5.5, 6);
      p.rect(-1, -5.5, 7.5, 6);
      p.trama(-1, -5.5, 7.5, 6, 2);
      p.fino(-6.5, 4.5, 6.5, 4.5, { c: INK });
      p.marca(-6.5, 4.5, 0); p.marca(-1, 4.5, 0); p.marca(6.5, 4.5, 0);
      if (!p.mini) { p.fino(-6.5, 1.8, -6.5, 5.4); p.fino(-1, 1.8, -1, 5.4); p.fino(6.5, 1.8, 6.5, 5.4); }
    },
    pooling: function (p) { // una región de 2 × 2 proyectada sobre una sola celda
      p.fino(0.5, -3.5, 3.5, -1.5); p.fino(0.5, 3.5, 3.5, 1.5);
      p.rect(-6.5, -3.5, 7, 7);
      p.l(-3, -3.5, -3, 3.5, { w: p.F + 0.1 }); p.l(-6.5, 0, 0.5, 0, { w: p.F + 0.1 });
      p.lleno(3.5, -1.5, 3, 3);
    },
    mascara: function (p) { // grilla con las celdas tapadas rayadas
      var m = p.mini ? 5.5 : 6.5, c = 2 * m / 3, i, q;
      OCULTAS.forEach(function (o) { p.trama(-m + c * o[1], -m + c * o[0], c, c, 1.55, { w: p.F + 0.15 }); });
      for (i = 1; i < 3; i++) { q = -m + c * i; p.fino(q, -m, q, m, { c: INK }); p.fino(-m, q, m, q, { c: INK }); }
      p.rect(-m, -m, 2 * m, 2 * m);
    },
    muestreo: function (p) { // campana con el eje en la media y una ordenada: el valor que salió
      var pts = [], x, sx = 2.5, base = 4.5, alto = 10.5;
      for (x = -6.5; x <= 6.501; x += 0.5) pts.push([x, base - alto * Math.exp(-x * x / (2 * 2.3 * 2.3))]);
      p.eje(0, -6.9, 0, 6.9);
      p.l(-6.9, base, 6.9, base, { w: p.F + 0.1 });
      p.curva(pts);
      p.l(sx, base, sx, base - alto * Math.exp(-sx * sx / (2 * 2.3 * 2.3)), { w: p.F + 0.15 });
      p.punto(sx, base, 1.8);
    },
    cuantizacion: function (p) { // escalera de niveles a caballo de la recta identidad
      var d = 13 / 3;
      p.eje(-6.9, 6.9, 6.9, -6.9);
      p.poli([[-6.5, d], [-d / 2, d], [-d / 2, 0], [d / 2, 0], [d / 2, -d], [6.5, -d]], { w: p.W + 0.2 });
      if (!p.mini) { [-d, 0, d].forEach(function (y) { p.fino(-6.9, y, -5.5, y, { c: INK }); }); }
    },
    perdida: function (p) { // la distancia acotada entre la predicción (punto) y el objetivo (centro marcado)
      var a = Math.atan2(-1, 1), q = 2.6 * Math.SQRT1_2;
      p.fino(-3.5, 3.5, 3.5 - q, -3.5 + q, { c: INK, w: p.F + 0.15, libre: true });
      p.marca(-3.5, 3.5, a); p.marca(3.5 - q, -3.5 + q, a);
      p.circ(3.5, -3.5, 2.6, { w: p.W });
      p.punto(3.5, -3.5, 0.8);
      if (!p.mini) { p.fino(3.5, -6.9, 3.5, -6.1, { c: INK }); p.fino(6.1, -3.5, 6.9, -3.5, { c: INK }); p.fino(3.5, -0.9, 3.5, -0.1, { c: INK }); p.fino(0.1, -3.5, 0.9, -3.5, { c: INK }); }
      p.punto(-3.5, 3.5, 1.7);
    },
    stopgrad: function (p) { // la ida pasa; la vuelta, en línea de trazos, termina contra un tope rayado
      var i;
      p.flecha(-6.5, -3.5, 6.9, -3.5, { w: p.W + 0.15, l: p.mini ? 3.6 : 4.2 });
      p.l(-1.5, 0, -1.5, 6.9, { w: p.W + 0.4 });
      for (i = 0; i < 3; i++) p.fino(-1.5, 1 + i * 2.2, -3.8, 3.3 + i * 2.2, { c: INK, w: p.F + 0.1, libre: true });
      p.l(6.9, 3.5, 2.4, 3.5, { w: p.W, dash: p.mini ? "1.8 1.1" : "2.4 1.5" });
      p.punta(-0.6, 3.5, Math.PI, { l: p.mini ? 3.3 : 3.9 });
    },
    ema: function (p) { // la serie cruda en gris y su media móvil, que la sigue de lejos
      var s2 = serieEma();
      p.poli(s2.cruda, { c: GR, w: p.F, libre: true, join: "round" });
      p.curva(s2.ema, { w: p.W + 0.25 });
    }
  };

  window.ICONOS.push({
    n: 36, id: "plano-tecnico", nombre: "Plano técnico", modulos: true,
    idea: "El mecanismo de cada componente dibujado como un plano: línea de tinta fina y exacta, con las marcas del dibujo técnico (ejes de simetría, cotas, rayados y líneas ocultas) en tinta y grises.",
    glifo: function (g, tipo, cx, cy, s, tono, variante) {
      var fn = PLA[tipo], p;
      if (!fn) return;
      p = Plano(g, cx, cy, s);
      p.escuadras();
      fn(p, variante);
    }
  });
})();
