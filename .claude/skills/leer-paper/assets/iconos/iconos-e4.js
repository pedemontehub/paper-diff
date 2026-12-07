/*
 * Opciones 27 y 28 de íconos por tipo de componente (contrato en base.js).
 *
 *   27 «Red de neuronas»  cada tipo es una red mínima de nodos y aristas, leída de izquierda a derecha
 *   28 «Circuito»         cada tipo es un símbolo de esquema electrónico con sus cables
 *
 * Las dos comparten el mismo lienzo: unidades de diseño en un cuadrado de 15 (de -7.5 a 7.5) centrado en el glifo.
 * El origen se apoya en el centro de un píxel y las coordenadas de rectas se redondean a píxeles enteros, para que
 * a 15 px (1x) los trazos horizontales y verticales y los nodos de 3 px salgan nítidos. Los grosores van en píxeles
 * y no bajan con s: a 15 px el trazo sigue siendo de 1 a 1.3 px.
 */
(function () {
  "use strict";

  var B = window.BASE, el = B.el;
  var TINTA = B.C.ink, BLANCO = "#FFFFFF", GRIS = "#878787", GRIS_CLARO = "#B5B5B5";

  function r2(v) { return Math.round(v * 100) / 100; }

  function lienzo(cx, cy, s) {
    var k = s / 15, ox = Math.floor(cx) + 0.5, oy = Math.floor(cy) + 0.5;
    var L = { k: k, ch: s < 18 };
    L.x = function (u) { return ox + Math.round(u * k); };
    L.y = function (v) { return oy + Math.round(v * k); };
    L.fx = function (u) { return r2(ox + u * k); };
    L.fy = function (v) { return r2(oy + v * k); };
    /* Camino SVG escrito en unidades de diseño, solo con comandos absolutos M L H V C Q A Z. */
    L.d = function (str, libre) {
      var X = libre ? L.fx : L.x, Y = libre ? L.fy : L.y;
      var tk = str.match(/[MLHVCQAZ]|-?\d*\.?\d+/g), out = [], i = 0, c = "", n, j, par;
      function num() { var v = parseFloat(tk[i]); i += 1; return v; }
      while (i < tk.length) {
        if (/[MLHVCQAZ]/.test(tk[i])) { c = tk[i]; i += 1; }
        if (c === "Z") { out.push("Z"); continue; }
        if (c === "H") { out.push("H" + X(num())); continue; }
        if (c === "V") { out.push("V" + Y(num())); continue; }
        if (c === "A") {
          par = [r2(num() * k), r2(num() * k), num(), num(), num()];
          out.push("A" + par[0] + "," + par[1] + " " + par[2] + " " + par[3] + " " + par[4] + " " + X(num()) + "," + Y(num()));
          continue;
        }
        n = c === "C" ? 3 : c === "Q" ? 2 : 1;
        par = [];
        for (j = 0; j < n; j += 1) par.push(X(num()) + "," + Y(num()));
        out.push(c + par.join(" "));
      }
      return out.join(" ");
    };
    /* Polilínea por puntos [u, v], sin redondear: para curvas muestreadas. */
    L.poli = function (pts) {
      return pts.map(function (p, i) { return (i ? "L" : "M") + L.fx(p[0]) + "," + L.fy(p[1]); }).join(" ");
    };
    return L;
  }

  /* Funciones de activación reales, para dibujar su curva. */
  function sigmoide(x) { return 1 / (1 + Math.exp(-x)); }
  function erf(x) {
    var sg = x < 0 ? -1 : 1, a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return sg * y;
  }
  function tanh(x) { var e = Math.exp(2 * x); return (e - 1) / (e + 1); }
  var ACTIVACION = {
    relu: function (x) { return x > 0 ? x : 0; },
    silu: function (x) { return x * sigmoide(x); },
    gelu: function (x) { return x * 0.5 * (1 + erf(x / Math.SQRT2)); },
    sigmoid: sigmoide,
    tanh: tanh
  };

  /* ====================================================================================================
   * 27. Red de neuronas
   * Nodo lleno: una unidad activa. Nodo hueco: una posición tapada. Aro punteado: lo que falta y se predice.
   * Tamaño del nodo: magnitud del valor. Grosor de la arista: peso. Arista punteada: lo que no es paso hacia adelante.
   * ==================================================================================================== */
  function red(g, tipo, cx, cy, s, tono, variante) {
    var L = lienzo(cx, cy, s), ch = L.ch, k = L.k;
    var rn = ch ? 1.5 : 2.0;        // radio de un nodo, px
    var we = ch ? 1.1 : 1.3;        // arista, px
    var wg = ch ? 1.9 : 2.5;        // arista de mucho peso
    var wf = ch ? 0.8 : 0.95;       // arista de poco peso

    function E(a, b, c, d, w, col, dash) {
      el(g, "line", { x1: L.x(a), y1: L.y(b), x2: L.x(c), y2: L.y(d), stroke: col || TINTA, "stroke-width": w || we,
        "stroke-linecap": dash ? "butt" : "round", "stroke-dasharray": dash || null });
    }
    function T(d, w, o) {
      o = o || {};
      el(g, "path", { d: d, fill: "none", stroke: o.col || TINTA, "stroke-width": w || we, "stroke-linecap": o.cap || "round",
        "stroke-linejoin": "round", "stroke-dasharray": o.dash || null });
    }
    function N(u, v, r, col) { el(g, "circle", { cx: L.x(u), cy: L.y(v), r: r || rn, fill: col || TINTA }); }
    function NF(u, v, r) { el(g, "circle", { cx: L.fx(u), cy: L.fy(v), r: r || rn, fill: TINTA }); }
    function A(u, v, r, w, dash) {
      el(g, "circle", { cx: L.x(u), cy: L.y(v), r: r, fill: BLANCO, stroke: TINTA, "stroke-width": w || we, "stroke-dasharray": dash || null });
    }
    function punta(px, py, ang, largo, medio) {     // punta de flecha con el vértice en (px, py); todo en píxeles
      var c = Math.cos(ang), sn = Math.sin(ang), bx = px - largo * c, by = py - largo * sn;
      el(g, "path", { d: "M" + r2(px) + "," + r2(py) + " L" + r2(bx - medio * sn) + "," + r2(by + medio * c) +
        " L" + r2(bx + medio * sn) + "," + r2(by - medio * c) + " Z", fill: TINTA });
    }
    function capa(x, ys) { return ys.map(function (y) { return [x, y]; }); }
    function densa(a, b, w, col) { a.forEach(function (p) { b.forEach(function (q) { E(p[0], p[1], q[0], q[1], w, col); }); }); }
    function nodos(a, r) { a.forEach(function (p) { N(p[0], p[1], r); }); }
    /* Dos capas vecinas, todos con todos: las aristas entre nodos cercanos van en tinta y las que cruzan, finas y en gris,
       para que a 15 px quede un esqueleto limpio y no una mancha. */
    function tejido(p, q) {
      var cerca = [], lejos = [];
      function dmin(a, lista) { return Math.min.apply(null, lista.map(function (b) { return Math.abs(a[1] - b[1]); })); }
      p.forEach(function (a) {
        q.forEach(function (b) {
          var d = Math.abs(a[1] - b[1]);
          (d <= dmin(a, q) + 0.01 || d <= dmin(b, p) + 0.01 ? cerca : lejos).push([a, b]);
        });
      });
      lejos.forEach(function (e) { E(e[0][0], e[0][1], e[1][0], e[1][1], wf, GRIS_CLARO); });
      cerca.forEach(function (e) { E(e[0][0], e[0][1], e[1][0], e[1][1]); });
    }
    function red3(c1, c2, c3) {
      var a = capa(-5, c1), b = capa(0, c2), c = capa(5, c3);
      tejido(a, b); tejido(b, c); nodos(a); nodos(b); nodos(c);
    }
    var a, b, i, pts, f, x, r;

    switch (tipo) {
      case "encoder":       // capas que se angostan: 3, 2, 1
        red3([-5, 0, 5], [-3, 3], [0]);
        break;
      case "decoder":       // capas que se ensanchan: 1, 2, 3
        red3([0], [-3, 3], [-5, 0, 5]);
        break;
      case "mlp":           // tres capas: lineal, activación en la capa del medio, lineal
        red3([-3, 3], [-5, 0, 5], [-3, 3]);
        break;
      case "bloque":        // una cadena con una arista que la saltea: el camino residual
        E(-5, 3, 5, 3);
        T(L.d("M-5,3 C-5,-8 5,-8 5,3", true));
        nodos([[-5, 3], [0, 3], [5, 3]]);
        break;
      case "predictor":     // tres nodos visibles y el cuarto, que falta, predicho desde ellos
        E(-5, -5, 3, 3); E(3, -5, 3, 3); E(-5, 3, 3, 3);
        nodos([[-5, -5], [3, -5], [-5, 3]]);
        r = ch ? 2.8 : 3.8;
        x = ch ? 4 : 5;                                   // cantidad de rayas del aro
        A(3, 3, r, ch ? 1.3 : 1.6, r2(2 * Math.PI * r / x * 0.62) + " " + r2(2 * Math.PI * r / x * 0.38));
        break;
      case "embedding":     // tabla de puntos: una fila queda elegida y sale
        capa(-6, [-5, 5]).concat(capa(-2, [-5, 5]), capa(2, [-5, 5])).forEach(function (p) { N(p[0], p[1], ch ? 1.3 : 1.7, GRIS_CLARO); });
        E(-6, 0, 6, 0);
        nodos([[-6, 0], [-2, 0], [2, 0], [6, 0]]);
        break;
      case "posicion":      // nodos sobre una onda: cada posición cae en una fase distinta
        pts = [];
        for (i = 0; i <= 28; i += 1) { x = -6 + 12 * i / 28; pts.push([x, -4.4 * Math.sin(Math.PI * (x + 6) / 6)]); }
        T(L.poli(pts));
        [-6, -2, 2, 6].forEach(function (u) { NF(u, -4.4 * Math.sin(Math.PI * (u + 6) / 6)); });
        break;
      case "lineal":        // dos capas, todos con todos
        a = capa(-5, [-4, 4]); b = capa(5, [-4, 4]);
        densa(a, b); nodos(a); nodos(b);
        break;
      case "conv":          // conexiones locales: cada salida mira solo a sus vecinas
        E(-5, -5, 5, -3); E(-5, 0, 5, -3); E(-5, 0, 5, 3); E(-5, 5, 5, 3);
        nodos(capa(-5, [-5, 0, 5])); nodos(capa(5, [-3, 3]));
        break;
      case "atencion":      // todas las posiciones entre sí, cada par con su propio peso
        E(0, -6, 0, 6, wf, GRIS); E(6, 0, 0, 6, wf, GRIS);
        E(-6, 0, 6, 0, we); E(-6, 0, 0, -6, we);
        E(0, -6, 6, 0, wg); E(-6, 0, 0, 6, wg);
        nodos([[0, -6], [6, 0], [0, 6], [-6, 0]]);
        break;
      case "activacion":    // la arista entre dos nodos es la curva de la función
        f = ACTIVACION[variante];
        pts = [];
        if (variante === "relu") {
          pts = [[-6, 3], [0, 3], [6, -3]];                       // 0 hasta el origen, identidad (45 grados) después
        } else if (variante === "silu" || variante === "gelu") {  // eje y estirado para que se vea el valle bajo cero
          a = variante === "silu" ? -5.5 : -3.6; b = 1.9;
          for (i = 0; i <= 40; i += 1) { x = a + (b - a) * i / 40; pts.push([-6 + 12 * i / 40, 3.6 - f(x) * 8.6 / f(b)]); }
        } else if (variante === "sigmoid") {
          for (i = 0; i <= 32; i += 1) { x = -6 + 12 * i / 32; pts.push([x, 4 - 8 * f(x)]); }
        } else {                                                    // genérica (y tanh): una S que satura
          for (i = 0; i <= 32; i += 1) { x = -6 + 12 * i / 32; pts.push([x, -4 * tanh(x / 2)]); }
        }
        T(L.poli(pts), ch ? 1.3 : 1.6);
        NF(pts[0][0], pts[0][1]); NF(pts[pts.length - 1][0], pts[pts.length - 1][1]);
        break;
      case "softmax":       // las entradas se vuelven partes de un todo: positivas y suman 1
        a = capa(-6, [-5, 0, 5]);
        a.forEach(function (p) { E(p[0], p[1], 2, 0); });
        nodos(a, ch ? 1.3 : 1.8);
        r = 4.4 * k;
        A(2, 0, r, we);
        x = [-0.5, 0.5, 1.1].map(function (t) { return Math.PI * t; });      // sectores de 50, 30 y 20 por ciento (el último queda en blanco)
        [[x[0], x[1], TINTA], [x[1], x[2], GRIS]].forEach(function (t) {
          el(g, "path", { d: "M" + L.x(2) + "," + L.y(0) + " L" + r2(L.x(2) + r * Math.cos(t[0])) + "," + r2(L.y(0) + r * Math.sin(t[0])) +
            " A" + r2(r) + "," + r2(r) + " 0 0 1 " + r2(L.x(2) + r * Math.cos(t[1])) + "," + r2(L.y(0) + r * Math.sin(t[1])) + " Z", fill: t[2] });
        });
        el(g, "circle", { cx: L.x(2), cy: L.y(0), r: r, fill: "none", stroke: TINTA, "stroke-width": we });
        break;
      case "norma":         // valores de tamaños dispares salen todos del mismo tamaño, uno a uno
        [-5, 0, 5].forEach(function (y) { E(-4, y, 5, y); });
        N(-4, -5, ch ? 2.5 : 3.4); N(-4, 0, ch ? 1.0 : 1.3); N(-4, 5, ch ? 1.7 : 2.3);
        nodos(capa(5, [-5, 0, 5]));
        break;
      case "suma":
      case "producto":      // dos entradas llegan a un nodo que las combina
        E(-6, -4, 2, 0); E(-6, 4, 2, 0);
        nodos([[-6, -4], [-6, 4]]);
        A(2, 0, 4.4 * k, ch ? 1.1 : 1.3);
        T(tipo === "suma" ? L.d("M-0.5,0 H4.5 M2,-2.5 V2.5", true) : L.d("M0.2,-1.8 L3.8,1.8 M0.2,1.8 L3.8,-1.8", true), ch ? 1.2 : 1.5, { cap: "butt" });
        break;
      case "concat":        // dos entradas llegan y quedan pegadas una al lado de la otra, las dos enteras
        E(-5, 4, 5, 1, we, GRIS); E(-5, -5, 5, -2);
        N(-5, 4, rn, GRIS); N(5, 1, rn, GRIS);
        N(-5, -5); N(5, -2);
        break;
      case "pooling":       // muchos a uno
        a = capa(-5, [-5, 0, 5]);
        densa(a, [[5, 0]]); nodos(a); N(5, 0);
        break;
      case "mascara":       // la posición del medio no pasa: arista cortada y nodo hueco
        E(-5, -5, 5, -5); E(-5, 5, 5, 5); E(-5, 0, -1, 0);
        T(L.d("M0,-2 V2"), ch ? 1.2 : 1.5, { cap: "butt" });
        nodos(capa(-5, [-5, 0, 5])); nodos([[5, -5], [5, 5]]);
        A(5, 0, ch ? 1.8 : 2.4, ch ? 1.1 : 1.3);
        break;
      case "muestreo":      // una nube irregular de candidatos y uno solo que sale
        E(-2, -1, 6, -1);
        [[-6, -4], [-3, -6], [1, -5], [-6, 2], [-3, 5], [1, 3]].forEach(function (p) { N(p[0], p[1], ch ? 1.0 : 1.3); });
        N(-2, -1); N(6, -1);
        break;
      case "cuantizacion":  // un punto suelto se engancha al nodo más cercano de una grilla fija
        T(L.d("M-5,-5 H5 V5 H-5 Z"), wf, { col: GRIS_CLARO });
        E(1, -1, 5, -5, ch ? 1.3 : 1.6);
        nodos([[-5, -5], [5, -5], [-5, 5], [5, 5]]);
        N(1, -1, ch ? 1.1 : 1.5);
        break;
      case "perdida":       // la predicción y el objetivo, y la distancia entre los dos
        E(-4, 4, 3, -3, ch ? 1.1 : 1.3, TINTA, ch ? "1.6 1.5" : "2.2 2");
        N(-4, 4, ch ? 1.7 : 2.3);
        A(3, -3, ch ? 3.2 : 4.4, ch ? 1.1 : 1.3);
        N(3, -3, ch ? 1.1 : 1.5);
        break;
      case "stopgrad":      // hacia adelante pasa; la vuelta, punteada, choca contra una barra
        E(-5, -4, 2, -4);
        punta(L.x(5) - rn + 0.1, L.y(-4), 0, 3.2 * k, 2.1 * k);
        T(L.d("M5,-2 V3 H-1"), ch ? 1.0 : 1.2, { dash: ch ? "1.6 1.5" : "2.2 2", cap: "butt" });
        T(L.d("M-3,0 V6"), ch ? 1.5 : 1.9, { cap: "butt" });
        nodos([[-5, -4], [5, -4]]);
        break;
      case "ema":           // un nodo que se conserva casi entero (lazo grueso) y toma un poco del otro (arista fina)
        E(-6, 3, 1, 3, wf);
        r = L.y(3) - L.y(-1);                               // el lazo es un círculo que pasa por el nodo, con centro justo arriba
        a = L.x(1); b = L.y(-1);
        el(g, "path", { d: "M" + r2(a + r * Math.cos(1.85)) + "," + r2(b + r * Math.sin(1.85)) + " A" + r2(r) + "," + r2(r) + " 0 1 1 " +
          r2(a + r * Math.cos(0.5)) + "," + r2(b + r * Math.sin(0.5)), fill: "none", stroke: TINTA, "stroke-width": ch ? 1.7 : 2.2 });
        punta(a + r * Math.cos(1.08), b + r * Math.sin(1.08), 2.28, 3.3 * k, 2.3 * k);
        N(-6, 3); N(1, 3);
        break;
      default:
        N(0, 0);
    }
  }

  window.ICONOS.push({
    n: 27, id: "red-neuronas", nombre: "Red de neuronas", modulos: true,
    idea: "Cada tipo es una red mínima de nodos y aristas: quién se conecta con quién, con cuánto peso y qué nodos quedan huecos cuenta lo que hace el componente.",
    glifo: red
  });

  /* ====================================================================================================
   * 28. Circuito
   * Símbolos de esquema electrónico, con la señal de izquierda a derecha. Cuerpo negro: un chip, o sea un módulo
   * compuesto. Triángulo hueco: ganancia. Triángulo lleno contra una barra: diodo. Círculo: unión u origen de señal.
   * ==================================================================================================== */
  function circuito(g, tipo, cx, cy, s, tono, variante) {
    var L = lienzo(cx, cy, s), ch = L.ch;
    var W = ch ? 1.3 : 1.6;         // trazo de símbolo y cable, px
    var wf = ch ? 1.0 : 1.2;        // trazo fino

    function T(d, o) {
      o = o || {};
      el(g, "path", { d: L.d(d, o.libre), fill: o.fill || "none", stroke: o.col || TINTA, "stroke-width": o.w || W,
        "stroke-linejoin": o.join || "miter", "stroke-linecap": o.cap || "butt", "stroke-miterlimit": 6, "stroke-dasharray": o.dash || null });
    }
    function S(d, libre) { el(g, "path", { d: L.d(d, libre), fill: TINTA }); }
    function P(u, v, r) { el(g, "circle", { cx: L.x(u), cy: L.y(v), r: r, fill: TINTA }); }
    function O(u, v, r, w) { el(g, "circle", { cx: L.x(u), cy: L.y(v), r: r, fill: BLANCO, stroke: TINTA, "stroke-width": w || W }); }
    var pd = ch ? 1.4 : 1.9;        // radio de un borne o de una unión
    var b;

    switch (tipo) {
      case "encoder":       // chip trapecio que se angosta: tres patas de entrada, una de salida
        T("M-7,-4 H-4 M-7,0 H-4 M-7,4 H-4 M4,0 H7");
        S("M-4,-6 L4,-3 V3 L-4,6 Z");
        break;
      case "decoder":       // chip trapecio que se ensancha: una pata de entrada, tres de salida
        T("M-7,0 H-4 M4,-4 H7 M4,0 H7 M4,4 H7");
        S("M-4,-3 L4,-6 V6 L-4,3 Z");
        break;
      case "bloque":        // chip con muesca y un cable que lo puentea: el camino residual
        T("M-7,2 H7");
        T("M-5,2 V-5 H5 V2");
        S("M-3,-2 H3 V6 H-3 Z");
        el(g, "path", { d: L.d("M-1.3,-2 A1.3,1.3 0 0 0 1.3,-2 Z", true), fill: BLANCO });
        break;
      case "predictor":     // chip con dos patas de contexto y, a su lado, la parte que falta en línea punteada
        T("M-7,-2 H-5 M-7,2 H-5 M-1,0 H1");
        S("M-5,-4 H-1 V4 H-5 Z");
        T("M1,-4 H6 V4 H1 Z", { w: wf + 0.1, dash: ch ? "2 1.25" : "2.6 1.8" });
        break;
      case "mlp":           // ganancia, barrera no lineal, ganancia
        T("M-7,0 H7", { w: wf });
        T("M-7,-4 L-3,0 L-7,4 Z", { fill: BLANCO });
        T("M-1,-5 V5");
        T("M2,-4 L6,0 L2,4 Z", { fill: BLANCO });
        break;
      case "embedding":     // bloque de memoria: una fila elegida sale
        T("M-7,-1.5 H-5 M5,-1.5 H7");
        T("M-5,-6 H5 V6 H-5 Z", { fill: BLANCO });
        S("M-5,-3 H5 V0 H-5 Z");
        T("M-5,3 H5", { w: wf });
        break;
      case "posicion":      // oscilador: una fuente de onda senoidal
        T("M4,0 H7");
        O(-1, 0, 5 * L.k);
        T("M-4,0 C-3,-3.7 -2,-3.7 -1,0 C0,3.7 1,3.7 2,0", { libre: true, cap: "round", join: "round" });
        break;
      case "lineal":        // amplificador: una ganancia
        T("M-7,0 H-4 M5,0 H7");
        T("M-4,-6 L5,0 L-4,6 Z", { fill: BLANCO });
        break;
      case "conv":          // línea con tomas y una ventana chica que se corre sobre ellas
        T("M-7,3 H7", { w: wf });
        T("M-4,0 H4 V6 H-4 Z");
        P(-6, 3, pd); P(-2, 3, pd); P(2, 3, pd); P(6, 3, pd);
        T("M-4,-4 H2");
        S("M1,-7 L5,-4 L1,-1 Z");
        break;
      case "atencion":      // matriz de cruces: cada par de líneas se une con un peso distinto
        [-5, 0, 5].forEach(function (v) { T("M-7," + v + " H7", { w: wf }); T("M" + v + ",-7 V7", { w: wf }); });
        b = ch ? 1 : 1.35;
        P(-5, -5, 2.0 * b); P(5, -5, 1.1 * b); P(-5, 0, 1.1 * b); P(0, 0, 1.6 * b); P(0, 5, 1.2 * b); P(5, 5, 2.0 * b);
        break;
      case "activacion":
        if (variante === "relu") {                                  // diodo: deja pasar en un solo sentido
          T("M-7,0 H7");
          S("M-4,-4 L3,0 L-4,4 Z");
          T("M4,-5 V5");
        } else if (variante === "silu" || variante === "gelu") {    // diodo de codo suave: la barra se curva
          T("M-7,0 H7");
          S("M-4,-4 L2,0 L-4,4 Z");
          T("M1.5,-5 Q7,0 1.5,5", { libre: true });
        } else {                                                     // limitador en los dos sentidos: no linealidad genérica
          T("M-7,0 H7");
          S("M-5,-4 L0,0 L-5,4 Z");
          S("M5,-4 L0,0 L5,4 Z");
          T("M0,-5 V5");
        }
        break;
      case "softmax":       // divisor: una entrada se reparte en ramas desiguales
        T("M-7,0 H5");
        T("M0,-5 H-2 L-5,0 L-2,5 H3", { join: "round" });
        P(0, -5, pd); P(5, 0, pd); P(3, 5, pd);
        break;
      case "norma":         // resistencia variable: solo cambia la escala
        T("M-7,0 H-6 L-4.5,-3 L-1.5,3 L1.5,-3 L4.5,3 L6,0 H7", { libre: true });
        T("M-5,6 L3,-3.6", { libre: true, w: wf });
        S("M5,-6 L4.4,-2.3 L1.5,-4.8 Z", true);
        break;
      case "suma":
      case "producto":      // unión con su operación: dos entradas, una salida
        T("M-7,-1 H7 M0,-1 V6");
        O(0, -1, 4.5 * L.k);
        if (tipo === "suma") T("M-2.5,-1 H2.5 M0,-3.5 V1.5", { libre: true });
        else T("M-1.8,-2.8 L1.8,0.8 M-1.8,0.8 L1.8,-2.8", { libre: true });
        break;
      case "concat":        // dos cables pasan a correr lado a lado en un mismo bus
        b = ch ? 1 : 1.4;
        T("M-7,-4 H-3 L1,-" + b + " H7");
        T("M-7,4 H-3 L1," + b + " H7");
        break;
      case "pooling":       // decimador: salen menos muestras de las que entran
        T("M-7,0 H-4 M4,0 H7");
        T("M-4,-5 H4 V5 H-4 Z", { fill: BLANCO });
        T("M0,-3 V1");
        S("M-3,0 H3 L0,4 Z");
        break;
      case "mascara":       // interruptor abierto: por ahí no pasa
        T("M-7,3 H-4 M4,3 H7");
        T("M-4,3 L3,-3");
        P(-4, 3, pd); P(4, 3, pd);
        break;
      case "muestreo":      // fuente de ruido
        T("M5,0 H7");
        T("M-7,0 L-1,-6 L5,0 L-1,6 Z", { fill: BLANCO });
        T("M-4.8,0.6 L-3.4,-1 L-2.2,2.6 L-0.6,-3.2 L0.8,1.2 L2,-0.8 L3,0.4", { libre: true, w: wf, join: "round" });
        break;
      case "cuantizacion":  // conversor en escalera: la rampa continua queda en escalones
        T("M-6,7 L7,-6", { w: ch ? 0.9 : 1.0, col: GRIS });
        T("M-7,6 H-3 V2 H1 V-2 H5 V-6 H7");
        break;
      case "perdida":       // comparador: dos entradas de signo opuesto (mitad blanca, mitad negra) y una salida, la diferencia
        T("M-7,-3 H-3 M-7,3 H-3 M5,0 H7");
        T("M-3,-6 L5,0 L-3,6 Z", { fill: BLANCO });
        S("M-3,0 H5 L-3,6 Z");
        break;
      case "stopgrad":      // la señal avanza por arriba; el camino de vuelta, punteado, termina en una barra
        T("M-7,-4 H3");
        S("M2,-7 L7,-4 L2,-1 Z");
        T("M7,3 H0", { dash: ch ? "2 1.5" : "2.6 2", w: wf });
        S("M0,0 L-3,3 L0,6 Z");
        T("M-4,0 V6", { w: W + 0.3 });
        break;
      case "ema":           // condensador a tierra: guarda carga y hace que la línea siga a la entrada despacio
        T("M-7,-5 H7");
        T("M0,-5 V-1 M-4,-1 H4 M0,2 V6 M-2,6 H2");
        T("M-4,4 Q0,0 4,4", { libre: true });
        P(0, -5, pd);
        break;
      default:
        T("M-7,0 H7");
    }
  }

  window.ICONOS.push({
    n: 28, id: "circuito", nombre: "Circuito", modulos: true,
    idea: "Cada tipo es un símbolo de esquema electrónico: amplificador para la capa lineal, diodo para la activación, unión sumadora, interruptor, y chips negros con sus patas para los módulos.",
    glifo: circuito
  });
})();
