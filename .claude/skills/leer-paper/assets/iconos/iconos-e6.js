/*
 * Propuestas 31 y 32 de íconos por tipo de componente (montaje «esquina»: el glifo va en la ficha de 20 px).
 *
 *   31 «Geométrico»  composiciones planas de primitivas (círculo, cuadrado, triángulo, barra) en tinta, rojo y amarillo.
 *   32 «Píxel»       pixel-art de tinta más un solo gris, siempre con píxeles de 2 px: grilla de 9×9 cuando el glifo
 *                    mide 18 px o más (alfabeto y tarjeta) y la misma figura reducida a 7×7 en la ficha, porque
 *                    9 celdas en 15 px darían píxeles de 1.67 px, que no quedan parejos en pantallas de densidad 1.
 *
 * Las dos familias dibujan los 23 tipos de BASE.TIPOS y las variantes de «activacion» (relu, silu, gelu, sigmoid, tanh;
 * cualquier otra cae en la genérica). Donde el ícono dibuja una función, la curva sale de la fórmula: ReLU vale 0 hasta
 * el origen y después es la identidad; SiLU(x) = x · σ(x) baja hasta −0.28 cerca de x = −1.28 y vuelve a 0 por debajo.
 */
(function () {
  "use strict";
  var B = window.BASE, el = B.el;

  function r2(v) { return Math.round(v * 100) / 100; }
  function sigm(x) { return 1 / (1 + Math.exp(-x)); }
  function silu(x) { return x * sigm(x); }
  function gelu(x) { return 0.5 * x * (1 + tanh(0.7978845608 * (x + 0.044715 * x * x * x))); }
  function tanh(x) { var a = Math.exp(x), b = Math.exp(-x); return (a - b) / (a + b); }

  /* =====================================================================================================
   * 31. Geométrico
   * Lienzo de 24 unidades de lado, con el dibujo entre 1 y 23; ocupa el 97 % del cuadrado de lado s como mucho.
   * Tinta = la estructura; rojo = lo que el componente elige, produce o deja pasar de más; amarillo = el dato de
   * entrada o el fondo sobre el que actúa. Todo son rellenos planos de esquinas vivas y círculos.
   * ===================================================================================================== */
  var K = "#111111", R = "#DE4326", Y = "#F2B31C", G = "#BEBEC4";

  function lienzo(g, cx, cy, s) {
    var u = s * 1.08 / 24;
    var q = el(g, "g", { transform: "translate(" + r2(cx - 12 * u) + "," + r2(cy - 12 * u) + ") scale(" + (Math.round(u * 10000) / 10000) + ")" });
    return {
      px: 1 / u,   // un píxel de pantalla, en unidades del lienzo
      rect: function (x, y, w, h, fill) { return el(q, "rect", { x: r2(x), y: r2(y), width: r2(w), height: r2(h), fill: fill }); },
      circ: function (x, y, r, fill) { return el(q, "circle", { cx: r2(x), cy: r2(y), r: r2(r), fill: fill }); },
      poly: function (pts, fill) { return el(q, "polygon", { points: pts, fill: fill }); },
      path: function (d, fill) { return el(q, "path", { d: d, fill: fill }); },
      trazo: function (d, color, w, extra) {
        var a = { d: d, fill: "none", stroke: color, "stroke-width": r2(w) }, k;
        for (k in (extra || {})) a[k] = extra[k];
        return el(q, "path", a);
      }
    };
  }

  /* Área entre la curva f y el eje, de x = a a x = b, como polígono en unidades del lienzo. */
  function area(L, f, a, b, ox, ay, sx, sy, fill) {
    var n = 28, i, x, pts = [];
    pts.push(r2(ox + a * sx) + "," + r2(ay));
    for (i = 0; i <= n; i++) { x = a + (b - a) * i / n; pts.push(r2(ox + x * sx) + "," + r2(ay - f(x) * sy)); }
    pts.push(r2(ox + b * sx) + "," + r2(ay));
    L.poly(pts.join(" "), fill);
  }

  function sector(L, cx, cy, r, a0, a1, fill) {
    function p(a) { var t = (a - 90) * Math.PI / 180; return r2(cx + r * Math.cos(t)) + "," + r2(cy + r * Math.sin(t)); }
    L.path("M" + cx + "," + cy + " L" + p(a0) + " A" + r + "," + r + " 0 " + (a1 - a0 > 180 ? 1 : 0) + " 1 " + p(a1) + " Z", fill);
  }

  function activacionGeo(L, variante, s) {
    var t = (s < 18 ? 1.4 : 1.6) * L.px;   // grosor del tramo plano (la curva sobre el eje), en px de pantalla
    var ox, ay, sx, sy, f, i, x, pts;
    if (variante === "relu") {
      // 0 hasta el origen (una barra sobre el eje) y la identidad después: pendiente 1, quiebre en el origen.
      ox = 9.5; ay = 19.5;
      L.poly("2," + ay + " 2," + r2(ay - t) + " " + ox + "," + r2(ay - t) + " 22," + r2(ay - t - (22 - ox)) + " 22," + ay, K);
      return;
    }
    if (variante === "silu" || variante === "gelu") {
      // Ejes con escala distinta (el vertical 2.2 veces el horizontal) para que el pozo de −0.28 se vea a 15 px.
      f = variante === "silu" ? silu : gelu;
      ox = 15.33; ay = 18.5; sx = 3.7; sy = 8.28;
      area(L, f, -3.6, 0, ox, ay, sx, sy, R);   // tramo negativo: el pozo, en rojo, cuelga del eje
      // En tinta, de una pieza: el eje (y = 0) a la izquierda del origen y el área bajo la curva a la derecha.
      pts = ["2," + ay, "2," + r2(ay - t), ox + "," + r2(ay - t)];
      for (i = 1; i <= 16; i++) { x = 1.8 * i / 16; pts.push(r2(ox + x * sx) + "," + r2(ay - t - f(x) * sy)); }
      pts.push("22," + ay);
      L.poly(pts.join(" "), K);
      return;
    }
    if (variante === "sigmoid") {
      area(L, sigm, -5, 5, 12, 20.5, 2, 17, K);
      return;
    }
    // Genérica (y tanh): una S que satura a los dos lados; lo negativo en rojo, lo positivo en tinta.
    area(L, tanh, -3, 0, 12, 12, 3.33, 9.5, R);
    area(L, tanh, 0, 3, 12, 12, 3.33, 9.5, K);
  }

  function glifoGeo(g, tipo, cx, cy, s, tono, variante) {
    var L = lienzo(g, cx, cy, s), chico = s < 18, sw, i, j;
    switch (tipo) {
      case "encoder":
        // Embudo: una entrada ancha se angosta hasta un bloque chico, la representación.
        L.poly("2,2.5 15,8 15,16 2,21.5", K);
        L.rect(15, 8, 7, 8, R);
        break;
      case "decoder":
        // Autoregresivo: cada paso (fila) repite los tokens anteriores y agrega uno nuevo (rojo).
        L.rect(2, 2, 6, 6, R);
        L.rect(2, 9, 6, 6, K); L.rect(9, 9, 6, 6, R);
        L.rect(2, 16, 6, 6, K); L.rect(9, 16, 6, 6, K); L.rect(16, 16, 6, 6, R);
        break;
      case "bloque":
        // La lámina en miniatura: atención (oscura) abajo, feed forward arriba y el riel del camino residual.
        L.rect(2, 3, 12.5, 7.5, Y);
        L.rect(2, 13.5, 12.5, 7.5, K);
        L.rect(19.4, 3, 2.6, 18, R);
        L.rect(16.6, 3, 5.4, 2.6, R); L.rect(16.6, 18.4, 5.4, 2.6, R);
        if (!chico) L.rect(16.6, 10.7, 5.4, 2.6, R);
        break;
      case "predictor":
        // El contexto visible (la L en tinta) y la parte que falta, que se predice (el hueco rojo).
        L.poly("2,2 22,2 22,11 11,11 11,22 2,22", K);
        sw = 1.5 * L.px;
        L.trazo("M" + r2(13.5 + sw / 2) + "," + r2(13.5 + sw / 2) + " h" + r2(8.5 - sw) + " v" + r2(8.5 - sw) + " h" + r2(-(8.5 - sw)) + " Z", R, sw);
        break;
      case "mlp":
        // Se ensancha (lineal), pasa por la activación (la franja) y se vuelve a angostar (lineal).
        L.poly("1.5,12 12,2.5 22.5,12 12,21.5", K);
        L.rect(10.3, 1.5, 3.4, 21, Y);
        break;
      case "embedding":
        // Una tabla con su columna de índices: el id del token elige una fila (roja) y esa fila es el vector.
        for (i = 0; i < 3; i++) {
          L.rect(2, 3 + 7 * i, 4, 4, i === 1 ? R : K);
          L.rect(8.5, 3 + 7 * i, 13.5, 4, i === 1 ? R : K);
        }
        break;
      case "posicion":
        // Una secuencia de tokens y la marca que dice cuál es cuál.
        L.circ(12, 6.4, 4.9, R);
        L.poly("7.7,8.8 16.3,8.8 12,15.6", R);
        L.circ(12, 6.4, 1.9, "#FFFFFF");
        L.rect(2, 17.6, 4.6, 4.6, K); L.rect(9.7, 17.6, 4.6, 4.6, K); L.rect(17.4, 17.6, 4.6, 4.6, K);
        break;
      case "lineal":
        // y = w·x: una recta por el origen. El área bajo el eje en rojo, sobre el eje en tinta.
        L.poly("2,12 12,12 2,22", R);
        L.poly("12,12 22,12 22,2", K);
        break;
      case "conv":
        // Un núcleo chico que se desliza sobre una grilla más grande.
        L.rect(2, 2, 20, 20, Y);
        L.rect(4.4, 4.4, 8.4, 8.4, K);
        L.rect(12.8, 7.1, 6.8, 3, R);
        break;
      case "atencion":
        // Posiciones unidas de a pares, cada par con su peso: el arco rojo, grueso, pesa más que el fino.
        L.trazo("M3.5,15.2 A8.5,8.5 0 0 1 20.5,15.2", R, 3);
        L.trazo("M12,15.2 A4.25,4.25 0 0 1 20.5,15.2", K, 1.8);
        L.circ(3.5, 16.8, 2.4, K); L.circ(12, 16.8, 2.4, K); L.circ(20.5, 16.8, 2.4, K);
        break;
      case "activacion":
        activacionGeo(L, variante, s);
        break;
      case "softmax":
        // Partes positivas de un todo: suman 1.
        sector(L, 12, 12, 10, 0, 180, K);
        sector(L, 12, 12, 10, 180, 288, R);
        sector(L, 12, 12, 10, 288, 360, Y);
        break;
      case "norma":
        // Magnitudes desparejas a la izquierda, la misma escala a la derecha.
        L.rect(1.2, 3, 4.2, 18, Y); L.rect(6.9, 13.5, 4.2, 7.5, Y);
        L.rect(12.9, 9.5, 4.2, 11.5, K); L.rect(18.6, 9.5, 4.2, 11.5, K);
        break;
      case "suma":
        // Dos caminos que se cruzan y se suman: el principal (tinta) y el residual (rojo).
        L.rect(9.5, 2, 5, 20, K);
        L.rect(2, 9.5, 20, 5, R);
        break;
      case "producto":
        // Dos factores que se cruzan: el signo de multiplicar hecho con dos barras.
        L.trazo("M5,5 L19,19", K, 5);
        L.trazo("M19,5 L5,19", R, 5);
        break;
      case "concat":
        // Dos tensores pegados lado a lado.
        L.rect(2, 5, 9, 14, K);
        L.rect(11, 5, 11, 14, R);
        break;
      case "pooling":
        // Cuatro valores se reducen a uno.
        L.rect(2, 2, 9, 9, K); L.rect(13, 2, 9, 9, K); L.rect(2, 13, 9, 9, K); L.rect(13, 13, 9, 9, K);
        L.rect(7.5, 7.5, 9, 9, R);
        break;
      case "mascara":
        // Una grilla de posiciones: algunas quedan ocultas (las grises).
        for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) L.circ(5 + 7 * j, 5 + 7 * i, 2.7, (j - i + 3) % 3 === 1 ? G : K);
        break;
      case "muestreo":
        // El azar: una cara de dado.
        L.rect(3, 3, 18, 18, R);
        L.circ(7.6, 7.6, 1.9, "#FFFFFF"); L.circ(16.4, 7.6, 1.9, "#FFFFFF"); L.circ(12, 12, 1.9, "#FFFFFF");
        L.circ(7.6, 16.4, 1.9, "#FFFFFF"); L.circ(16.4, 16.4, 1.9, "#FFFFFF");
        break;
      case "cuantizacion":
        // Una rampa continua (detrás) llevada a escalones: lo rojo es lo que el redondeo deja afuera.
        L.poly("2,21.7 2,20.2 22,2.2 22,21.7", R);
        L.poly("2,21.7 2,17.2 8.67,17.2 8.67,11.2 15.33,11.2 15.33,5.2 22,5.2 22,21.7", K);
        break;
      case "perdida":
        // El blanco (objetivo) y el tiro (predicción): la pérdida es la distancia entre los dos.
        L.trazo("M3.6,12.5 a8.4,8.4 0 1 0 16.8,0 a8.4,8.4 0 1 0 -16.8,0 Z", R, 2.6);
        L.circ(12, 12.5, 3.1, R);
        L.circ(19, 5.2, 3, K);
        break;
      case "stopgrad":
        // Hacia adelante el valor pasa (flecha en tinta); hacia atrás el gradiente choca con la pared (rojo).
        L.rect(2, 5.4, 13, 3.2, K);
        L.poly("14,2 14,12 22,7", K);
        L.rect(8.2, 13.5, 2.8, 8.5, K);
        L.poly("12.4,17.75 19,13.5 19,22", R);
        L.rect(19, 16.15, 3, 3.2, R);
        break;
      case "ema":
        // La copia que sigue de atrás a los pesos actuales: cada eco pesa menos.
        L.rect(2, 2, 11, 11, G);
        L.rect(6.5, 6.5, 11, 11, Y);
        L.rect(11, 11, 11, 11, K);
        break;
      default:
        L.rect(6, 6, 12, 12, K);
    }
  }

  window.ICONOS.push({
    n: 31, modulos: true, id: "geometrico", nombre: "Composición geométrica",
    idea: "Cada tipo es una composición plana, a la manera de la Bauhaus, de círculos, cuadrados, triángulos y barras en tinta, rojo y amarillo que insinúa su mecanismo.",
    glifo: glifoGeo
  });

  /* =====================================================================================================
   * 32. Píxel
   * «#» tinta, «o» gris, «.» vacío. Cada tipo tiene dos mapas: G (hasta 9×9, cuando s ≥ 18) y C (hasta 7×7).
   * El píxel mide siempre un número entero de px (2 px a 15 y a 22) y el mapa se centra en px enteros.
   * ===================================================================================================== */
  var TINTA = "#111111", GRIS = "#9C9CA3";

  var PIX = {
    // Embudo: la entrada ancha se angosta hasta la representación (gris).
    encoder: {
      G: ["##.......", "####.....", "######...", "######ooo", "######ooo", "######ooo", "######...", "####.....", "##......."],
      C: ["##.....", "###....", "####ooo", "####ooo", "####ooo", "###....", "##....."]
    },
    // Autoregresivo: cada escalón repite lo anterior y agrega un token nuevo (gris).
    decoder: {
      G: ["ooo......", "ooo......", "ooo......", "###ooo...", "###ooo...", "###ooo...", "######ooo", "######ooo", "######ooo"],
      C: ["oo....", "oo....", "##oo..", "##oo..", "####oo", "####oo"]
    },
    // La lámina en miniatura: dos subcapas apiladas y, a la derecha, el riel residual que las saltea.
    bloque: {
      G: ["......##", "ooooo..#", "ooooo..#", "ooooo..#", "......##", "#####..#", "#####..#", "#####..#", "......##"],
      C: [".....##", "oooo..#", "oooo..#", ".....##", "####..#", "####..#", ".....##"]
    },
    // Tres partes visibles y la que falta, que se predice (el hueco gris).
    predictor: {
      G: ["####.####", "####.####", "####.####", "####.####", ".........", "####.oooo", "####.o..o", "####.o..o", "####.oooo"],
      C: ["###.###", "###.###", "###.###", ".......", "###.ooo", "###.o.o", "###.ooo"]
    },
    // Se ensancha, pasa por la activación (la franja gris) y se angosta.
    mlp: {
      G: ["....o....", "...#o#...", "..##o##..", ".###o###.", "####o####", ".###o###.", "..##o##..", "...#o#...", "....o...."],
      C: ["...o...", "..#o#..", ".##o##.", "###o###", ".##o##.", "..#o#..", "...o..."]
    },
    // Las filas de una tabla; la fila del token sale de la tabla.
    embedding: {
      G: ["ooooooo..", ".........", "ooooooo..", ".........", "..#######", ".........", "ooooooo..", ".........", "ooooooo.."],
      C: ["ooooo..", ".......", "..#####", ".......", "ooooo..", ".......", "ooooo.."]
    },
    // Un marcador clavado en un lugar de la secuencia.
    posicion: {
      G: ["..#####..", ".#######.", ".###.###.", ".#######.", "..#####..", "...###...", "....#....", ".........", "#.#.#.#.#"],
      C: ["..###..", ".#####.", ".##.##.", ".#####.", "..###..", "...#...", "#.#.#.#"]
    },
    // y = w·x: una recta por el origen, sobre los ejes.
    lineal: {
      G: ["........#", ".......#.", "....o.#..", "....o#...", "..oo#oo..", "...#o....", "..#.o....", ".#.......", "#........"],
      C: ["......#", ".....#.", "...o#..", ".oo#oo.", "..#o...", ".#.....", "#......"]
    },
    // Una ventana chica (el núcleo) sobre una grilla más grande.
    conv: {
      G: ["#####oooo", "#ooo#oooo", "#ooo#oooo", "#ooo#oooo", "#####oooo", "ooooooooo", "ooooooooo", "ooooooooo", "ooooooooo"],
      C: ["####ooo", "#oo#ooo", "#oo#ooo", "####ooo", "ooooooo", "ooooooo", "ooooooo"]
    },
    // Posiciones de una secuencia unidas de a pares por arcos: el de tinta pesa más que el gris.
    atencion: {
      G: ["..#####..", ".#.....#.", "#.......#", "#..ooo..#", "#.o...o.#", "#.o...o.#", ".........", "#.#.#.#.#"],
      C: [".#####.", "#.....#", "#.ooo.#", "#.o.o.#", "#.o.o.#", ".......", "#.#.#.#"]
    },
    // Genérica (y tanh): una S que satura a los dos lados.
    activacion: {
      G: ["......###", ".....#...", "....#....", ".ooo#ooo.", "....#....", "...#.....", "###......"],
      C: ["....###", "...#...", ".oo#oo.", "...#...", "###...."]
    },
    // 0 sobre el eje hasta el origen; después, la identidad (un píxel arriba por píxel a la derecha).
    "activacion:relu": {
      G: ["........#", ".......#.", "...o..#..", "...o.#...", "...o#....", "####ooo..", "...o....."],
      C: ["......#", ".....#.", "..o.#..", "..o#...", "###oo..", "..o...."]
    },
    // x·σ(x): en x = 1…4 sube 1, 2, 3, 4 píxeles (valores 0.73, 1.76, 2.86, 3.93); el pozo (−0.28) ocupa un píxel entero, exagerado, y en el extremo izquierdo la curva vuelve al eje.
    "activacion:silu": {
      G: ["........#", "....o..#.", "....o.#..", "....o#...", "#ooo#ooo.", ".###o....", "....o...."],
      C: ["......#", "...o.#.", "...o#..", "#oo#oo.", ".##o..."]
    },
    // Como SiLU con el pozo más corto: GELU ya es casi 0 en x = −2.
    "activacion:gelu": {
      G: ["........#", "....o..#.", "....o.#..", "....o#...", "###o#ooo.", "...#o....", "....o...."],
      C: ["......#", "...o.#.", "...o#..", "##o#oo.", "..#o..."]
    },
    // Una S entre 0 y 1, siempre sobre el eje.
    "activacion:sigmoid": {
      G: ["......###", ".....#...", "....#....", "....#....", "....#....", "...#.....", "###......", ".ooooooo."],
      C: ["....###", "...#...", "...#...", "###....", ".ooooo."]
    },
    // Porciones positivas de un entero: suman 1.
    softmax: {
      G: ["..###.oo.", ".####.ooo", "#####.ooo", "#####....", "#########", "#########", "#########", ".#######.", "..#####.."],
      C: ["..#.o..", ".##.oo.", "###.ooo", "###....", "#######", ".#####.", "..###.."]
    },
    // Barras desparejas (gris) a la izquierda, al mismo nivel (tinta) a la derecha.
    norma: {
      G: ["o........", "o........", "o..o.....", "o..o.....", "o..o.####", "o.oo.####", "oooo.####", "oooo.####", "oooo.####"],
      C: ["o......", "o......", "o.o....", "o.o.###", "ooo.###", "ooo.###", "ooo.###"]
    },
    // Un más de dos tonos: el camino principal (tinta) y el que se le suma (gris).
    suma: {
      G: ["...###...", "...###...", "...###...", "ooo###ooo", "ooo###ooo", "ooo###ooo", "...###...", "...###...", "...###..."],
      C: ["..###..", "..###..", "oo###oo", "oo###oo", "oo###oo", "..###..", "..###.."]
    },
    // Un por de dos tonos: los dos factores que se cruzan.
    producto: {
      G: ["##.....oo", "###...ooo", ".###.ooo.", "..###oo..", "...###...", "..oo###..", ".ooo.###.", "ooo...###", "oo.....##"],
      C: ["##...oo", "###.ooo", ".###oo.", "..###..", ".oo###.", "ooo.###", "oo...##"]
    },
    // Dos tensores pegados lado a lado en una sola pieza.
    concat: {
      G: ["####ooooo", "####ooooo", "####ooooo", "####ooooo", "####ooooo"],
      C: ["###oooo", "###oooo", "###oooo", "###oooo", "###oooo"]
    },
    // Cuatro celdas (gris) se reducen a una (tinta).
    pooling: {
      G: ["oooo.oooo", "oooo.oooo", "oooo.oooo", "ooo###ooo", "...###...", "ooo###ooo", "oooo.oooo", "oooo.oooo", "oooo.oooo"],
      C: ["ooo.ooo", "ooo.ooo", "oo###oo", "..###..", "oo###oo", "ooo.ooo", "ooo.ooo"]
    },
    // Una grilla de posiciones con algunas ocultas (gris).
    mascara: {
      G: ["##.oo.##", "##.oo.##", "........", "oo.##.##", "oo.##.##", "........", "##.##.oo", "##.##.oo"],
      C: ["##oo##", "##oo##", "oo####", "oo####", "####oo", "####oo"]
    },
    // El azar: una cara de dado.
    muestreo: {
      G: [".#######.", "#########", "##.###.##", "#########", "####.####", "#########", "##.###.##", "#########", ".#######."],
      C: [".#####.", "#.###.#", "#######", "###.###", "#######", "#.###.#", ".#####."]
    },
    // La recta continua (motas grises) llevada a escalones.
    cuantizacion: {
      G: ["......###", "......#o.", ".....o#..", "...####..", "...#o....", "..o#.....", "####....."],
      C: ["....###", "....#o.", "...o#..", "..###..", "..#o...", ".o#....", "###...."]
    },
    // Un blanco: el objetivo contra el que se mide la predicción.
    perdida: {
      G: ["..#####..", ".#.....#.", "#..ooo..#", "#.o...o.#", "#.o.#.o.#", "#.o...o.#", "#..ooo..#", ".#.....#.", "..#####.."],
      C: [".#####.", "#.....#", "#.ooo.#", "#.o#o.#", "#.ooo.#", "#.....#", ".#####."]
    },
    // Arriba, el valor pasa hacia adelante; abajo, lo que vuelve (gris) choca con una pared.
    stopgrad: {
      G: ["......#..", ".......#.", "#########", ".......#.", "......#..", "..#......", "..#.ooooo", "..#..o...", "..#...o.."],
      C: ["....#..", ".....#.", "#######", ".....#.", "....#..", ".#.....", ".#.oooo"]
    },
    // La copia (gris) que sigue de atrás a los pesos actuales (tinta); a 9×9, un eco más, tramado.
    ema: {
      G: ["....o.o.o", ".....o.o.", "..ooooo.o", "..ooooo..", "#####oo.o", "#####oo..", "#####oo..", "#####....", "#####...."],
      C: ["..ooooo", "..ooooo", "#####oo", "#####oo", "#####oo", "#####..", "#####.."]
    }
  };

  // Tipo que la familia no conoce: un marco neutro.
  var OTRO = { G: ["#######", "#.....#", "#.....#", "#.....#", "#.....#", "#.....#", "#######"], C: ["#####", "#...#", "#...#", "#...#", "#####"] };

  /* Dibuja un mapa con píxeles de p px, centrado en (cx, cy) y alineado a px enteros. Un path por tono. */
  function mapa(g, filas, cx, cy, p) {
    var alto = filas.length, ancho = filas[0].length;
    var x0 = Math.round(cx - ancho * p / 2), y0 = Math.round(cy - alto * p / 2);
    var d = { "#": "", "o": "" }, f, c, ch, ini;
    for (f = 0; f < alto; f++) {
      c = 0;
      while (c < ancho) {
        ch = filas[f].charAt(c);
        if (ch !== "#" && ch !== "o") { c++; continue; }
        ini = c;
        while (c < ancho && filas[f].charAt(c) === ch) c++;
        d[ch] += "M" + (x0 + ini * p) + "," + (y0 + f * p) + "h" + ((c - ini) * p) + "v" + p + "h" + (-(c - ini) * p) + "z";
      }
    }
    if (d.o) el(g, "path", { d: d.o, fill: GRIS, "shape-rendering": "crispEdges" });
    if (d["#"]) el(g, "path", { d: d["#"], fill: TINTA, "shape-rendering": "crispEdges" });
  }

  function propio(clave) { return Object.prototype.hasOwnProperty.call(PIX, clave) ? PIX[clave] : null; }

  function glifoPix(g, tipo, cx, cy, s, tono, variante) {
    var v = variante === "tanh" ? "" : variante;
    var m = (v && propio(tipo + ":" + v)) || propio(tipo) || OTRO;
    if (s >= 18) mapa(g, m.G, cx, cy, Math.max(2, Math.floor(s / 9)));
    else mapa(g, m.C, cx, cy, Math.max(1, Math.floor(s / 7)));
  }

  window.ICONOS.push({
    n: 32, modulos: true, id: "pixel", nombre: "Píxel",
    idea: "Pixel-art de tinta y un solo gris sobre una grilla estricta de píxeles de 2 px (9×9 en el alfabeto, 7×7 en la ficha) que dibuja el mecanismo de cada componente.",
    glifo: glifoPix
  });
})();
