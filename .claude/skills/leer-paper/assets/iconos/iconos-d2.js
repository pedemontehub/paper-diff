/*
 * Opciones 2 y 6 de íconos por tipo de componente.
 *
 *   2. «Insignia en la esquina»  disco sólido del color de la familia, montado sobre la esquina superior izquierda
 *                                de la caja, con el glifo en blanco. El rótulo queda centrado como hoy.
 *                                Sigue el contrato con módulos: dibuja encoder, decoder, bloque y predictor, y define
 *                                ficha() para que la insignia de 20 px de la esquina sea el disco entero (17,6 px de
 *                                color más el filete blanco) y muestra() para la tarjeta, sin texto y dentro de 26 px.
 *                                Los módulos compuestos (los cuatro nuevos y la feed forward) no van en disco sino en
 *                                una placa cuadrada de color pizarra: la forma avisa que adentro hay otras cajas.
 *                                El montaje es uno solo, el de la esquina, con cualquiera de las dos bases.
 *   6. «Franja de color»         el extremo izquierdo de la caja pasa a ser una franja del color de la familia,
 *                                con el glifo en blanco; el rótulo se centra en el resto.
 *
 * Las dos comparten un mismo juego de glifos (función «trazo»): formas llenas y trazos gruesos en blanco, pensados
 * para sobrevivir a unos 9 px dentro de la insignia. Se dibujan en una cuadrícula normalizada u, v en [-1, 1],
 * donde «a» es el medio lado en px; hay un solo grosor de trazo, 0,29·a (mínimo 1,2 px), y lo secundario
 * (ejes, celdas apagadas) se distingue por tono, nunca por un trazo más fino.
 *
 * Familias y color (cuatro matices más dos neutros; ni magenta ni azul, que están reservados):
 *   pesos (turquesa)  mezcla (violeta)  no lineal (naranja)  azar (verde)  cálculo fijo (gris)  entrenamiento (negro)
 * En la opción 2 se suma el módulo compuesto: un tercer neutro (pizarra) que además cambia de forma, de disco a placa.
 * Turquesa y naranja, las dos familias más frecuentes, se distinguen también con daltonismo rojo-verde.
 * La normalización va con el cálculo fijo: se dibuja como una división, que es lo único que hace RMSNorm.
 */
(function () {
  "use strict";
  var B = window.BASE, C = B.C, BLANCO = "#FFFFFF";

  var FAMILIAS = {
    pesos: { nombre: "pesos", color: "#0E7C6B" },
    mezcla: { nombre: "mezcla", color: "#7B45B8" },
    "no-lineal": { nombre: "no lineal", color: "#C4570A" },
    aritmetica: { nombre: "cálculo", color: "#5B5B66" },
    azar: { nombre: "azar", color: "#4A8F24" },
    entrenamiento: { nombre: "entreno", color: "#111111" }
  };
  function familia(tipo) {
    var f = B.FAMILIA[tipo];
    if (f === "norma") f = "aritmetica";
    return FAMILIAS[f] || FAMILIAS.aritmetica;
  }

  /* Opción 2: los módulos compuestos tienen familia propia. La feed forward entra cuando la base la declara módulo. */
  var MODULO = { color: "#2F3D4D", placa: true };
  var ES_MODULO = { encoder: 1, decoder: 1, bloque: 1, predictor: 1 };
  function familia2(tipo) {
    return ES_MODULO[tipo] === 1 || B.FAMILIA[tipo] === "modulo" ? MODULO : familia(tipo);
  }

  function n2(x) { return Math.round(x * 100) / 100; }
  /* Mezcla un color con blanco: t = 0 deja el color, t = 1 da blanco. Evita apilar opacidades. */
  function aclarar(hex, t) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function m(c) { return Math.round(c + (255 - c) * t); }
    return "rgb(" + m(r) + "," + m(g) + "," + m(b) + ")";
  }

  function sigmoide(x) { return 1 / (1 + Math.exp(-x)); }
  function silu(x) { return x * sigmoide(x); }
  function erf(x) {
    var s = x < 0 ? -1 : 1, t;
    x = Math.abs(x);
    t = 1 / (1 + 0.3275911 * x);
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
  }
  function gelu(x) { return x * 0.5 * (1 + erf(x / Math.SQRT2)); }
  function tanh(x) { var e = Math.exp(2 * x); return (e - 1) / (e + 1); }

  /*
   * El glifo de un tipo, en blanco, sobre un fondo de color «fondo».
   * o.anillo: dibuja suma y producto con su círculo (para la franja, donde el fondo no es redondo).
   * o.sw: grosor del trazo en px, para que la placa (glifo más grande) lleve el mismo trazo que el disco.
   * o.modulos: dibuja encoder, decoder, bloque y predictor; sin eso salen con el punto genérico, como antes.
   */
  function trazo(g, tipo, cx, cy, a, variante, fondo, o) {
    o = o || {};
    var sw = o.sw || Math.max(1.2, a * 0.29);
    var tenue = aclarar(fondo, 0.46), leve = aclarar(fondo, 0.24);
    function X(u) { return n2(cx + u * a); }
    function Y(v) { return n2(cy + v * a); }
    function linea(d, col) {
      return B.el(g, "path", { d: d, fill: "none", stroke: col || BLANCO, "stroke-width": n2(sw), "stroke-linecap": "round", "stroke-linejoin": "round" });
    }
    function anillo(r) { return B.el(g, "circle", { cx: X(0), cy: Y(0), r: n2(r * a), fill: "none", stroke: BLANCO, "stroke-width": n2(sw) }); }
    function lleno(d, col) { return B.el(g, "path", { d: d, fill: col || BLANCO }); }
    function rect(u0, v0, u1, v1, col, rx) {
      return B.el(g, "rect", { x: X(u0), y: Y(v0), width: n2((u1 - u0) * a), height: n2((v1 - v0) * a), rx: n2((rx || 0) * a), fill: col || BLANCO });
    }
    function punto(u, v, r, col) { return B.el(g, "circle", { cx: X(u), cy: Y(v), r: n2(r * a), fill: col || BLANCO }); }
    function poli(pts) {
      return pts.map(function (p, i) { return (i ? "L" : "M") + X(p[0]) + "," + Y(p[1]); }).join(" ");
    }
    /* Curva v = f(u) muestreada entre u0 y u1. */
    function curva(f, u0, u1, pasos) {
      var pts = [], i, u;
      for (i = 0; i <= pasos; i++) { u = u0 + (u1 - u0) * i / pasos; pts.push([u, f(u)]); }
      return poli(pts);
    }
    /* Gráfica de y = fn(x) en la ventana [x0, x1] × [y0, y1], llevada a la cuadrícula del glifo. */
    function grafica(fn, x0, x1, y0, y1, alto) {
      alto = alto || 0.85;
      return curva(function (u) {
        var x = x0 + (u + 0.9) / 1.8 * (x1 - x0);
        return alto - (fn(x) - y0) / (y1 - y0) * 2 * alto;
      }, -0.9, 0.9, 28);
    }

    /* Altura del cero en una gráfica de ventana vertical [y0, y1]. */
    function cero(y0, y1) { return 0.85 + y0 / (y1 - y0) * 1.7; }
    function campana(u) { return 0.75 - 1.55 * Math.exp(-(u / 0.42) * (u / 0.42)); }
    function valle(u) { return 0.6 - 1.25 * (u / 0.85) * (u / 0.85); }

    // Los cuatro glifos de módulo solo se dibujan para la opción que los declara. Sus medidas caen en píxeles
    // enteros en la ficha de 20 px (a = 6,62 px: 0,15 es 1 px, 0,45 son 3, 0,6 son 4 y 0,9 son 6), para que a
    // densidad 1 los bordes rectos salgan nítidos; cada glifo es una sola idea, sin detalle de menos de 1,5 px.
    var cual = ES_MODULO[tipo] === 1 && !o.modulos ? "" : tipo;

    switch (cual) {
      case "encoder":
        // Embudo que se angosta: una entrada ancha sale reducida a una representación compacta.
        // El extremo angosto queda romo (la mitad del ancho) para que sea un trapecio y no un triángulo de «reproducir».
        lleno(poli([[-0.9, -0.9], [0.9, -0.45], [0.9, 0.45], [-0.9, 0.9]]) + " Z");
        break;

      case "decoder":
        // Embudo que se abre, de la representación a la salida, y el lazo que cuelga del extremo ancho y vuelve
        // a la entrada: genera de a un paso y cada salida vuelve a entrar (autoregresivo).
        lleno(poli([[-0.9, -0.6], [0.9, -0.9], [0.9, 0.15], [-0.9, -0.15]]) + " Z");
        linea("M" + X(0.78) + "," + Y(0.15) + " V" + Y(0.53) + " H" + X(-0.3));
        lleno(poli([[-0.96, 0.53], [-0.3, 0.17], [-0.3, 0.89]]) + " Z");
        break;

      case "bloque":
        // Dos subcapas apiladas (atención abajo, feed forward arriba) y, al costado, el camino residual que
        // sube sin pasar por ellas: cada subcapa tiene su desvío y los dos forman una sola línea.
        rect(-0.9, -0.9, 0.15, -0.15, BLANCO, 0.08);
        rect(-0.9, 0.15, 0.15, 0.9, BLANCO, 0.08);
        linea("M" + X(0.68) + "," + Y(0.78) + " V" + Y(-0.36));
        lleno(poli([[0.68, -0.96], [0.38, -0.36], [0.98, -0.36]]) + " Z");
        break;

      case "predictor":
        // De la parte visible (celda encendida) salta a la que falta (celda apagada): predice lo que no ve.
        rect(-0.9, 0.15, -0.15, 0.9, BLANCO, 0.08);
        rect(0.15, 0.15, 0.9, 0.9, tenue, 0.08);
        linea("M" + X(-0.53) + "," + Y(-0.25) + " C" + X(-0.53) + "," + Y(-1) + " " + X(0.53) + "," + Y(-1) + " " + X(0.53) + "," + Y(-0.62));
        lleno(poli([[0.53, -0.08], [0.15, -0.6], [0.91, -0.6]]) + " Z");
        break;

      case "embedding":
        // Tabla de tres filas; la del medio sale hacia la derecha: es la fila que se busca.
        rect(-0.9, -0.9, 0.4, -0.5, tenue, 0.08);
        rect(-0.4, -0.2, 0.9, 0.2, BLANCO, 0.08);
        rect(-0.9, 0.5, 0.4, 0.9, tenue, 0.08);
        break;

      case "posicion":
        // Un período de sinusoide: la señal que marca el orden.
        linea(curva(function (u) { return -0.62 * Math.sin(2 * Math.PI * (u + 0.88) / 1.76); }, -0.88, 0.88, 28));
        break;

      case "lineal":
        // Una recta sobre sus ejes: y = wx + b.
        linea(poli([[-0.8, -0.85], [-0.8, 0.8], [0.85, 0.8]]), tenue);
        linea(poli([[-0.8, 0.3], [0.82, -0.72]]));
        break;

      case "conv":
        // Un núcleo pequeño que se desliza sobre la rejilla: su posición actual y, más tenue, la siguiente.
        rect(-0.9, -0.9, 0.9, 0.9, leve, 0.08);
        rect(-0.3, -0.9, 0.5, -0.1, tenue, 0.08);
        rect(-0.9, -0.9, -0.1, -0.1, BLANCO, 0.08);
        break;

      case "mlp":
        // Red 1-2-1: dos capas lineales, se ensancha y se vuelve a angostar.
        linea(poli([[-0.78, 0], [0, -0.72], [0.78, 0], [0, 0.72]]) + " Z");
        punto(-0.78, 0, 0.29); punto(0.78, 0, 0.29); punto(0, -0.72, 0.29); punto(0, 0.72, 0.29);
        break;

      case "atencion":
        // Mapa de pesos entre pares de posiciones: cada fila reparte su atención entre las tres columnas.
        [[1, 0.2, 0.5], [0.5, 1, 0.2], [0.2, 0.6, 1]].forEach(function (fila, i) {
          fila.forEach(function (t, j) { rect(-0.9 + 0.6 * j, -0.9 + 0.6 * i, -0.29 + 0.6 * j, -0.29 + 0.6 * i, t === 1 ? BLANCO : aclarar(fondo, t)); });
        });
        break;

      case "activacion":
        if (variante === "relu") {
          // Exactamente cero a la izquierda del origen y la identidad (45 grados) a la derecha; la línea tenue es el cero.
          linea(poli([[-0.9, 0.52], [0.9, 0.52]]), tenue);
          linea(poli([[-0.9, 0.52], [-0.14, 0.52], [0.9, -0.52]]));
        } else if (variante === "silu") {
          // x·sigmoide(x) con x de -4,2 a 1: baja hasta -0,28 cerca de x = -1,28 y vuelve al cero por debajo.
          linea(poli([[-0.9, cero(-0.33, 0.731)], [0.9, cero(-0.33, 0.731)]]), tenue);
          linea(grafica(silu, -4.2, 1, -0.33, 0.731));
        } else if (variante === "gelu") {
          // x·Φ(x) con x de -3,2 a 1: mínimo de -0,17 cerca de x = -0,75.
          linea(poli([[-0.9, cero(-0.22, 0.841)], [0.9, cero(-0.22, 0.841)]]), tenue);
          linea(grafica(gelu, -3.2, 1, -0.22, 0.841));
        } else if (variante === "tanh") {
          // Curva en S que cruza el cero por el centro.
          linea(poli([[-0.9, 0], [0.9, 0]]), tenue);
          linea(grafica(tanh, -2.8, 2.8, -1, 1, 0.75));
        } else {
          // Genérica (y sigmoide): la curva en S.
          linea(grafica(sigmoide, -5.5, 5.5, 0, 1, 0.75));
        }
        break;

      case "softmax":
        // Tres barras positivas que suman 1: 0,2 + 0,5 + 0,3.
        rect(-0.9, 0.85 - 0.68, -0.5, 0.85, BLANCO, 0.08);
        rect(-0.2, -0.85, 0.2, 0.85, BLANCO, 0.08);
        rect(0.5, 0.85 - 1.02, 0.9, 0.85, BLANCO, 0.08);
        break;

      case "norma":
        // Signo de división: la norma solo divide por la magnitud (reescala, no centra).
        linea("M" + X(-0.8) + "," + Y(0) + " H" + X(0.8));
        punto(0, -0.7, 0.24); punto(0, 0.7, 0.24);
        break;

      case "suma":
        if (o.anillo) {
          anillo(0.86);
          linea("M" + X(-0.38) + "," + Y(0) + " H" + X(0.38) + " M" + X(0) + "," + Y(-0.38) + " V" + Y(0.38));
        } else {
          linea("M" + X(-0.72) + "," + Y(0) + " H" + X(0.72) + " M" + X(0) + "," + Y(-0.72) + " V" + Y(0.72));
        }
        break;

      case "producto":
        if (o.anillo) {
          anillo(0.86);
          punto(0, 0, 0.27);
        } else {
          punto(0, 0, 0.4);
        }
        break;

      case "concat":
        // Dos tensores pegados lado a lado en uno más largo.
        rect(-0.9, -0.55, 0, 0.55, BLANCO, 0);
        rect(0, -0.55, 0.9, 0.55, aclarar(fondo, 0.38), 0);
        break;

      case "pooling":
        // Región de 2 por 2 que se reduce a un solo valor.
        rect(-0.9, -0.9, -0.28, -0.28, aclarar(fondo, 0.38)); rect(0, -0.9, 0.62, -0.28, aclarar(fondo, 0.38));
        rect(-0.9, 0, -0.28, 0.62, aclarar(fondo, 0.38)); rect(0, 0, 0.62, 0.62, aclarar(fondo, 0.38));
        rect(0.22, 0.22, 0.9, 0.9, BLANCO, 0.08);
        break;

      case "mascara":
        // Matriz triangular inferior: lo encendido se ve, lo apagado queda oculto.
        lleno(poli([[-0.3, -0.9], [0.9, -0.9], [0.9, 0.3], [0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) + " Z", leve);
        lleno(poli([[-0.9, -0.9], [-0.3, -0.9], [-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [0.9, 0.3], [0.9, 0.9], [-0.9, 0.9]]) + " Z");
        break;

      case "muestreo":
        // Campana de una distribución con un valor sacado de ella, marcado sobre la curva.
        lleno(curva(campana, -0.9, 0.9, 28) + " Z", tenue);
        linea(curva(campana, -0.9, 0.9, 28));
        punto(0.36, campana(0.36), 0.27);
        break;

      case "cuantizacion":
        // La rampa continua (tenue) queda reemplazada por escalones: cada valor cae al nivel más cercano.
        linea(poli([[-0.85, 0.85], [0.85, -0.85]]), tenue);
        linea(poli([[-0.85, 0.62], [-0.3, 0.62], [-0.3, 0], [0.3, 0], [0.3, -0.62], [0.85, -0.62]]));
        break;

      case "perdida":
        // Parábola del error con la predicción marcada: el mínimo está donde predicción y objetivo coinciden.
        linea(curva(valle, -0.85, 0.85, 24));
        punto(-0.56, valle(-0.56), 0.31);
        break;

      case "stopgrad":
        // Diodo: deja pasar hacia adelante y corta el regreso.
        linea("M" + X(-0.85) + "," + Y(0) + " H" + X(0.85));
        lleno(poli([[-0.5, -0.66], [0.25, 0], [-0.5, 0.66]]) + " Z");
        rect(0.25, -0.7, 0.55, 0.7, BLANCO, 0.04);
        break;

      case "ema":
        // Copias que se van apagando: cada paso anterior pesa menos.
        rect(-0.9, -0.9, 0.14, 0.14, leve, 0.08);
        rect(-0.52, -0.52, 0.52, 0.52, tenue, 0.08);
        rect(-0.14, -0.14, 0.9, 0.9, BLANCO, 0.08);
        break;

      default:
        punto(0, 0, 0.3);
    }
  }

  /* ---------- Opción 2: insignia en la esquina ---------- */

  var FILETE = 1.2;

  /*
   * Insignia de radio R con un filete blanco de 1,2 px que la separa de cualquier fondo, como la marca de zoom.
   * Disco para los componentes simples; placa cuadrada de esquinas redondeadas para los módulos compuestos.
   * La placa mide el 94 % del disco (medio lado 0,94·R) para que las dos pesen lo mismo a la vista; su glifo
   * aprovecha las esquinas (0,752·R contra 0,62·R) y lleva el trazo del disco (0,18·R: 1,58 px en la ficha de 20 px).
   */
  function insignia(g, tipo, cx, cy, R, variante) {
    var f = familia2(tipo), m, rx;
    if (f.placa) {
      m = R * 0.94; rx = m * 0.42;
      B.el(g, "rect", { x: n2(cx - m - FILETE), y: n2(cy - m - FILETE), width: n2(2 * (m + FILETE)), height: n2(2 * (m + FILETE)), rx: n2(rx + FILETE), fill: BLANCO });
      B.el(g, "rect", { x: n2(cx - m), y: n2(cy - m), width: n2(2 * m), height: n2(2 * m), rx: n2(rx), fill: f.color });
      trazo(g, tipo, cx, cy, m * 0.8, variante, f.color, { sw: Math.max(1.2, R * 0.18), modulos: true });
    } else {
      B.el(g, "circle", { cx: cx, cy: cy, r: n2(R + FILETE), fill: BLANCO });
      B.el(g, "circle", { cx: cx, cy: cy, r: R, fill: f.color });
      trazo(g, tipo, cx, cy, R * 0.62, variante, f.color);
    }
  }

  var OPCION2 = {
    n: 2,
    id: "insignia-esquina",
    nombre: "Insignia en la esquina",
    idea: "Un disco sólido del color de la familia (turquesa pesos, violeta atención, naranja no lineal, verde azar, gris cálculo fijo, negro entrenamiento) con el glifo en blanco, montado sobre la esquina superior izquierda de la caja, de modo que el rótulo queda centrado como hoy. Los módulos compuestos (encoder, decoder, bloque, predictor, feed forward) cambian el disco por una placa cuadrada de color pizarra: la forma avisa que adentro hay otras cajas.",
    modulos: true,
    // La insignia entera (filete incluido) en un cuadrado de lado s.
    glifo: function (g, tipo, cx, cy, s, tono, variante) {
      insignia(g, tipo, cx, cy, s / 2 - FILETE, variante);
    },
    // La ficha de la esquina es la insignia misma: 20 px con el filete, 17,6 px de color.
    ficha: function (g, tipo, cx, cy, t, variante) {
      insignia(g, tipo, cx, cy, t / 2 - FILETE, variante);
    },
    // Un solo montaje, el de la esquina: el de la base si lo trae y, si no, el mismo dibujado acá.
    caja: function (g, b) {
      if (B.cajaEsquina) return B.cajaEsquina(g, b, OPCION2);
      var r = B.cajaBase(g, b, { padIzq: b.tipo && b.w < 100 ? 12 : 0 });
      if (b.tipo) OPCION2.ficha(g, b.tipo, b.x + 9, b.y + 1, 20, b.variante);
      return r;
    },
    // Tarjeta y alfabeto: la misma insignia al mayor tamaño que entra en 26 px, sin texto.
    muestra: function (g, t, cx, cy) {
      insignia(g, t.id, cx, cy, 12.9 - FILETE, t.variante);
    }
  };
  window.ICONOS.push(OPCION2);

  /* ---------- Opción 6: franja de color ---------- */

  var FRANJA = 24;

  /* Franja que sigue las esquinas redondeadas de la caja; el borde se vuelve a trazar encima para que quede limpio. */
  function franja(g, x, y, w, h, rx, ancho, color, borde) {
    var i = 0.4, r = rx - i;
    B.el(g, "path", {
      d: "M" + n2(x + ancho) + "," + n2(y + i) + " H" + n2(x + i + r) + " A" + r + "," + r + " 0 0 0 " + n2(x + i) + "," + n2(y + i + r) +
        " V" + n2(y + h - i - r) + " A" + r + "," + r + " 0 0 0 " + n2(x + i + r) + "," + n2(y + h - i) + " H" + n2(x + ancho) + " Z",
      fill: color
    });
    B.el(g, "path", { d: "M" + n2(x + ancho) + "," + y + " V" + (y + h), stroke: C.ink, "stroke-width": borde, fill: "none" });
    B.el(g, "rect", { x: x, y: y, width: w, height: h, rx: rx, fill: "none", stroke: C.ink, "stroke-width": borde });
  }

  window.ICONOS.push({
    n: 6,
    id: "franja-color",
    nombre: "Franja de color",
    idea: "El extremo izquierdo de la caja se vuelve una franja del color de la familia (turquesa pesos, violeta atención, naranja no lineal, verde azar, gris cálculo fijo, negro entrenamiento) con el glifo en blanco adentro, y el rótulo se centra en el resto de la caja.",
    glifo: function (g, tipo, cx, cy, s, tono, variante) {
      var f = familia(tipo), l = s - 1;
      B.el(g, "rect", {
        x: n2(cx - l / 2), y: n2(cy - l / 2), width: l, height: l, rx: n2(l * 0.25), fill: f.color,
        stroke: tono === "oscuro" ? BLANCO : null, "stroke-width": tono === "oscuro" ? 1.2 : null
      });
      trazo(g, tipo, cx, cy, l * 0.31, variante, f.color, { anillo: true });
    },
    caja: function (g, b) {
      if (!b.tipo) return B.cajaBase(g, b);
      var f = familia(b.tipo), rx = b.estilo === "tensor" ? b.h / 2 : 7;
      var r = B.cajaBase(g, b, { padIzq: FRANJA });
      franja(g, b.x, b.y, b.w, b.h, rx, FRANJA, f.color, 1.5);
      trazo(g, b.tipo, b.x + FRANJA / 2 + 0.3, b.y + b.h / 2, 7, b.variante, f.color, { anillo: true });
      return r;
    },
    muestra: function (g, t, cx, cy) {
      var f = familia(t.id), w = 64, h = 23, x = cx - w / 2, y = cy - 12.5, ancho = 22;
      B.el(g, "rect", { x: x, y: y, width: w, height: h, rx: 6, fill: C.white, stroke: C.ink, "stroke-width": 1.3 });
      franja(g, x, y, w, h, 6, ancho, f.color, 1.3);
      trazo(g, t.id, x + ancho / 2 + 0.3, y + h / 2, 6.5, t.variante, f.color, { anillo: true });
      B.txt(g, x + ancho + (w - ancho) / 2, y + h / 2 + 2.9, f.nombre, { size: 8, weight: 600, fill: C.muted });
    }
  });
})();
