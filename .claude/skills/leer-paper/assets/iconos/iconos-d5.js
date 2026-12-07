/*
 * Opciones 7 («Pestaña con nombre») y 9 («Duotono») de íconos por tipo de componente.
 *
 * Las dos comparten un mismo alfabeto de glifos, dibujado en una retícula de 12 × 12 unidades con un solo grosor
 * de trazo y dos tintas: P (principal, lo que la operación produce o hace) y S (secundaria, el contexto).
 * Lo que cambia entre opciones es el montaje:
 *   7. el glifo va diminuto en una pestaña de carpeta sobre el borde superior izquierdo, junto al código del tipo;
 *   9. el glifo va a dos tonos sobre una baldosa cuyo color anuncia la familia del tipo, y la baldosa entera es la
 *      ficha de la esquina de la caja (contrato nuevo de la base: ficha, muestra y modulos).
 * Los cuatro tipos de módulo (encoder, decoder, bloque, predictor) están en el alfabeto común, pero solo la opción 9
 * declara modulos: true; la 7 sigue en el contrato anterior y nunca los pide.
 * No se usan <defs>, así que no hay ids que puedan chocar entre SVG de una misma página.
 */
(function () {
  "use strict";
  var B = window.BASE, el = B.el;

  function n2(v) { return Math.round(v * 100) / 100; }

  /* ================= Trazador común ================= */

  /* k: lápiz sobre una retícula de 12 unidades centrada en (cx, cy). pal = { p, s, bg, w } con w en px. */
  function lapiz(g, cx, cy, s, pal) {
    var u = s / 12;
    return {
      g: g, u: u, p: pal.p, s: pal.s, bg: pal.bg, w: pal.w,
      X: function (v) { return n2(cx + v * u); },
      Y: function (v) { return n2(cy + v * u); }
    };
  }
  /* Lista mixta de comandos y pares de coordenadas: ["M", x, y, "L", x, y, "C", x1, y1, x2, y2, x, y, "Z"]. */
  function ruta(k, a) {
    var d = "", i = 0;
    while (i < a.length) {
      if (typeof a[i] === "string") { d += a[i]; i += 1; }
      else { d += k.X(a[i]) + "," + k.Y(a[i + 1]) + " "; i += 2; }
    }
    return d;
  }
  function trazo(k, a, col, o) {
    o = o || {};
    return el(k.g, "path", {
      d: ruta(k, a), fill: o.fill || "none", stroke: col, "stroke-width": o.w || k.w,
      "stroke-linecap": o.cap || "round", "stroke-linejoin": o.join || "round"
    });
  }
  function mancha(k, a, col) { return el(k.g, "path", { d: ruta(k, a), fill: col }); }
  function bloque(k, x0, y0, x1, y1, col, r) {
    return el(k.g, "rect", {
      x: k.X(x0), y: k.Y(y0), width: n2((x1 - x0) * k.u), height: n2((y1 - y0) * k.u), rx: n2((r || 0) * k.u), fill: col
    });
  }
  function marco(k, x0, y0, x1, y1, col, r, fill) {
    return el(k.g, "rect", {
      x: k.X(x0), y: k.Y(y0), width: n2((x1 - x0) * k.u), height: n2((y1 - y0) * k.u), rx: n2((r || 0) * k.u),
      fill: fill || "none", stroke: col, "stroke-width": k.w
    });
  }
  function punto(k, x, y, r, col) { return el(k.g, "circle", { cx: k.X(x), cy: k.Y(y), r: n2(r * k.u), fill: col }); }
  function aro(k, x, y, r, col) {
    return el(k.g, "circle", { cx: k.X(x), cy: k.Y(y), r: n2(r * k.u), fill: "none", stroke: col, "stroke-width": k.w });
  }
  /* Forma llena de esquinas redondeadas de radio r: el relleno y un borde de 2r en la misma tinta. */
  function solido(k, a, col, r) {
    return el(k.g, "path", { d: ruta(k, a), fill: col, stroke: col, "stroke-width": n2(2 * r * k.u), "stroke-linejoin": "round" });
  }

  /* ---------- Funciones de activación, dibujadas como gráficas verdaderas ---------- */
  function sigmoide(x) { return 1 / (1 + Math.exp(-x)); }
  function erf(x) {
    var s = x < 0 ? -1 : 1, t;
    x = Math.abs(x);
    t = 1 / (1 + 0.3275911 * x);
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
  }
  /* Ventana [xa, xb] × [ya, yb] del plano llevada al cuadro ±5 del glifo. Los ejes van en S, la curva en P. */
  var VENTANA = {
    // SiLU y GELU comparten ventana para que se puedan comparar. El eje vertical va estirado (unas cinco veces) para
    // que el valle bajo cero se vea a 1x: mínimo de SiLU en (-1.28, -0.28), de GELU en (-0.75, -0.17).
    silu: { f: function (x) { return x * sigmoide(x); }, xa: -4.2, xb: 1.5, ya: -0.4, yb: 0.71 },
    gelu: { f: function (x) { return 0.5 * x * (1 + erf(x / Math.SQRT2)); }, xa: -4.2, xb: 1.5, ya: -0.4, yb: 0.71 },
    sigmoid: { f: sigmoide, xa: -5.2, xb: 5.2, ya: -0.16, yb: 1.08 },
    tanh: { f: function (x) { return (Math.exp(2 * x) - 1) / (Math.exp(2 * x) + 1); }, xa: -2.7, xb: 2.7, ya: -1.16, yb: 1.16 }
  };
  function grafica(k, v) {
    var sx = 10 / (v.xb - v.xa), sy = 10 / (v.yb - v.ya);
    var X0 = -5 - v.xa * sx, Y0 = 5 + v.ya * sy, a = [], i, n = 40, x, y, xp = 0, yp = 0;
    trazo(k, ["M", -5, Y0, "L", 5, Y0], k.s);
    trazo(k, ["M", X0, -5, "L", X0, 5], k.s);
    for (i = 0; i <= n; i += 1) {
      x = v.xa + (v.xb - v.xa) * i / n;
      y = v.f(x);
      if (y > v.yb) {
        // La curva sale por arriba de la ventana: se corta justo en el borde.
        if (i) a.push("L", -5 + (xp + (x - xp) * (v.yb - yp) / (y - yp) - v.xa) * sx, -5);
        break;
      }
      a.push(i ? "L" : "M", -5 + (x - v.xa) * sx, 5 - (y - v.ya) * sy);
      xp = x; yp = y;
    }
    trazo(k, a, k.p);
  }

  /* ---------- El alfabeto ---------- */
  function dibujar(k, tipo, variante) {
    var P = k.p, S = k.s, a, i, x;
    switch (tipo) {
      case "embedding":
        // Tabla de tres filas; la fila elegida sale hacia la derecha.
        bloque(k, -5.3, -5.2, 2.3, -2.8, S, 0.9);
        bloque(k, -5.3, 2.8, 2.3, 5.2, S, 0.9);
        bloque(k, -2.3, -1.2, 5.3, 1.2, P, 0.9);
        break;
      case "posicion":
        // Una sinusoide completa sobre el eje de posiciones.
        trazo(k, ["M", -5, 0, "L", 5, 0], S);
        a = [];
        for (i = 0; i <= 28; i += 1) { x = -5 + 10 * i / 28; a.push(i ? "L" : "M", x, -4.2 * Math.sin(2 * Math.PI * (x + 5) / 10)); }
        trazo(k, a, P);
        break;
      case "lineal":
        // La matriz de pesos W entre corchetes.
        trazo(k, ["M", -3.1, -5, "L", -5, -5, "L", -5, 5, "L", -3.1, 5], P);
        trazo(k, ["M", 3.1, -5, "L", 5, -5, "L", 5, 5, "L", 3.1, 5], P);
        punto(k, -1.75, -2.1, 1.25, P); punto(k, 1.75, 2.1, 1.25, P);
        punto(k, 1.75, -2.1, 1.25, S); punto(k, -1.75, 2.1, 1.25, S);
        break;
      case "conv":
        // Mapa de entrada con el núcleo pequeño apoyado en una esquina.
        bloque(k, -5.3, -5.3, 5.3, 5.3, S, 1.4);
        marco(k, -4.7, -4.7, 0.9, 0.9, P, 0.9, k.bg);
        trazo(k, ["M", 2.5, -3.6, "L", 4, -1.9, "L", 2.5, -0.2], P);
        break;
      case "mlp":
        // Red pequeña 1-3-1: dos capas lineales con las unidades ocultas en medio.
        trazo(k, ["M", -4.2, 0, "L", 0, -4.1, "L", 4.2, 0, "L", 0, 4.1, "Z", "M", -4.2, 0, "L", 4.2, 0], S);
        punto(k, -4.2, 0, 1.3, P); punto(k, 4.2, 0, 1.3, P);
        punto(k, 0, -4.1, 1.3, P); punto(k, 0, 0, 1.3, P); punto(k, 0, 4.1, 1.3, P);
        break;
      case "atencion":
        // Tres posiciones; la última mira a las otras con pesos distintos.
        trazo(k, ["M", -4.1, 2.3, "C", -4.1, -6.7, 4.1, -6.7, 4.1, 2.3], S);
        trazo(k, ["M", 0, 2.3, "C", 0, -2.7, 4.1, -2.7, 4.1, 2.3], P);
        punto(k, -4.1, 3.9, 1.3, P); punto(k, 0, 3.9, 1.3, P); punto(k, 4.1, 3.9, 1.3, P);
        break;
      case "activacion":
        if (variante === "relu") {
          // Cero exacto a la izquierda del origen, identidad a la derecha: quiebre en el origen.
          trazo(k, ["M", -5, 3.4, "L", 5, 3.4], S);
          trazo(k, ["M", -1.6, -5, "L", -1.6, 5], S);
          trazo(k, ["M", -5, 3.4, "L", -1.6, 3.4, "L", 5, -3.2], P, { join: "miter" });
        } else {
          grafica(k, VENTANA[variante] || VENTANA.tanh);
        }
        break;
      case "softmax":
        // Tres probabilidades: cada columna es una fracción de 1 y las tres suman una columna entera.
        bloque(k, -5.2, -5.2, -2.8, 5.2, S, 0.8); bloque(k, -1.2, -5.2, 1.2, 5.2, S, 0.8); bloque(k, 2.8, -5.2, 5.2, 5.2, S, 0.8);
        bloque(k, -5.2, 3.1, -2.8, 5.2, P, 0.8); bloque(k, -1.2, -0.5, 1.2, 5.2, P, 0.8); bloque(k, 2.8, 2.6, 5.2, 5.2, P, 0.8);
        break;
      case "norma":
        // Solo cambia la escala: una flecha doble entre dos topes fijos.
        trazo(k, ["M", -4.3, -5, "L", 4.3, -5], S);
        trazo(k, ["M", -4.3, 5, "L", 4.3, 5], S);
        trazo(k, ["M", 0, -2.4, "L", 0, 2.4], P);
        mancha(k, ["M", 0, -4.1, "L", 2.2, -1.5, "L", -2.2, -1.5, "Z"], P);
        mancha(k, ["M", 0, 4.1, "L", 2.2, 1.5, "L", -2.2, 1.5, "Z"], P);
        break;
      case "suma":
        aro(k, 0, 0, 4.7, P);
        trazo(k, ["M", -2.4, 0, "L", 2.4, 0, "M", 0, -2.4, "L", 0, 2.4], P);
        break;
      case "producto":
        aro(k, 0, 0, 4.7, P);
        punto(k, 0, 0, 1.6, P);
        break;
      case "concat":
        // Dos tensores pegados lado a lado en una sola pieza.
        bloque(k, -5.3, -4, 5.3, 4, S, 1.2);
        mancha(k, ["M", -4.1, -4, "L", 0, -4, "L", 0, 4, "L", -4.1, 4, "Q", -5.3, 4, -5.3, 2.8, "L", -5.3, -2.8, "Q", -5.3, -4, -4.1, -4, "Z"], P);
        break;
      case "pooling":
        // Una región de 2 × 2 se reduce a un solo valor.
        bloque(k, -5.3, -5.3, -2.5, -2.5, S, 0.6); bloque(k, -1.4, -5.3, 1.4, -2.5, S, 0.6);
        bloque(k, -5.3, -1.4, -2.5, 1.4, S, 0.6); bloque(k, -1.4, -1.4, 1.4, 1.4, S, 0.6);
        bloque(k, 2.5, 2.5, 5.3, 5.3, P, 0.6);
        break;
      case "mascara":
        // Matriz 3 × 3: el triángulo de arriba a la derecha queda tapado.
        bloque(k, -5.3, -5.3, 5.3, 5.3, S, 1.3);
        mancha(k, ["M", -4, -5.3, "L", -1.77, -5.3, "L", -1.77, -1.77, "L", 1.77, -1.77, "L", 1.77, 1.77, "L", 5.3, 1.77, "L", 5.3, 4,
          "Q", 5.3, 5.3, 4, 5.3, "L", -4, 5.3, "Q", -5.3, 5.3, -5.3, 4, "L", -5.3, -4, "Q", -5.3, -5.3, -4, -5.3, "Z"], P);
        break;
      case "muestreo":
        // Una campana y tres muestras que caen de ella.
        a = [];
        for (i = 0; i <= 28; i += 1) { x = -5 + 10 * i / 28; a.push(i ? "L" : "M", x, 1.6 - 6.3 * Math.exp(-x * x / 6.1)); }
        mancha(k, a.concat(["L", 5, 1.6, "L", -5, 1.6, "Z"]), S);
        trazo(k, a, P);
        punto(k, -3.4, 4.3, 1.1, P); punto(k, -0.2, 4.3, 1.1, P); punto(k, 3.1, 4.3, 1.1, P);
        break;
      case "cuantizacion":
        // El valor continuo (diagonal) salta al nivel más cercano (escalera centrada en la diagonal).
        trazo(k, ["M", -5, 5, "L", 5, -5], S);
        trazo(k, ["M", -5, 3.33, "L", -1.67, 3.33, "L", -1.67, 0, "L", 1.67, 0, "L", 1.67, -3.33, "L", 5, -3.33], P, { join: "miter" });
        break;
      case "perdida":
        // Predicción (punto) frente a objetivo (aro) y la distancia que los separa.
        trazo(k, ["M", -1.5, 1.5, "L", 0.9, -0.9], S);
        punto(k, -3.2, 3.2, 1.9, P);
        aro(k, 2.8, -2.8, 2.2, P);
        break;
      case "stopgrad":
        // Arriba el valor pasa hacia adelante; abajo el gradiente vuelve y choca con una barrera.
        trazo(k, ["M", -5, -2.6, "L", 2.6, -2.6], P);
        mancha(k, ["M", 5.3, -2.6, "L", 2.2, -4.8, "L", 2.2, -0.4, "Z"], P);
        trazo(k, ["M", 5, 2.8, "L", 1.4, 2.8], S);
        mancha(k, ["M", -0.3, 2.8, "L", 2.2, 0.9, "L", 2.2, 4.7, "Z"], S);
        trazo(k, ["M", -1.9, 0.5, "L", -1.9, 5.1], P);
        break;
      case "ema":
        // Los pesos dan un salto (escalón) y su copia los alcanza despacio: respuesta exponencial de la media móvil.
        trazo(k, ["M", -5, 3.8, "L", -3.2, 3.8, "L", -3.2, -3.8, "L", 5, -3.8], S, { join: "miter" });
        a = ["M", -5, 3.8];
        for (i = 0; i <= 24; i += 1) { x = -3.2 + 8.2 * i / 24; a.push("L", x, -3.8 + 7.6 * Math.exp(-(x + 3.2) / 2.4)); }
        trazo(k, a, P);
        break;
      case "encoder":
      case "decoder":
        // Un trapecio partido en dos por un corte. Encoder: la entrada ancha (S) se estrecha hasta la representación
        // compacta que produce (P). Decoder, el mismo trapecio en espejo: de la representación (S) se abre la salida
        // que genera (P).
        x = tipo === "encoder" ? 1 : -1;
        solido(k, ["M", -4.7 * x, -4.5, "L", 1.3 * x, -2.8, "L", 1.3 * x, 2.8, "L", -4.7 * x, 4.5, "Z"], x > 0 ? S : P, 0.6);
        solido(k, ["M", 3.7 * x, -2.1, "L", 4.7 * x, -1.85, "L", 4.7 * x, 1.85, "L", 3.7 * x, 2.1, "Z"], x > 0 ? P : S, 0.6);
        break;
      case "bloque":
        // Dos subcapas apiladas (P), cada una enganchada a la vía residual que pasa de largo por el costado (S).
        trazo(k, ["M", 4.6, -4.7, "L", 4.6, 4.7, "M", 1.2, -3.2, "L", 4.6, -3.2, "M", 1.2, 3.2, "L", 4.6, 3.2], S);
        bloque(k, -5.3, -5.3, 1.2, -1.1, P, 0.9);
        bloque(k, -5.3, 1.1, 1.2, 5.3, P, 0.9);
        break;
      case "predictor":
        // Rejilla de cuatro parches: tres visibles (S) y el que falta, que es el que se predice (P, hueco).
        bloque(k, -5.3, -5.3, -0.6, -0.6, S, 0.9);
        bloque(k, -5.3, 0.6, -0.6, 5.3, S, 0.9);
        bloque(k, 0.6, 0.6, 5.3, 5.3, S, 0.9);
        x = k.w / k.u / 2;   // medio trazo, para que el marco hueco ocupe la misma celda que los parches llenos
        marco(k, 0.6 + x, -5.3 + x, 5.3 - x, -0.6 - x, P, 0.5);
        break;
      default:
        marco(k, -4.5, -4.5, 4.5, 4.5, P, 1.2);
    }
  }

  /* ================= Opción 7 · Pestaña con nombre ================= */

  var CODIGO = {
    embedding: "EMB", posicion: "POS", lineal: "LIN", conv: "CONV", mlp: "MLP", atencion: "ATT", activacion: "ACT",
    softmax: "SMAX", norma: "NORM", suma: "ADD", producto: "MUL", concat: "CAT", pooling: "POOL", mascara: "MASK",
    muestreo: "SAMP", cuantizacion: "QUANT", perdida: "LOSS", stopgrad: "SG", ema: "EMA"
  };
  var MONO = {
    claro: { p: B.C.ink, s: "#7C7C7C" },
    oscuro: { p: B.C.white, s: "#C6C6C6" }
  };
  var P7 = { alto: 8, glifo: 10, cuerpo: 7.5, r1: 4.5, r2: 3 };

  function glifoMono(g, tipo, cx, cy, s, tono, variante, bg) {
    var m = MONO[tono === "oscuro" ? "oscuro" : "claro"];
    dibujar(lapiz(g, cx, cy, s, { p: m.p, s: m.s, bg: bg || (tono === "oscuro" ? B.C.dark : B.C.white), w: Math.max(1.2, s * 0.1) }), tipo, variante);
  }

  var ANCHO = { A: 0.72, C: 0.72, D: 0.72, E: 0.67, G: 0.78, I: 0.28, K: 0.72, L: 0.61, M: 0.83, N: 0.72, O: 0.78, P: 0.67, Q: 0.78, S: 0.67, T: 0.61, U: 0.72, V: 0.67, X: 0.67 };
  function rotulo(g, x, y, s, fill) {
    return B.txt(g, x, y, s, { size: P7.cuerpo, weight: 700, anchor: "start", fill: fill, spacing: ".05em" });
  }
  /* Ancho real del código si el SVG ya está en pantalla; si no, una estimación con anchos de Helvetica Bold. */
  function medir(g, s) {
    var w = 0, i, t;
    try {
      t = rotulo(g, 0, 0, s, "none");
      w = t.getComputedTextLength ? t.getComputedTextLength() : 0;
      g.removeChild(t);
    } catch (e) { w = 0; }
    if (!(w > 0)) { for (i = 0; i < s.length; i += 1) w += ((ANCHO[s.charAt(i)] || 0.7) + 0.05) * P7.cuerpo; }
    return w;
  }

  /* La caja y su pestaña son una sola silueta: la pestaña nace del borde izquierdo y vuelve al borde superior. */
  function cajaPestana(g, b, R) {
    var est = B.ESTILOS[b.estilo || "blanca"], tono = est.tono;
    var x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h, yt = y0 - P7.alto, r1 = P7.r1, r2 = P7.r2;
    var cod = CODIGO[b.tipo] || "", sg = P7.glifo;
    var gx = x0 + 4.6 + sg / 2, tx = gx + sg / 2 + 2.6, yc = y0 - 1.8;
    var T = tx + medir(g, cod) + 5.2;
    if (!cod || T + r2 > x1 - R) { cod = ""; T = gx + sg / 2 + 4.6; }
    el(g, "path", {
      d: "M" + x0 + "," + (y1 - R) + " V" + (yt + r1) + " A" + r1 + "," + r1 + " 0 0 1 " + (x0 + r1) + "," + yt +
        " H" + n2(T - r1) + " A" + r1 + "," + r1 + " 0 0 1 " + n2(T) + "," + (yt + r1) + " V" + (y0 - r2) +
        " A" + r2 + "," + r2 + " 0 0 0 " + n2(T + r2) + "," + y0 + " H" + (x1 - R) +
        " A" + R + "," + R + " 0 0 1 " + x1 + "," + (y0 + R) + " V" + (y1 - R) +
        " A" + R + "," + R + " 0 0 1 " + (x1 - R) + "," + y1 + " H" + (x0 + R) +
        " A" + R + "," + R + " 0 0 1 " + x0 + "," + (y1 - R) + " Z",
      fill: est.fill, stroke: est.stroke, "stroke-width": 1.5, "stroke-linejoin": "round"
    });
    glifoMono(g, b.tipo, gx, yc, sg, tono, b.variante, est.fill);
    if (cod) rotulo(g, n2(tx), n2(yc + P7.cuerpo * 0.36), cod, est.text);
    return B.cajaBase(g, b, { sinRect: true });
  }

  window.ICONOS.push({
    n: 7, id: "pestana-con-nombre", nombre: "Pestaña con nombre",
    idea: "Una pestaña de carpeta que nace del borde superior izquierdo de la caja lleva un glifo diminuto y el código del tipo en mayúsculas (ACT, NORM, ATT, LIN, EMB…), de modo que el tipo se lee como palabra y como dibujo sin mover el rótulo; en una activación el glifo es la curva de su función (ReLU, SiLU…).",
    glifo: function (g, tipo, cx, cy, s, tono, variante) { glifoMono(g, tipo, cx, cy, s, tono, variante); },
    caja: function (g, b) {
      if (!b.tipo) return B.cajaBase(g, b);
      return cajaPestana(g, b, 7);
    },
    muestra: function (g, t, cx, cy) {
      cajaPestana(g, { x: cx - 30, y: cy - 2, w: 60, h: 14, lineas: [], tipo: t.id, variante: t.variante, estilo: "blanca" }, 5);
      el(g, "rect", { x: cx - 13, y: cy + 3.6, width: 26, height: 2.8, rx: 1.4, fill: "#D9D9DE" });
    }
  });

  /* ================= Opción 9 · Duotono ================= */

  /* Tres matices y dos neutros, ninguno rosa ni azul. Cada uno trae la baldosa, su borde suave (sobre blanco), su
     borde firme (en la lámina, donde la ficha va a caballo de un borde negro), el tono medio (S) y el principal (P).
     Los módulos compuestos van en negativo: baldosa de tinta, P en blanco. */
  var TINTA = {
    verde: { baldosa: "#DCEBE3", borde: "#A9CDBB", firme: "#255C4B", s: "#8DBFA8", p: "#255C4B" },
    ambar: { baldosa: "#F3E9C6", borde: "#DCC88A", firme: "#6B5210", s: "#D4B865", p: "#6B5210" },
    arcilla: { baldosa: "#F3DDCD", borde: "#DDB59D", firme: "#874020", s: "#D69F7E", p: "#874020" },
    neutro: { baldosa: "#E7E7E9", borde: "#BEBEC3", firme: "#3A3A3E", s: "#9D9DA3", p: "#3A3A3E" },
    tinta: { baldosa: "#2E3036", borde: "#2E3036", firme: "#111111", s: "#8F939C", p: "#FFFFFF" }
  };
  var MATIZ = {
    modulo: "tinta", pesos: "verde", mezcla: "verde", "no-lineal": "ambar", norma: "ambar", aritmetica: "neutro",
    azar: "arcilla", entrenamiento: "arcilla"
  };

  /* Ancho del rótulo de una caja tal como lo dibuja cajaBase; 0 si el SVG todavía no está en pantalla. */
  function medirRotulo(g, s, negrita) {
    var w = 0, t;
    try {
      t = B.txt(g, 0, 0, s, { size: 11.5, weight: negrita ? 700 : 400, fill: "none" });
      w = t.getComputedTextLength ? t.getComputedTextLength() : 0;
      g.removeChild(t);
    } catch (e) { w = 0; }
    return w;
  }

  /* La baldosa de lado s centrada en (cx, cy) con su glifo. borde: "suave", "firme" o "sin" (del color de la baldosa);
     prop: lado del glifo como fracción de s. Nada sale del cuadrado de lado s. */
  function baldosa(g, tipo, cx, cy, s, variante, borde, prop) {
    var t = TINTA[MATIZ[B.FAMILIA[tipo]] || "neutro"], gs = s * prop;
    el(g, "rect", {
      x: n2(cx - s / 2 + 0.6), y: n2(cy - s / 2 + 0.6), width: n2(s - 1.2), height: n2(s - 1.2), rx: n2(s * 0.27),
      fill: t.baldosa, stroke: borde === "firme" ? t.firme : borde === "sin" ? t.baldosa : t.borde, "stroke-width": 1.2
    });
    dibujar(lapiz(g, cx, cy, gs, { p: t.p, s: t.s, bg: t.baldosa, w: Math.max(1.2, gs * 0.105) }), tipo, variante);
  }

  function glifoDuotono(g, tipo, cx, cy, s, tono, variante) {
    baldosa(g, tipo, cx, cy, s, variante, tono === "oscuro" ? "sin" : "suave", 0.66);
  }

  window.ICONOS.push({
    n: 9, id: "duotono", nombre: "Duotono", modulos: true,
    idea: "Un ícono a dos tonos sobre una baldosa redondeada cuyo color anuncia la familia (tinta, en negativo: módulos compuestos; verde: capas con pesos y atención; ámbar: funciones y normalización; arcilla: azar y entrenamiento; gris: aritmética); la baldosa entera es la ficha de la esquina de la caja, y en una activación el ícono es la curva de su función (ReLU, SiLU…).",
    glifo: glifoDuotono,
    // La ficha de la esquina es la baldosa misma, sin el cuadrado blanco de la base: borde firme para sostenerse sobre
    // el borde negro de la caja y glifo de 14.4 px (trazo de 1.5 px).
    ficha: function (g, tipo, cx, cy, t, variante) { baldosa(g, tipo, cx, cy, t || 20, variante, "firme", 0.72); },
    // Celda del alfabeto y de la tabla: la misma baldosa a 26 px, sin texto.
    muestra: function (g, t, cx, cy) { baldosa(g, t.id, cx, cy, 26, t.variante, "suave", 0.66); },
    // Montaje «propio» del contrato anterior (la baldosa dentro de la caja, a la izquierda). Con montaje «esquina»
    // la base no lo llama.
    caja: function (g, b) {
      if (!b.tipo) return B.cajaBase(g, b);
      var T = 20, m = Math.min(5, (b.h - T) / 2), ancho = 0, i;
      for (i = 0; i < (b.lineas || []).length; i += 1) ancho = Math.max(ancho, medirRotulo(g, b.lineas[i], b.negrita));
      // Si el rótulo cabe centrado en la caja sin acercarse a la baldosa, se queda donde está hoy (sobre el eje de la lámina).
      var cabe = ancho > 0 && ancho / 2 + 4.5 <= b.w / 2 - (m + T);
      var r = B.cajaBase(g, b, { padIzq: cabe ? 0 : m + T + 2 });
      glifoDuotono(g, b.tipo, b.x + m + T / 2, b.y + b.h / 2, T, r.tono, b.variante);
      return r;
    }
  });
})();
