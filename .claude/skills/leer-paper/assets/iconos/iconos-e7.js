/*
 * Íconos por tipo de componente, familias 33 y 34.
 *   33 «Puntos»      los tensores son arreglos de puntos y el ícono muestra qué les pasa
 *   34 «Isométrico»  placas y cubos isométricos, como en las figuras de arquitecturas CNN
 * Todo se dibuja en una cuadrícula de 15 unidades centrada en (0, 0) y se escala a s; los trazos no bajan de 1 px.
 */
(function () {
  "use strict";
  var B = window.BASE;
  var INK = "#111111", MID = "#6B6B6B", GR = "#9A9A9A", LT = "#CECECE", WH = "#FFFFFF";
  function r2(v) { return Math.round(v * 100) / 100; }

  /* Lápiz común: coordenadas en unidades de 15, trazos en px reales (algo más gruesos en el tamaño grande). */
  function lapiz(g, cx, cy, s) {
    var u = s / 15, k = s < 18 ? 1 : 1.2;
    function X(x) { return r2(cx + x * u); }
    function Y(y) { return r2(cy + y * u); }
    function pts(a) { var o = [], i; for (i = 0; i < a.length; i += 1) o.push(X(a[i][0]) + "," + Y(a[i][1])); return o.join(" "); }
    return {
      u: u, k: k, X: X, Y: Y,
      dot: function (x, y, r, fill) { return B.el(g, "circle", { cx: X(x), cy: Y(y), r: r2(r * u), fill: fill || INK }); },
      ring: function (x, y, r, w, col, dash) {
        return B.el(g, "circle", { cx: X(x), cy: Y(y), r: r2(r * u), fill: "none", stroke: col || INK, "stroke-width": r2((w || 1.1) * k), "stroke-dasharray": dash || null });
      },
      line: function (x1, y1, x2, y2, w, col, dash) {
        return B.el(g, "line", { x1: X(x1), y1: Y(y1), x2: X(x2), y2: Y(y2), stroke: col || INK, "stroke-width": r2((w || 1.1) * k), "stroke-linecap": "round", "stroke-dasharray": dash || null });
      },
      poly: function (a, fill, stroke, w, dash) {
        return B.el(g, "polygon", { points: pts(a), fill: fill || "none", stroke: stroke || "none", "stroke-width": stroke ? r2((w || 1) * k) : null, "stroke-linejoin": "round", "stroke-dasharray": dash || null });
      },
      pline: function (a, w, col, dash) {
        return B.el(g, "polyline", { points: pts(a), fill: "none", stroke: col || INK, "stroke-width": r2((w || 1.1) * k), "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": dash || null });
      },
      path: function (d, w, col, fill) {
        return B.el(g, "path", { d: d, fill: fill || "none", stroke: col === "none" ? "none" : (col || INK), "stroke-width": r2((w || 1.1) * k), "stroke-linecap": "round", "stroke-linejoin": "round" });
      }
    };
  }

  /* Funciones de activación, exactas: se muestrean, no se dibujan a mano. */
  function sig(x) { return 1 / (1 + Math.exp(-x)); }
  function erf(x) {
    var t = 1 / (1 + 0.3275911 * Math.abs(x));
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return x < 0 ? -y : y;
  }
  var ACT = {
    relu: { f: function (x) { return x > 0 ? x : 0; }, x0: -2.5, x1: 2.5, y0: 0, y1: 2.5 },
    silu: { f: function (x) { return x * sig(x); }, x0: -4.4, x1: 2, y0: -0.2785, y1: 1.7616 },
    gelu: { f: function (x) { return x * 0.5 * (1 + erf(x / Math.SQRT2)); }, x0: -3.4, x1: 2, y0: -0.17, y1: 1.9545 },
    sigmoid: { f: sig, x0: -5, x1: 5, y0: 0, y1: 1 },
    tanh: { f: function (x) { var a = Math.exp(x), b = Math.exp(-x); return (a - b) / (a + b); }, x0: -2.6, x1: 2.6, y0: -1, y1: 1 }
  };
  function act(variante) { return ACT[variante] || ACT.tanh; }

  /* ================================================================== 33. Puntos ================================================================== */
  function puntos(g, tipo, cx, cy, s, tono, variante) {
    var p = lapiz(g, cx, cy, s), i, j, a, q;
    switch (tipo) {
      case "encoder":   // muchos puntos se vuelven uno: embudo que se cierra y se oscurece
        p.dot(-5, -5, 1.5, GR); p.dot(-5, 0, 1.5, GR); p.dot(-5, 5, 1.5, GR);
        p.dot(0, -2.5, 1.6, MID); p.dot(0, 2.5, 1.6, MID); p.dot(5, 0, 2.2);
        break;
      case "decoder":   // de un punto salen muchos: embudo que se abre
        p.dot(-5, 0, 2.2, GR); p.dot(0, -2.5, 1.6, MID); p.dot(0, 2.5, 1.6, MID);
        p.dot(5, -5, 1.5); p.dot(5, 0, 1.5); p.dot(5, 5, 1.5);
        break;
      case "bloque":    // la corriente residual recta y dos subcapas en sendos desvíos
        p.line(4.2, -7, 4.2, 7, 1.3);
        p.path("M" + p.X(4.2) + "," + p.Y(-6.5) + " C" + p.X(-6.9) + "," + p.Y(-6.5) + " " + p.X(-6.9) + "," + p.Y(-0.6) + " " + p.X(4.2) + "," + p.Y(-0.6), 1.2);
        p.path("M" + p.X(4.2) + "," + p.Y(0.6) + " C" + p.X(-6.9) + "," + p.Y(0.6) + " " + p.X(-6.9) + "," + p.Y(6.5) + " " + p.X(4.2) + "," + p.Y(6.5), 1.2);
        p.dot(-4.2, -3.55, 2.1); p.dot(-4.2, 3.55, 2.1);
        break;
      case "predictor": // del contexto visible se predice el punto que falta
        p.path("M" + p.X(-5.2) + "," + p.Y(-1.2) + " Q" + p.X(0) + "," + p.Y(-8.2) + " " + p.X(4.6) + "," + p.Y(-2.6), 1.2);
        p.poly([[5.6, -1.1], [2.9, -2.5], [5.6, -4.3]], INK);
        p.dot(-5.2, 2.6, 1.9); p.dot(-0.4, 2.6, 1.9);
        p.ring(4.8, 2.6, 2.2, 1.2, INK, r2(1.7 * p.u) + " " + r2(1.25 * p.u));
        break;
      case "mlp":       // dos capas lineales con una capa oculta más ancha en medio
        a = [[-5.6, -3], [-5.6, 3]]; q = [[0, -5.7], [0, 0], [0, 5.7]];
        for (i = 0; i < 2; i += 1) for (j = 0; j < 3; j += 1) {
          p.line(a[i][0], a[i][1], q[j][0], q[j][1], 0.8, MID); p.line(-a[i][0], a[i][1], q[j][0], q[j][1], 0.8, MID);
        }
        for (i = 0; i < 2; i += 1) { p.dot(a[i][0], a[i][1], 1.6); p.dot(-a[i][0], a[i][1], 1.6); }
        for (j = 0; j < 3; j += 1) p.dot(q[j][0], q[j][1], 1.6);
        break;
      case "embedding": // una tabla y la fila que se elige
        for (i = -1; i <= 1; i += 1) for (j = -1; j <= 1; j += 1) p.dot(5 * j, 5 * i, i === 0 ? 2 : 1.25, i === 0 ? INK : GR);
        break;
      case "posicion":  // puntos iguales ensartados en orden
        p.line(-7, 0, 5, 0, 1.2);
        p.dot(-5.7, 0, 1.7); p.dot(-1.4, 0, 1.7); p.dot(2.9, 0, 1.7);
        p.poly([[7.5, 0], [5, -2.2], [5, 2.2]], INK);
        break;
      case "lineal":    // cada punto de salida es una mezcla con pesos de todos los de entrada
        a = [[-5.2, -3.4], [-5.2, 3.4]]; q = [[5.2, -5.6], [5.2, 0], [5.2, 5.6]];
        for (i = 0; i < 2; i += 1) for (j = 0; j < 3; j += 1) p.line(a[i][0], a[i][1], q[j][0], q[j][1], 0.9, MID);
        p.dot(a[0][0], a[0][1], 1.8); p.dot(a[1][0], a[1][1], 1.8);
        for (j = 0; j < 3; j += 1) p.dot(q[j][0], q[j][1], 1.7);
        break;
      case "conv":      // una ventana chica recorre la grilla
        for (i = -1; i <= 1; i += 1) for (j = -1; j <= 1; j += 1) p.dot(4.9 * j, 4.9 * i, 1.3, (i < 1 && j < 1) ? INK : GR);
        B.el(g, "rect", { x: p.X(-7.2), y: p.Y(-7.2), width: r2(9.5 * p.u), height: r2(9.5 * p.u), rx: r2(2.4 * p.u), fill: "none", stroke: INK, "stroke-width": r2(1.2 * p.k) });
        break;
      case "atencion":  // un punto mira a los demás con pesos distintos
        p.line(0, 4.8, -5.2, -4.4, 0.8); p.line(0, 4.8, 0, -4.4, 1.9); p.line(0, 4.8, 5.2, -4.4, 1.2);
        p.dot(0, 5, 2); p.dot(-5.2, -4.6, 1.2); p.dot(0, -4.4, 2.7); p.dot(5.2, -4.6, 1.8);
        break;
      case "activacion": // la función, punto por punto, sobre sus ejes
        (function () {
          var c = act(variante), n = 6, sx = 13 / (c.x1 - c.x0), sy, yb, xs = [], k2;
          if (variante === "relu") { sy = sx; } else { sy = 9.6 / (c.y1 - c.y0); }
          yb = (c.y1 + c.y0) / 2;                       // el dibujo se centra en altura
          function px(x) { return -6.5 + (x - c.x0) * sx; }
          function py(y) { return (yb - y) * sy; }
          p.line(-7.2, py(0), 7.2, py(0), 0.9, LT);
          p.line(px(0), -6.6, px(0), 6.6, 0.9, LT);
          if (variante === "relu") xs = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
          else if (variante === "silu") xs = [-4.4, -2.9, -1.28, 0, 1, 2];
          else if (variante === "gelu") xs = [-3.4, -2.1, -0.75, 0.2, 1.1, 2];
          else for (k2 = 0; k2 < n; k2 += 1) xs.push(c.x0 + (c.x1 - c.x0) * k2 / (n - 1));
          for (k2 = 0; k2 < xs.length; k2 += 1) p.dot(px(xs[k2]), py(c.f(xs[k2])), 1.3);
        })();
        break;
      case "softmax":   // partes positivas de un todo: puntos que crecen
        p.dot(-6.2, 2, 1.1); p.dot(-2, 1.1, 2); p.dot(4.2, 0, 3.1);
        break;
      case "norma":     // escalas dispares a la izquierda, la misma escala a la derecha
        p.dot(-4.3, -5, 0.9, GR); p.dot(-4.3, -0.4, 2.5, GR); p.dot(-4.3, 5, 1.4, GR);
        p.dot(4.3, -5, 1.7); p.dot(4.3, 0, 1.7); p.dot(4.3, 5, 1.7);
        break;
      case "suma":      // el atajo (gris) y la rama se juntan en un punto que vale la suma
        p.line(-4.6, -4, 4, 0, 1.2); p.line(-4.6, 4, 4, 0, 1.2, GR);
        p.dot(-4.6, -4, 1.8); p.dot(-4.6, 4, 1.8, GR); p.dot(4.1, 0, 2.6);
        break;
      case "producto":  // solo queda lo que está en los dos
        p.dot(-2.6, 0, 4.5, LT); p.dot(2.6, 0, 4.5, LT);
        a = Math.sqrt(4.5 * 4.5 - 2.6 * 2.6);
        p.path("M" + p.X(0) + "," + p.Y(-a) + " A" + r2(4.5 * p.u) + "," + r2(4.5 * p.u) + " 0 0 1 " + p.X(0) + "," + p.Y(a) +
          " A" + r2(4.5 * p.u) + "," + r2(4.5 * p.u) + " 0 0 1 " + p.X(0) + "," + p.Y(-a) + " Z", 0, "none", INK);
        break;
      case "concat":    // dos tensores pegados lado a lado
        for (j = 0; j < 4; j += 1) { p.dot(-5.55 + 3.7 * j, -1.95, 1.5, j < 2 ? INK : GR); p.dot(-5.55 + 3.7 * j, 1.95, 1.5, j < 2 ? INK : GR); }
        break;
      case "pooling":   // cuatro puntos se resumen en uno
        p.dot(-5.6, -2, 1.45, GR); p.dot(-1.7, -2, 1.45, GR); p.dot(-5.6, 2, 1.45, GR); p.dot(-1.7, 2, 1.45, GR);
        p.dot(4.6, 0, 2.3);
        break;
      case "mascara":   // máscara causal: cada fila solo ve hasta su propia posición
        for (i = 0; i < 3; i += 1) for (j = 0; j < 3; j += 1) {
          if (j <= i) p.dot(5 * (j - 1), 5 * (i - 1), 1.7); else p.ring(5 * (j - 1), 5 * (i - 1), 1.25, 1.1);
        }
        break;
      case "muestreo":  // puntos caídos al azar, fuera de toda grilla
        a = [[-4.7, -4.3, 1.7], [1.5, -5.5, 1], [5.4, -1.5, 1.5], [-0.8, -0.4, 1.2], [-5.6, 2.9, 1], [2.2, 4.5, 1.9], [-2.4, 5.7, 0.9]];
        for (i = 0; i < a.length; i += 1) p.dot(a[i][0], a[i][1], a[i][2]);
        break;
      case "cuantizacion": // el vector (anillo) salta a la entrada más cercana del diccionario
        p.dot(-4.9, -4.9, 1.5, GR); p.dot(4.9, -4.9, 1.5, GR); p.dot(-4.9, 4.9, 1.5, GR);
        p.line(0.4, 0.4, 4.9, 4.9, 1.2);
        p.dot(4.9, 4.9, 2.3);
        p.dot(0.2, 0.2, 1.5, WH); p.ring(0.2, 0.2, 1.5, 1.1);
        break;
      case "perdida":   // la distancia entre cada predicción (punto) y su objetivo (anillo)
        a = [4.6, -0.3, 2.6];
        for (j = 0; j < 3; j += 1) {
          p.line(5 * (j - 1), -4.8, 5 * (j - 1), a[j], 1.1);
          p.dot(5 * (j - 1), -4.8, 1.5, WH); p.ring(5 * (j - 1), -4.8, 1.5, 1.1);
          p.dot(5 * (j - 1), a[j], 1.7);
        }
        break;
      case "stopgrad":  // arriba, los valores siguen hacia adelante; abajo, el gradiente que vuelve choca con la barrera
        p.dot(-5.6, -3.7, 1.7); p.dot(-0.9, -3.7, 1.7); p.poly([[7.3, -3.7], [3.2, -6.1], [3.2, -1.3]], INK);
        p.line(-2.6, 0.8, -2.6, 6.6, 1.7);
        p.poly([[-1, 3.7], [2.9, 1.4], [2.9, 6]], GR); p.dot(5.7, 3.7, 1.6, GR);
        break;
      case "ema":       // la copia va detrás y se desvanece: promedio de las versiones pasadas
        p.dot(-3.5, 2.7, 3.5, LT);
        p.dot(0, 0, 3.5, GR).setAttribute("stroke", WH);
        p.dot(3.5, -2.7, 3.5, INK).setAttribute("stroke", WH);
        break;
      default:
        p.dot(0, 0, 2.2);
    }
  }

  window.ICONOS.push({
    n: 33, modulos: true, id: "puntos", nombre: "Matriz de puntos",
    idea: "Cada tensor es un arreglo de puntos y el ícono muestra qué les hace el componente: gris lo que entra, negro lo que sale o se elige, anillo lo que falta.",
    glifo: puntos
  });

  /* ================================================================ 34. Isométrico ================================================================ */
  var TOP = "#FFFFFF", IZQ = "#D8D8D8", DER = "#9C9C9C", IZQ2 = "#BDBDBD", DER2 = "#7C7C7C";
  function isometrico(g, tipo, cx, cy, s, tono, variante) {
    var p = lapiz(g, cx, cy, s), i, j, a, q, dash = r2(1.5 * p.u) + " " + r2(1.2 * p.u);
    /* Cuerpo isométrico 2:1 dado por el centro (x, y) de su cara de arriba, sus lados a y b y su alto h. */
    function box(x, y, a2, b2, h, o) {
      o = o || {};
      var N = [x + (b2 - a2) / 2, y - (a2 + b2) / 4], E = [x + (a2 + b2) / 2, y + (a2 - b2) / 4];
      var S = [x + (a2 - b2) / 2, y + (a2 + b2) / 4], O = [x - (a2 + b2) / 2, y + (b2 - a2) / 4];
      var st = o.stroke || INK, w = o.w || 1.05, fina = h <= 2, ci, cd, ct = o.top || TOP;
      var Sh = [S[0], S[1] + h], Eh = [E[0], E[1] + h], Oh = [O[0], O[1] + h];
      ci = o.izq || (fina ? IZQ2 : IZQ); cd = o.der || (fina ? DER2 : DER);
      if (h > 0) { p.poly([O, S, Sh, Oh], ci, ci, 0.3); p.poly([S, E, Eh, Sh], cd, cd, 0.3); }
      p.poly([N, E, S, O], ct, ct, 0.3);
      if (h > 0 && (o.dash || (!fina && (a2 + b2) * p.u >= 7))) {
        p.pline([O, S, E], o.dash ? 0.8 : 0.6, st, o.dash);
        if (!fina) p.line(S[0], S[1], Sh[0], Sh[1], 0.6, st);
      }
      p.poly(h > 0 ? [N, E, Eh, Sh, Oh, O] : [N, E, S, O], "none", st, w, o.dash);
      return { N: N, E: E, S: S, O: O };
    }
    /* Punto del suelo (x, y, z) llevado a la pantalla, relativo a un origen (ox, oy). */
    function m(x, y, ox, oy, z) { return [ox + x - y, oy + (x + y) / 2 - (z || 0)]; }
    var OSC = { izq: "#8A8A8A", der: "#4C4C4C" };
    switch (tipo) {
      case "encoder":   // placas que se achican hacia arriba: la entrada se condensa
        box(0, 1.65, 6.5, 6.5, 1.4); box(0, -1.75, 4.4, 4.4, 1.4); box(0, -5.15, 2.3, 2.3, 1.4);
        break;
      case "decoder":   // placas que crecen hacia arriba: de la representación sale la salida
        box(0, 3.85, 2.3, 2.3, 1.4); box(0, 0.55, 4.4, 4.4, 1.4); box(0, -3.15, 6.5, 6.5, 1.4);
        break;
      case "bloque":    // un bloque de dos mitades: atención (oscura) abajo, feed forward (clara) arriba
        box(0, 0, 5.6, 5.6, 3.2, OSC);
        box(0, -3.2, 5.6, 5.6, 3.2, { izq: "#E6E6E6", der: "#BABABA" });
        break;
      case "predictor": // dos placas visibles y la que falta, punteada, predicha encima
        box(0, 2.55, 5, 5, 1.4); box(0, -0.45, 5, 5, 1.4);
        box(0, -4.05, 5, 5, 1.4, { dash: dash, izq: TOP, der: TOP });
        break;
      case "mlp":       // tres placas finas: angosta, ancha, angosta
        box(0, 3.6, 3.6, 3.6, 1.3); box(0, -0.8, 6.5, 6.5, 1.3); box(0, -5, 3.6, 3.6, 1.3);
        break;
      case "embedding": // una tabla en filas y la fila que se levanta de ella
        box(0, 1.15, 6.5, 6.5, 1.5);
        a = 6.5 / 6;
        p.poly([m(-3.25, -a, 0, 1.15), m(3.25, -a, 0, 1.15), m(3.25, a, 0, 1.15), m(-3.25, a, 0, 1.15)], "#BDBDBD", INK, 0.7);
        box(0, -3.75, 6.5, 6.5 / 3, 1.3, { top: INK, izq: "#5A5A5A", der: "#2E2E2E" });
        break;
      case "posicion":  // una regla: marca dónde cae cada posición
        box(0, -0.8, 2.6, 11, 1.6);
        for (i = 0; i < 4; i += 1) {
          a = -3.3 + 2.2 * i;
          p.line(m(1.3, a, 0, -0.8)[0], m(1.3, a, 0, -0.8)[1], m(-0.5, a, 0, -0.8)[0], m(-0.5, a, 0, -0.8)[1], 0.9);
        }
        break;
      case "lineal":    // la matriz de pesos: una placa cuadriculada
        box(0, -0.8, 6.5, 6.5, 1.6);
        for (i = -1; i <= 1; i += 2) {
          a = i * 6.5 / 6;
          p.line(m(a, -3.25, 0, -0.8)[0], m(a, -3.25, 0, -0.8)[1], m(a, 3.25, 0, -0.8)[0], m(a, 3.25, 0, -0.8)[1], 0.8);
          p.line(m(-3.25, a, 0, -0.8)[0], m(-3.25, a, 0, -0.8)[1], m(3.25, a, 0, -0.8)[0], m(3.25, a, 0, -0.8)[1], 0.8);
        }
        break;
      case "conv":      // un cubo chico (el kernel) se desliza sobre la placa
        box(0, 0.6, 6.5, 6.5, 1.3);
        box(-1.8, -3.7, 3.6, 3.6, 3.7, OSC);
        break;
      case "atencion":  // un cubo recoge de los demás con pesos distintos
        p.line(0, -2.2, -5, 2.6, 2); p.line(0, -2.2, 0, 2.6, 1); p.line(0, -2.2, 5, 2.6, 0.8);
        box(-5, 3.3, 2.2, 2.2, 2.2, OSC); box(0, 3.3, 2.2, 2.2, 2.2); box(5, 3.3, 2.2, 2.2, 2.2);
        box(0, -5.2, 2.2, 2.2, 2.2);
        break;
      case "activacion": // la función extruida como una cinta
        (function () {
          var c = act(variante), dx = 2.8, dy = -1.4, t = 1.2, sx = (14 - dx) / (c.x1 - c.x0), sy, xs = [], F = [], Bk = [], k2, n = 22, oy, v, sl, cara;
          sy = variante === "relu" ? sx : 8.4 / (c.y1 - c.y0);
          oy = (c.y1 * sy + c.y0 * sy - dy - t) / 2;      // centra el dibujo en altura
          if (variante === "relu") xs = [c.x0, 0, c.x1]; else for (k2 = 0; k2 <= n; k2 += 1) xs.push(c.x0 + (c.x1 - c.x0) * k2 / n);
          for (k2 = 0; k2 < xs.length; k2 += 1) { F.push([-7 + (xs[k2] - c.x0) * sx, oy - c.f(xs[k2]) * sy]); Bk.push([F[k2][0] + dx, F[k2][1] + dy]); }
          p.line(-7.3, oy, 7.3 - dx, oy, 0.9, "#B8B8B8");                 // el nivel cero
          for (k2 = 0; k2 < F.length - 1; k2 += 1) {
            sl = Math.min(1, Math.abs((F[k2 + 1][1] - F[k2][1]) / (F[k2 + 1][0] - F[k2][0])) / 1.1);
            v = Math.round(255 - 70 * sl); cara = "rgb(" + v + "," + v + "," + v + ")";
            p.poly([F[k2], F[k2 + 1], Bk[k2 + 1], Bk[k2]], cara, cara, 0.4);
          }
          p.pline(Bk, 1); p.line(F[0][0], F[0][1], Bk[0][0], Bk[0][1], 1);
          p.line(F[F.length - 1][0], F[F.length - 1][1], Bk[F.length - 1][0], Bk[F.length - 1][1], 1);
          q = F.slice(); for (k2 = F.length - 1; k2 >= 0; k2 -= 1) q.push([F[k2][0], F[k2][1] + t]);
          p.poly(q, "#8A8A8A", INK, 1);
        })();
        break;
      case "softmax":   // barras positivas que se reparten el total
        a = [3, 10, 5.6];
        for (j = 0; j < 3; j += 1) box(-4.6 + 4.6 * j, 5 - a[j], 2.2, 2.2, a[j]);
        break;
      case "norma":     // el mismo cubo llevado a la escala estándar, sin moverlo de su esquina
        p.poly([[0, -6], [5.8, -3.1], [5.8, 3.1], [0, 6], [-5.8, 3.1], [-5.8, -3.1]], "none", INK, 1, dash);
        box(0, 0.6, 3.6, 3.6, 3.6);
        break;
      case "suma":      // el atajo rodea la capa y vuelve a entrar arriba
        box(-2, 2.5, 4.4, 4.4, 1.4); box(-2, -3.9, 4.4, 4.4, 1.4);
        p.path("M" + p.X(2.7) + "," + p.Y(3.2) + " H" + p.X(5) + " Q" + p.X(6.8) + "," + p.Y(3.2) + " " + p.X(6.8) + "," + p.Y(1.4) +
          " V" + p.Y(-1.4) + " Q" + p.X(6.8) + "," + p.Y(-3.2) + " " + p.X(5) + "," + p.Y(-3.2) + " H" + p.X(4.6), 1.2);
        p.poly([[2.7, -3.2], [5, -5], [5, -1.4]], INK);
        break;
      case "producto":  // dos placas superpuestas: queda lo que está en las dos
        box(-1.9, -0.7, 5.2, 5.2, 1.4); box(1.9, -0.7, 5.2, 5.2, 1.4);
        p.poly([[0, -2.35], [3.3, -0.7], [0, 0.95], [-3.3, -0.7]], INK, INK, 0.6);
        break;
      case "concat":    // dos placas pegadas lado a lado
        box(-2.2, -1.9, 4.4, 4.6, 1.6);
        box(2.2, 0.3, 4.4, 4.6, 1.6, { top: "#B4B4B4", izq: "#8A8A8A", der: "#5E5E5E" });
        break;
      case "pooling":   // cuatro celdas de la placa se resumen en una
        box(0, 1.85, 6.5, 6.5, 1.3);
        p.line(3.25, 0.225, -3.25, 3.475, 0.8); p.line(-3.25, 0.225, 3.25, 3.475, 0.8);
        p.line(-6.5, 1.85, -3.25, -3.45, 0.8, MID); p.line(6.5, 1.85, 3.25, -3.45, 0.8, MID);
        box(0, -4.75, 3.25, 3.25, 1.3, { top: "#4A4A4A" });
        break;
      case "mascara":   // la placa con el triángulo de posiciones futuras tapado
        box(0, -0.75, 6.5, 6.5, 1.5);
        a = 6.5 / 3;
        for (i = 0; i < 3; i += 1) for (j = i + 1; j < 3; j += 1) {
          p.poly([m(-3.25 + j * a, -3.25 + i * a, 0, -0.75), m(-3.25 + (j + 1) * a, -3.25 + i * a, 0, -0.75),
            m(-3.25 + (j + 1) * a, -3.25 + (i + 1) * a, 0, -0.75), m(-3.25 + j * a, -3.25 + (i + 1) * a, 0, -0.75)], INK, INK, 0.5);
        }
        break;
      case "muestreo":  // un dado
        q = box(0, -2.9, 5.4, 5.4, 5.8, { izq: "#ECECEC", der: "#C6C6C6" });
        p.dot(0, -2.9, 0.95);
        p.dot(q.O[0] + 0.28 * 5.4, q.O[1] + 0.28 * 2.7 + 0.3 * 5.8, 0.85); p.dot(q.O[0] + 0.72 * 5.4, q.O[1] + 0.72 * 2.7 + 0.7 * 5.8, 0.85);
        for (i = 0; i < 3; i += 1) { a = 0.22 + 0.28 * i; p.dot(q.S[0] + a * 5.4, q.S[1] - a * 2.7 + (1 - a) * 5.8, 0.8); }
        break;
      case "cuantizacion": // escalones: los valores caen en niveles discretos
        a = [6, 4, 2];
        for (i = 0; i < 3; i += 1) box((i - 1) * 2.8, (i - 1) * 1.4 + 3 - a[i], 2.8, 5.2, a[i]);
        break;
      case "perdida":   // la diferencia de altura entre la predicción y el objetivo
        box(3.4, -4.8, 2.6, 2.6, 9.6, { top: "#B4B4B4", izq: "#8A8A8A", der: "#4C4C4C" });
        box(-3.4, 2.2, 2.6, 2.6, 2.6);
        p.poly([[-3.4, -6.1], [-0.8, -4.8], [-0.8, 2.2], [-3.4, 0.9], [-6, 2.2], [-6, -4.8]], "none", INK, 1, dash);
        p.pline([[-6, -4.8], [-3.4, -3.5], [-0.8, -4.8]], 0.8, INK, dash);
        break;
      case "stopgrad":  // hacia arriba el valor atraviesa la placa; el gradiente que baja se frena en ella
        p.line(-2.7, 7.2, -2.7, 4.2, 1.3);
        box(0, 0.6, 6.5, 6.5, 1.5);
        p.line(-2.7, 0.5, -2.7, -4.6, 1.3); p.poly([[-2.7, -7.3], [-4.6, -4.2], [-0.8, -4.2]], INK);
        p.line(2.7, -7.2, 2.7, -3.8, 1.3, MID); p.poly([[2.7, -0.9], [0.8, -4], [4.6, -4]], MID);
        p.line(0.9, 0.3, 4.5, 0.3, 1.5);
        break;
      case "ema":       // la placa y la estela de sus versiones anteriores, cada vez más tenue
        box(-2.4, 0.5, 4.6, 4.6, 1.5, { stroke: "#B4B4B4", izq: "#EFEFEF", der: "#E2E2E2" });
        box(0, -0.7, 4.6, 4.6, 1.5, { stroke: "#767676", izq: "#DADADA", der: "#BDBDBD" });
        box(2.4, -1.9, 4.6, 4.6, 1.5);
        break;
      default:
        box(0, -1.5, 5, 5, 3);
    }
  }

  window.ICONOS.push({
    n: 34, modulos: true, id: "isometrico", nombre: "Placas isométricas",
    idea: "Tensores como placas y cubos isométricos de caras grises y aristas negras, apilados en el sentido en que sube el dato, como en las figuras de arquitecturas CNN.",
    glifo: isometrico
  });
})();
