/* Módulo f-iconos (prefijo CSS mf-): el tipo de cada componente, con un ícono en la esquina de su caja.

   Familia elegida: «Sólido de color» (n = 2 en assets/iconos/iconos-d2.js, montaje en la esquina de assets/iconos/base.js), con la
   paleta de la marca: disco en tinta (aprende o decide) o en gris (cálculo sin pesos) con el glifo en blanco; los módulos
   compuestos (encoder, decoder, bloque, predictor, feed forward) van en una placa cuadrada. El DIBUJO dice el tipo. Los colores de
   «lo nuevo del paper» no se usan. El módulo lleva adentro todo lo que necesita de la familia (glifos, paleta, insignia) y de la
   lista de tipos; no depende de window.BASE ni de assets/iconos/*.js.

   Qué hace:
   - Le asigna un tipo a cada caja de la lámina, de los zooms y de las tuberías: primero el campo explícito «clase» (y «variante»)
     de la caja, de su pieza, etapa o subcapa, o del zoom que la explica; si no hay, una tabla de reglas sobre el rótulo
     (references/tipos-componente.md). Los tipos de «Sistema de agente» solo se infieren si la lámina es una tubería de agente. Los contenedores también llevan tipo: el modelo (encoder o decoder) y el bloque repetido.
     Una caja cuyo tipo no se puede decidir queda sin insignia.
   - Monta la insignia arriba a la izquierda de la caja, a caballo del borde superior (si ahí pisa el rótulo, otra caja, una
     línea o una punta, se corre un poco; los rótulos se miden cuando el svg se ve), en una capa propia (g.mf-capa) que va encima de las
     marcas de a-lamina y debajo de los «+» de zoom. Sigue las fases (data-fase), el modo «Modelo base» y «Seguir un token».
   - Ficha del tipo: en la lámina va en el panel lateral (el mismo lugar que la ficha de a-lamina). Al pasar el mouse o enfocar una
     caja con el teclado, el panel muestra la ficha del tipo (vista previa) y vuelve a lo que tenía al salir; al hacer clic (o
     tocar, o Enter) se abre la ficha de a-lamina como siempre y este módulo le agrega arriba la cabecera del tipo y un desplegable
     con la oración del tipo y la fórmula (cerrado en pantallas angostas); la fila «Tipo» de a-lamina pasa a «Rol en el diagrama». En los zooms,
     que no tienen panel al lado, la ficha flota junto a la caja (como la .ficha de la galería de íconos).
   - Leyenda «Tipos de componente» en el slot recorrido-toolbar, plegada en un botón, con el interruptor de las insignias
     (se recuerda con BPX.store, clave "mf-iconos").

   Ganchos para pruebas:
     raíz de la leyenda: [data-modulo="iconos"] (.mf-leyenda); botón .mf-ley-btn (aria-expanded); interruptor .mf-switch (aria-pressed)
     insignias: g.mf-badge[data-mf-tipo][data-mf-caja] dentro de g.mf-capa (lámina y svg.zoom-svg); contenedores: g.mf-badge.mf-cont
     ficha: .mf-card (en el panel: .panel-html.mf-panel; cabecera agregada a la ficha de a-lamina: .ma-ficha > .mf-cab; flotante: .mf-flot)
     asignaciones: window.MF_ICONOS.lista = [{ donde, caja, tipo, variante, varNombre, como }] */
(function () {
  "use strict";
  if (!window.BPX) return;

  /* ================= familia «Sólido de color» ================= */
  const NS = "http://www.w3.org/2000/svg";
  const BLANCO = "#FFFFFF";
  // Paleta de la marca paper-diff.io: tinta para lo que aprende o decide, gris medio para lo que solo calcula (sin pesos).
  // El naranja queda reservado para lo nuevo del paper, así que los íconos no lo usan. La categoría la dice el dibujo y la ficha.
  // Un tono, una regla: la normalización va en tinta porque aprende una ganancia por dimensión; la posición fija (sin-cos,
  // RoPE) va en gris porque no tiene pesos; el gris es exactamente la categoría «Cálculo sin pesos».
  const COLOR = {
    pesos: "#171717", mezcla: "#171717", "no-lineal": "#171717", norma: "#171717", calculo: "#777777",
    azar: "#171717", entrenamiento: "#171717", agente: "#171717",
  };
  const PIZARRA = "#171717";                                   // módulos compuestos: placa cuadrada

  // Categorías de la familia (BASE.CATEGORIA), con «Combinación» y «Cálculo fijo» unidas en «Cálculo sin pesos», más
  // «Sistema de agente», que solo se infiere en los blueprints cuya lámina es una tubería de agente.
  const CATEGORIA = {
    modulo: "Módulo compuesto", pesos: "Capa con pesos", mezcla: "Mezcla de posiciones", "no-lineal": "No linealidad",
    norma: "Normalización", calculo: "Cálculo sin pesos", azar: "Selección y azar",
    entrenamiento: "Entrenamiento", agente: "Sistema de agente",
  };
  const ORDEN_CAT = ["modulo", "pesos", "mezcla", "no-lineal", "norma", "calculo", "azar", "entrenamiento", "agente"];

  // Los 23 tipos de BASE.TIPOS y los nuevos. «hace»: una oración genérica, sin cifras, cierta para cualquier subtipo.
  const TIPOS = [
    ["encoder", "Encoder", "modulo", "Convierte la entrada en una representación (un vector por posición, o uno solo para toda la secuencia) que usan otras partes del modelo."],
    ["decoder", "Decoder", "modulo", "Genera la salida de a un paso: cada posición solo mira a las anteriores, por la máscara causal."],
    ["bloque", "Bloque", "modulo", "Grupo de capas con la misma estructura que se repite varias veces, cada copia con sus propios pesos; la salida de una es la entrada de la siguiente."],
    ["predictor", "Predictor", "modulo", "A partir de la representación de lo que ve, estima la representación de lo que no ve."],
    ["mlp", "Feed forward", "modulo", "Transforma el vector de cada posición por separado, con capas lineales y una activación en el medio."],
    ["embedding", "Embedding", "pesos", "Convierte cada id discreto (por ejemplo, el de un token) en un vector aprendido: lee su fila en una tabla de pesos."],
    ["lineal", "Lineal", "pesos", "Multiplica el vector por una matriz de pesos aprendidos (y puede sumarle un sesgo)."],
    ["conv", "Convolución", "pesos", "Desliza un núcleo chico de pesos sobre la entrada y calcula una salida en cada lugar."],
    ["atencion", "Atención", "mezcla", "Cada posición combina información de otras posiciones, con pesos que dependen de cuánto se parecen."],
    ["activacion", "Activación", "no-lineal", "Función no lineal que se aplica a cada número por separado."],
    ["softmax", "Softmax", "no-lineal", "Convierte una lista de puntajes en probabilidades positivas que suman uno."],
    ["norma", "Normalización", "norma", "Reescala cada vector para que su magnitud quede estable de una capa a otra; suele tener además una ganancia aprendida por dimensión."],
    ["suma", "Suma residual", "calculo", "Suma, valor por valor, el vector que venía por el camino directo y la salida de la rama."],
    ["producto", "Producto", "calculo", "Multiplica dos tensores valor por valor."],
    ["concat", "Concatenación", "calculo", "Pega varios tensores, uno al lado del otro, en uno más largo."],
    ["pooling", "Pooling", "calculo", "Resume varios valores en uno solo, por ejemplo con el promedio o el máximo."],
    ["posicion", "Posición", "calculo", "Le da a cada vector información de su posición en la secuencia con una función fija, sin pesos: le suma un patrón o lo rota."],
    ["operacion", "Operación elemental", "calculo", "Cálculo fijo, sin pesos, sobre los números: un cuadrado, una raíz, un promedio, una división."],
    ["reshape", "Cambio de forma", "calculo", "Reordena los mismos números en otra forma de tensor, sin cambiar ningún valor."],
    ["tokenizador", "Tokenizador", "calculo", "Corta el texto en tokens y le da a cada uno el id que tiene en un vocabulario fijo."],
    ["mascara", "Máscara", "azar", "Decide qué posiciones se ven y cuáles quedan tapadas."],
    ["muestreo", "Muestreo", "azar", "Saca un valor al azar, o elige uno, según una distribución."],
    ["cuantizacion", "Cuantización", "azar", "Redondea cada valor al nivel más cercano de un conjunto chico de niveles."],
    ["perdida", "Pérdida", "entrenamiento", "Mide cuánto se equivoca el modelo; el entrenamiento ajusta los pesos para achicarla."],
    ["stopgrad", "Stop-gradient", "entrenamiento", "Deja pasar el valor hacia adelante pero corta el gradiente hacia atrás."],
    ["ema", "EMA", "entrenamiento", "Copia del modelo cuyos pesos siguen, con retraso, a los del modelo que se entrena (promedio móvil exponencial)."],
    // sistema de agente (solo en blueprints de agente; ver «AGENTE» más abajo)
    ["llm", "Modelo de lenguaje", "agente", "Un LLM usado como componente del sistema: recibe un prompt y devuelve texto o una salida con estructura."],
    ["herramienta", "Herramienta", "agente", "Función externa que el sistema llama para leer o cambiar algo fuera del modelo."],
    ["interprete", "Intérprete", "agente", "Ejecuta código paso a paso y controla qué se llama y con qué datos."],
    ["politica", "Política", "agente", "Regla que decide, antes de ejecutar una acción, si se permite o se bloquea."],
    ["datos", "Datos o memoria", "agente", "Datos que el sistema guarda o lee: una variable, una memoria, un documento o un mensaje."],
    ["entrada", "Entrada o usuario", "agente", "Lo que entra al sistema desde afuera, por ejemplo la consulta del usuario."],
  ].map(([id, nombre, cat, hace]) => ({ id, nombre, cat, hace }));
  // Una oración más para algunos subtipos (clave «tipo:variante»): lo que el subtipo agrega a la oración del tipo.
  const HACE_VAR = {
    "encoder:bidireccional": "Su atención no tiene máscara: cada posición puede mirar a todas las demás.",
    "encoder:ema": "No se entrena por gradiente: sus pesos siguen con retraso a los del encoder que sí se entrena (promedio móvil exponencial).",
    "lineal:ganancia": "Caso particular: cada dimensión se multiplica por su propio peso aprendido (una matriz diagonal).",
    "lineal:patch": "Corta la entrada en parches y proyecta los valores de cada parche a un vector.",
    "embedding:posicion": "Caso particular: una tabla aprendida con un vector por posición, que se suma al de cada token.",
    "llm:privilegiado": "Patrón de dos LLM: este planifica y decide qué herramientas llamar, sin ver nunca los datos no confiables.",
    "llm:cuarentena": "Patrón de dos LLM: este procesa los datos no confiables y no puede llamar herramientas.",
    "datos:no-confiable": "Viene de una fuente no confiable: puede traer una instrucción escondida (una inyección).",
    "datos:etiquetado": "Cada valor lleva sus capacidades (de dónde viene y quién puede leerlo); las políticas las revisan antes de cada llamada a herramienta.",
  };
  const TIPO = {};
  TIPOS.forEach((t) => { TIPO[t.id] = t; });
  const ES_PLACA = (tipo) => TIPO[tipo] && TIPO[tipo].cat === "modulo";
  const colorDe = (tipo) => (ES_PLACA(tipo) ? PIZARRA : COLOR[(TIPO[tipo] || {}).cat] || COLOR.calculo);

  const n2 = (x) => Math.round(x * 100) / 100;
  function aclarar(hex, t) {                                   // mezcla con blanco: t = 0 deja el color, t = 1 da blanco
    const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const m = (c) => Math.round(c + (255 - c) * t);
    return `rgb(${m(r)},${m(g)},${m(b)})`;
  }
  function el(parent, tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const sigmoide = (x) => 1 / (1 + Math.exp(-x));
  const silu = (x) => x * sigmoide(x);
  function erf(x) {
    const s = x < 0 ? -1 : 1;
    x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
  }
  const gelu = (x) => x * 0.5 * (1 + erf(x / Math.SQRT2));
  const tanh = (x) => { const e = Math.exp(2 * x); return (e - 1) / (e + 1); };

  /* El glifo de un tipo, en blanco, sobre un fondo de color «fondo» (iconos-d2.js, función «trazo», con o.modulos).
     Cuadrícula normalizada u, v en [-1, 1]; «a» es el medio lado. Un solo grosor de trazo, 0,29·a; lo secundario va por tono. */
  function trazo(g, tipo, cx, cy, a, variante, fondo, o) {
    o = o || {};
    const sw = o.sw || Math.max(o.swMin || 1.2, a * 0.29);
    const tenue = aclarar(fondo, 0.46), leve = aclarar(fondo, 0.24);
    const X = (u) => n2(cx + u * a), Y = (v) => n2(cy + v * a);
    const linea = (d, col, ancho) => el(g, "path", { d, fill: "none", stroke: col || BLANCO, "stroke-width": n2(ancho || sw), "stroke-linecap": "round", "stroke-linejoin": "round" });
    const lleno = (d, col) => el(g, "path", { d, fill: col || BLANCO });
    const rect = (u0, v0, u1, v1, col, rx) => el(g, "rect", { x: X(u0), y: Y(v0), width: n2((u1 - u0) * a), height: n2((v1 - v0) * a), rx: n2((rx || 0) * a), fill: col || BLANCO });
    const punto = (u, v, r, col) => el(g, "circle", { cx: X(u), cy: Y(v), r: n2(r * a), fill: col || BLANCO });
    const poli = (pts) => pts.map((p, i) => (i ? "L" : "M") + X(p[0]) + "," + Y(p[1])).join(" ");
    const curva = (f, u0, u1, pasos) => { const pts = []; for (let i = 0; i <= pasos; i++) { const u = u0 + ((u1 - u0) * i) / pasos; pts.push([u, f(u)]); } return poli(pts); };
    const grafica = (fn, x0, x1, y0, y1, alto) => {
      alto = alto || 0.85;
      return curva((u) => { const x = x0 + ((u + 0.9) / 1.8) * (x1 - x0); return alto - ((fn(x) - y0) / (y1 - y0)) * 2 * alto; }, -0.9, 0.9, 28);
    };
    const cero = (y0, y1) => 0.85 + (y0 / (y1 - y0)) * 1.7;
    const campana = (u) => 0.75 - 1.55 * Math.exp(-(u / 0.42) * (u / 0.42));
    const valle = (u) => 0.6 - 1.25 * (u / 0.85) * (u / 0.85);

    switch (tipo) {
      case "encoder":
        lleno(poli([[-0.9, -0.9], [0.9, -0.45], [0.9, 0.45], [-0.9, 0.9]]) + " Z");
        break;
      case "decoder":
        lleno(poli([[-0.9, -0.6], [0.9, -0.9], [0.9, 0.15], [-0.9, -0.15]]) + " Z");
        linea("M" + X(0.78) + "," + Y(0.15) + " V" + Y(0.53) + " H" + X(-0.3));
        lleno(poli([[-0.96, 0.53], [-0.3, 0.17], [-0.3, 0.89]]) + " Z");
        break;
      case "bloque":
        rect(-0.9, -0.9, 0.15, -0.15, BLANCO, 0.08);
        rect(-0.9, 0.15, 0.15, 0.9, BLANCO, 0.08);
        linea("M" + X(0.68) + "," + Y(0.78) + " V" + Y(-0.36));
        lleno(poli([[0.68, -0.96], [0.38, -0.36], [0.98, -0.36]]) + " Z");
        break;
      case "predictor":
        rect(-0.9, 0.15, -0.15, 0.9, BLANCO, 0.08);
        rect(0.15, 0.15, 0.9, 0.9, tenue, 0.08);
        linea("M" + X(-0.53) + "," + Y(-0.25) + " C" + X(-0.53) + "," + Y(-1) + " " + X(0.53) + "," + Y(-1) + " " + X(0.53) + "," + Y(-0.62));
        lleno(poli([[0.53, -0.08], [0.15, -0.6], [0.91, -0.6]]) + " Z");
        break;
      case "embedding":
        rect(-0.9, -0.9, 0.4, -0.5, tenue, 0.08);
        rect(-0.4, -0.2, 0.9, 0.2, BLANCO, 0.08);
        rect(-0.9, 0.5, 0.4, 0.9, tenue, 0.08);
        break;
      case "posicion":
        linea(curva((u) => -0.62 * Math.sin((2 * Math.PI * (u + 0.88)) / 1.76), -0.88, 0.88, 28));
        break;
      case "lineal":
        linea(poli([[-0.8, -0.85], [-0.8, 0.8], [0.85, 0.8]]), tenue);
        linea(poli([[-0.8, 0.3], [0.82, -0.72]]));
        break;
      case "conv":
        rect(-0.9, -0.9, 0.9, 0.9, leve, 0.08);
        rect(-0.3, -0.9, 0.5, -0.1, tenue, 0.08);
        rect(-0.9, -0.9, -0.1, -0.1, BLANCO, 0.08);
        break;
      case "mlp":
        linea(poli([[-0.78, 0], [0, -0.72], [0.78, 0], [0, 0.72]]) + " Z");
        punto(-0.78, 0, 0.29); punto(0.78, 0, 0.29); punto(0, -0.72, 0.29); punto(0, 0.72, 0.29);
        break;
      case "atencion":
        [[1, 0.2, 0.5], [0.5, 1, 0.2], [0.2, 0.6, 1]].forEach((fila, i) => {
          fila.forEach((t, j) => { rect(-0.9 + 0.6 * j, -0.9 + 0.6 * i, -0.29 + 0.6 * j, -0.29 + 0.6 * i, t === 1 ? BLANCO : aclarar(fondo, t)); });
        });
        break;
      case "activacion":
        if (variante === "relu") {
          linea(poli([[-0.9, 0.52], [0.9, 0.52]]), tenue);
          linea(poli([[-0.9, 0.52], [-0.14, 0.52], [0.9, -0.52]]));
        } else if (variante === "silu") {
          linea(poli([[-0.9, cero(-0.33, 0.731)], [0.9, cero(-0.33, 0.731)]]), tenue);
          linea(grafica(silu, -4.2, 1, -0.33, 0.731));
        } else if (variante === "gelu") {
          linea(poli([[-0.9, cero(-0.22, 0.841)], [0.9, cero(-0.22, 0.841)]]), tenue);
          linea(grafica(gelu, -3.2, 1, -0.22, 0.841));
        } else if (variante === "tanh") {
          linea(poli([[-0.9, 0], [0.9, 0]]), tenue);
          linea(grafica(tanh, -2.8, 2.8, -1, 1, 0.75));
        } else {
          linea(grafica(sigmoide, -5.5, 5.5, 0, 1, 0.75));
        }
        break;
      case "softmax":
        rect(-0.9, 0.85 - 0.68, -0.5, 0.85, BLANCO, 0.08);
        rect(-0.2, -0.85, 0.2, 0.85, BLANCO, 0.08);
        rect(0.5, 0.85 - 1.02, 0.9, 0.85, BLANCO, 0.08);
        break;
      case "norma":
        linea("M" + X(-0.8) + "," + Y(0) + " H" + X(0.8));
        punto(0, -0.7, 0.24); punto(0, 0.7, 0.24);
        break;
      case "suma":
        linea("M" + X(-0.72) + "," + Y(0) + " H" + X(0.72) + " M" + X(0) + "," + Y(-0.72) + " V" + Y(0.72));
        break;
      case "producto":
        punto(0, 0, 0.4);
        break;
      case "concat":
        rect(-0.9, -0.55, 0, 0.55, BLANCO, 0);
        rect(0, -0.55, 0.9, 0.55, aclarar(fondo, 0.38), 0);
        break;
      case "pooling":
        rect(-0.9, -0.9, -0.28, -0.28, aclarar(fondo, 0.38)); rect(0, -0.9, 0.62, -0.28, aclarar(fondo, 0.38));
        rect(-0.9, 0, -0.28, 0.62, aclarar(fondo, 0.38)); rect(0, 0, 0.62, 0.62, aclarar(fondo, 0.38));
        rect(0.22, 0.22, 0.9, 0.9, BLANCO, 0.08);
        break;
      case "mascara":
        lleno(poli([[-0.3, -0.9], [0.9, -0.9], [0.9, 0.3], [0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) + " Z", leve);
        lleno(poli([[-0.9, -0.9], [-0.3, -0.9], [-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [0.9, 0.3], [0.9, 0.9], [-0.9, 0.9]]) + " Z");
        break;
      case "muestreo":
        lleno(curva(campana, -0.9, 0.9, 28) + " Z", tenue);
        linea(curva(campana, -0.9, 0.9, 28));
        punto(0.36, campana(0.36), 0.27);
        break;
      case "cuantizacion":
        linea(poli([[-0.85, 0.85], [0.85, -0.85]]), tenue);
        linea(poli([[-0.85, 0.62], [-0.3, 0.62], [-0.3, 0], [0.3, 0], [0.3, -0.62], [0.85, -0.62]]));
        break;
      case "perdida":
        linea(curva(valle, -0.85, 0.85, 24));
        punto(-0.56, valle(-0.56), 0.31);
        break;
      case "stopgrad":
        linea("M" + X(-0.85) + "," + Y(0) + " H" + X(0.85));
        lleno(poli([[-0.5, -0.66], [0.25, 0], [-0.5, 0.66]]) + " Z");
        rect(0.25, -0.7, 0.55, 0.7, BLANCO, 0.04);
        break;
      case "ema":
        rect(-0.9, -0.9, 0.14, 0.14, leve, 0.08);
        rect(-0.52, -0.52, 0.52, 0.52, tenue, 0.08);
        rect(-0.14, -0.14, 0.9, 0.9, BLANCO, 0.08);
        break;

      /* ---- tipos nuevos, en la misma mano: formas llenas, un solo trazo, lo secundario por tono ---- */
      case "operacion":
        // El signo de raíz: un cálculo fijo sobre cada número, sin pesos.
        linea(poli([[-0.88, 0.1], [-0.6, -0.04], [-0.28, 0.74], [0.12, -0.74], [0.88, -0.74]]));
        break;
      case "reshape":
        // Las mismas celdas en otra forma: una columna (tenue) que pasa a ser una fila (blanca).
        rect(-0.9, -0.9, -0.4, -0.4, tenue, 0.08);
        rect(-0.9, -0.25, -0.4, 0.25, tenue, 0.08);
        rect(-0.9, 0.4, -0.4, 0.9, BLANCO, 0.08);
        rect(-0.25, 0.4, 0.25, 0.9, BLANCO, 0.08);
        rect(0.4, 0.4, 0.9, 0.9, BLANCO, 0.08);
        break;
      case "tokenizador":
        // Una tira de texto cortada en tres tokens.
        rect(-0.94, -0.34, -0.38, 0.34, BLANCO, 0.12);
        rect(-0.26, -0.34, 0.26, 0.34, BLANCO, 0.12);
        rect(0.38, -0.34, 0.94, 0.34, BLANCO, 0.12);
        break;
      case "llm":
        // Globo de diálogo: entra y sale lenguaje. Los tres puntos son el texto que genera.
        rect(-0.92, -0.82, 0.92, 0.36, BLANCO, 0.3);
        lleno(poli([[-0.58, 0.3], [-0.74, 0.94], [-0.08, 0.3]]) + " Z");
        punto(-0.46, -0.23, 0.15, fondo); punto(0, -0.23, 0.15, fondo); punto(0.46, -0.23, 0.15, fondo);
        break;
      case "herramienta":
        // Llave: cabeza con la boca abierta y mango en diagonal.
        punto(0.36, -0.36, 0.5);
        punto(0.62, -0.62, 0.28, fondo);
        lleno(poli([[0.5, -0.24], [-0.58, 0.84], [-0.84, 0.58], [0.24, -0.5]]) + " Z");
        punto(-0.71, 0.71, 0.18);
        break;
      case "interprete":
        // Indicador de una terminal: el código se ejecuta.
        linea(poli([[-0.8, -0.56], [-0.24, 0], [-0.8, 0.56]]));
        linea("M" + X(0.06) + "," + Y(0.6) + " H" + X(0.82));
        break;
      case "politica":
        // Escudo con la marca de permitido: una regla que deja pasar o frena.
        lleno("M" + X(0) + "," + Y(-0.94) + " L" + X(0.8) + "," + Y(-0.64) + " L" + X(0.8) + "," + Y(0) + " C" + X(0.8) + "," + Y(0.5) + " " + X(0.42) + "," + Y(0.78) + " " + X(0) + "," + Y(0.96) +
          " C" + X(-0.42) + "," + Y(0.78) + " " + X(-0.8) + "," + Y(0.5) + " " + X(-0.8) + "," + Y(0) + " L" + X(-0.8) + "," + Y(-0.64) + " Z");
        linea(poli([[-0.36, 0.02], [-0.08, 0.3], [0.38, -0.24]]), fondo);
        break;
      case "datos": {
        // Cilindro de un almacén de datos; la tapa va en tono tenue.
        const rx = n2(0.78 * a), ry = n2(0.3 * a);
        lleno("M" + X(-0.78) + "," + Y(-0.56) + " V" + Y(0.6) + " A" + rx + "," + ry + " 0 0 0 " + X(0.78) + "," + Y(0.6) + " V" + Y(-0.56) + " Z");
        el(g, "ellipse", { cx: X(0), cy: Y(-0.56), rx, ry, fill: tenue });
        linea("M" + X(-0.78) + "," + Y(0.04) + " A" + rx + "," + ry + " 0 0 0 " + X(0.78) + "," + Y(0.04), fondo, sw * 0.8);
        break;
      }
      case "entrada":
        // Una flecha que entra en el sistema.
        linea(poli([[-0.08, -0.84], [0.82, -0.84], [0.82, 0.84], [-0.08, 0.84]]));
        linea("M" + X(-0.9) + "," + Y(0) + " H" + X(0.12));
        lleno(poli([[0.5, 0], [0.06, -0.4], [0.06, 0.4]]) + " Z");
        break;
      default:
        punto(0, 0, 0.3);
    }
  }

  /* Insignia de diámetro total D (filete blanco incluido), centrada en (cx, cy). La familia está dibujada para D = 20 px:
     filete de 1,2, disco de radio 8,8 (o placa de medio lado 0,94·R) y trazo mínimo de 1,2; todo escala con k = D / 20. */
  function insignia(g, tipo, cx, cy, D, variante) {
    const k = D / 20, FILETE = 1.2 * k, R = D / 2 - FILETE, color = colorDe(tipo);
    if (ES_PLACA(tipo)) {
      const m = R * 0.94, rx = m * 0.42;
      el(g, "rect", { x: n2(cx - m - FILETE), y: n2(cy - m - FILETE), width: n2(2 * (m + FILETE)), height: n2(2 * (m + FILETE)), rx: n2(rx + FILETE), fill: BLANCO });
      el(g, "rect", { x: n2(cx - m), y: n2(cy - m), width: n2(2 * m), height: n2(2 * m), rx: n2(rx), fill: color });
      trazo(g, tipo, cx, cy, m * 0.8, variante, color, { sw: Math.max(1.2 * k, R * 0.18) });
    } else {
      el(g, "circle", { cx, cy, r: n2(R + FILETE), fill: BLANCO });
      el(g, "circle", { cx, cy, r: n2(R), fill: color });
      trazo(g, tipo, cx, cy, R * 0.62, variante, color, { swMin: 1.2 * k });
    }
  }
  // Ícono suelto (leyenda, ficha): un <svg> con la insignia sobre fondo blanco, de lado «lado» en el viewBox.
  function icono(tipo, variante, clase, conFondo) {
    const s = el(null, "svg", { viewBox: "0 0 40 40", class: clase || "mf-ico", "aria-hidden": "true", focusable: "false" });
    if (conFondo) el(s, "rect", { x: 0, y: 0, width: 40, height: 40, rx: 8, fill: BLANCO });
    insignia(s, tipo, 20, 20, conFondo ? 32 : 38, variante);
    return s;
  }
  window.MF_ICONOS = { TIPOS, CATEGORIA, COLOR, PIZARRA, HACE_VAR, icono, insignia, lista: [] };

  /* ================= reglas: del rótulo al tipo ================= */
  const plano = (s) => String(s == null ? "" : s).replace(/[{}]/g, "").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[_^]/g, "").replace(/ᵀ/g, "t").replace(/\s+/g, " ").trim();
  // [expresión sobre el rótulo normalizado (sin tildes, minúsculas), tipo, solo en blueprints de agente]. Van en orden: gana la
  // primera que coincide. Las reglas de agente (LLM, herramienta, intérprete, política, datos, entrada) solo se aplican cuando la
  // lámina del blueprint es una tubería sin modelo: en un modelo, «Query», «Input tokens», «x» o «Policy network» no son eso.
  const REGLAS = [
    [/^«\+»|^\+$|suma residual|residual (add|connection)|conexion residual|^residual$/, "suma"],
    [/\bperdida\b|\bloss\b|entropia cruzada|cross.?entropy/, "perdida"],
    [/stop.?grad/, "stopgrad"],
    [/^pred\(|predictor/, "predictor"],
    [/attention mask|mascara de atencion/, "mascara"],
    [/attention|atencion|\battn\b|^qkt|dot.?product/, "atencion"],
    [/decoder/, "decoder"],
    [/encoder|^enc\(/, "encoder"],
    [/^ema\b|\bema update|actualizacion ema|media movil exponencial|exponential moving/, "ema"],
    [/\b[pq]-?llm\b|\bllm\b|language model|modelo de lenguaje/, "llm", true],
    [/interprete|interpreter|ejecucion de codigo|code execution/, "interprete", true],
    [/politica|policy|policies|guardrail/, "politica", true],
    [/^salida de herramienta|tool output|capacidades|\bdato\b|\bdatos\b|memoria|memory|base de datos|database/, "datos", true],
    [/herramienta|\btool\b|^(leer|reenviar|enviar|buscar|llamar|send)\b/, "herramienta", true],
    [/tokeniz/, "tokenizador"],
    [/feed.?forward|\bffn\b|\bmlp\b|swiglu/, "mlp"],
    [/(learned|learnable|aprendid[ao]s?|aprendible) (pos|position)|(posicion|position)[a-z ]* (aprendid|aprendible|learned|learnable)/, "embedding"],
    [/\brope\b|rotary|rotatori|position|posicion|\bpos\.? ?embed|sin.?cos/, "posicion"],
    [/patch.?embed|patchif|unembed|\blm head|\bhead$|cabeza de salida/, "lineal"],
    [/embedding|lookup|\bembed\b/, "embedding"],
    [/\bconv/, "conv"],
    [/softmax/, "softmax"],
    [/consulta|usuario|\buser\b|^(user )?query$|texto de entrada|^clip\b|^input\b|^entrada\b/, "entrada", true],
    [/mascara|\bmask/, "mascara"],
    [/relu|silu|swish|gelu|tanh|sigmoid|activation|activacion/, "activacion"],
    [/rmsnorm|layernorm|layer norm|batchnorm|groupnorm|normaliz/, "norma"],
    [/concaten|\bconcat/, "concat"],
    [/ganancia|\bgain\b/, "lineal"],
    [/linear|lineal|proyecc|projection|clasificador|classifier|capa de salida|output layer/, "lineal"],
    [/^×|^x elemento|producto|elemento a elemento|hadamard|⊗/, "producto"],
    [/cuadrado|raiz|sqrt|^dividir\b|division/, "operacion"],
    [/flatten|reshape|aplanar|transpose/, "reshape"],
    [/\bpool/, "pooling"],
    [/al azar|random|muestre|sorte|\bsample|proximo token|next token|argmax/, "muestreo"],
    [/cuantiz|quantiz/, "cuantizacion"],
  ];
  // Variante (subtipo) por tipo: [expresión, id, nombre]. Se busca en el rótulo, en el título del zoom de la caja, en la nota de
  // la etapa y, para las subcapas del bloque, en la descripción del modelo (modelo.ref). Un subtipo que repetiría el nombre del
  // tipo («Suma residual · Residual») no se nombra.
  const VARIANTES = {
    norma: [[/rmsnorm|\brms\b/, "rmsnorm", "RMSNorm"], [/layernorm|layer norm/, "layernorm", "LayerNorm"]],
    activacion: [[/relu/, "relu", "ReLU"], [/silu|swish/, "silu", "SiLU"], [/gelu/, "gelu", "GELU"], [/tanh/, "tanh", "tanh"], [/sigmoid/, "sigmoide", "Sigmoide"]],
    mlp: [[/swiglu/, "swiglu", "SwiGLU"], [/gelu/, "gelu", "MLP con GELU"]],
    posicion: [[/\brope\b|rotary|rotatori/, "rope", "RoPE"], [/sin.?cos/, "sincos", "Sin-cos"]],
    lineal: [[/ganancia|\bgain\b/, "ganancia", "Ganancia por dimensión"], [/patch.?embed|patchif/, "patch", "Patch embedding"],
      [/clasificador|classifier|classification/, "clasificador", "Clasificador lineal"],
      [/capa de salida|output layer|unembed|\blm head/, "salida", "Capa de salida"], [/proyecc|projection/, "proyeccion", "Proyección"]],
    embedding: [[/(learned|learnable|aprendid|aprendible)[a-z ]*(pos|position)|(posicion|position)[a-z ]*(aprendid|aprendible|learned|learnable)/, "posicion", "Posición aprendida"],
      [/token/, "token", "Token embedding"], [/lookup/, "lookup", "Lookup en la tabla"]],
    conv: [[/3d/, "3d", "Convolución 3D"]],
    mascara: [[/complemento/, "complemento", "Complemento de la máscara"], [/multi.?block/, "multiblock", "Multi-block"]],
    muestreo: [[/al azar|random/, "azar", "Muestreo al azar"], [/proximo token|next token/, "proximo-token", "Elección del próximo token"]],
    producto: [[/elemento a elemento|hadamard|⊗/, "elemento", "Elemento a elemento"]],
    suma: [[/pre.?norm/, "prenorm", "Pre-norm"]],
    llm: [[/\bp-?llm\b|privileg|planner|planificador/, "privilegiado", "Privilegiado: planifica"], [/\bq-?llm\b|quarant|cuarentena/, "cuarentena", "En cuarentena: sin herramientas"]],
    datos: [[/atacante|no confiable/, "no-confiable", "Dato no confiable"], [/salida de herramienta|tool output/, "salida-herramienta", "Salida de herramienta"], [/capacidades/, "etiquetado", "Valor etiquetado con capacidades"]],
    entrada: [[/consulta|usuario|\buser\b/, "usuario", "Consulta del usuario"]],
    operacion: [[/dividir .*por rms|division por (el )?rms/, "division", "División por el RMS"], [/dividir|division/, "division", "División"], [/raiz|sqrt/, "raiz", "Raíz cuadrada"], [/cuadrado/, "cuadrado", "Cuadrado y promedio"]],
    reshape: [[/flatten|aplanar/, "flatten", "Flatten"]],
    encoder: [[/\bema\b|momentum/, "ema", "Copia EMA"]],
  };
  function varianteDe(tipo, textos) {
    if (tipo === "atencion") {
      const t = textos.map(plano).join(" ");
      if (/cross.?att|encoder.?decoder/.test(t)) return ["cross", "Cross-attention"];
      const gqa = /grouped|gqa/.test(t), causal = /masked|causal|mascara causal/.test(t);
      if (gqa && causal) return ["gqa-causal", "Grouped-query (GQA) causal"];
      if (gqa) return ["gqa", "Grouped-query (GQA)"];
      if (causal) return ["causal", "Causal (con máscara)"];
      if (/multi.?head|multi.?cabeza/.test(t)) return ["multi-head", "Multi-head self-attention"];
      return null;
    }
    const vs = VARIANTES[tipo];
    if (!vs) return null;
    for (const s of textos) {
      const p = plano(s);
      for (const [re, id, nom] of vs) if (re.test(p)) return [id, nom];
    }
    return null;
  }
  // El nombre de una variante explícita («variante» del JSON): el de la tabla si existe; si no, el id tal cual.
  function nombreVariante(tipo, id) {
    if (id == null || id === "") return null;
    const v = (VARIANTES[tipo] || []).find((x) => x[1] === id);
    return v ? v[2] : String(id);
  }
  function porRegla(label, agente) {
    const p = plano(label);
    if (!p) return null;
    for (const [re, tipo, soloAgente] of REGLAS) if ((!soloAgente || agente) && re.test(p)) return { tipo, regla: re.source };
    return null;
  }
  const ES_IDENT = /^[a-z_][a-z0-9_]*$/;                         // una variable suelta del código: «email», «date» (solo en tuberías de agente)
  const LEGADO = { ffn: "mlp", atencion: "atencion", attention: "atencion" };   // «clase» de modelo.subcapas, que ya usa el núcleo
  function tipoExplicito(c) {
    if (c == null || c === "") return null;
    c = String(c).trim();
    if (TIPO[c]) return c;
    if (LEGADO[c]) return LEGADO[c];
    return null;
  }

  BPX.ready(function (X) {
    const BP = X.BP, fig = X.fig();
    if (!BP) return;
    const esc = X.esc, rich = X.rich;
    const lista = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
    const una = (s) => lista(s).join(" ");
    const limpio = (s) => String(s == null ? "" : s).replace(/[{}]/g, "");
    const num = (n, a) => parseFloat(n.getAttribute(a)) || 0;
    const nodo = (html) => { const t = document.createElement("template"); t.innerHTML = String(html).trim(); return t.content.firstElementChild; };
    const D = 38;                                               // insignia: 38 unidades ≈ 20 px a la escala de escritorio (66rem por 1500)
    // Blueprint de agente: la lámina es una tubería sin modelo. Solo ahí se infieren los tipos de «Sistema de agente».
    const AGENTE = !BP.modelo && !!BP.tuberia;
    const MODELO_TIPO = (() => { const t = tipoModelo(BP.modelo); return t ? t.tipo : null; })();
    // Notas de la lámina con la forma «Encoder = el mismo LLM»: dan el subtipo (y una nota) de la caja de ese tipo.
    const NOTA_TIPO = {};
    lista(BP.notas).forEach((n) => {
      const m = n && limpio(n.titulo).match(/^\s*(encoder|decoder|predictor)\s*=\s*(.+?)\s*$/i);
      if (m && !NOTA_TIPO[m[1].toLowerCase()]) NOTA_TIPO[m[1].toLowerCase()] = { nombre: m[2].charAt(0).toUpperCase() + m[2].slice(1), texto: n.texto };
    });

    /* ================= contextos: cada caja con lo que el blueprint dice de ella ================= */
    // Zooms de una caja de la lámina principal, con la misma regla que el núcleo (etiqueta o id exactos; si no, los que empiezan igual).
    function zoomsDe(cajas) {
      const out = new Map();
      lista(BP.zooms).forEach((z) => {
        lista(z && z.de).forEach((d) => {
          d = String(d);
          let hit = d === "+" ? cajas.filter((c) => c.kind === "plus") : cajas.filter((c) => c.kind === "box" && (c.label === d || (c.id != null && c.id === d)));
          if (!hit.length && d && d !== "+") hit = cajas.filter((c) => c.kind === "box" && c.label.startsWith(d));
          hit.forEach((c) => { if (!out.has(c)) out.set(c, []); if (!out.get(c).includes(z)) out.get(c).push(z); });
        });
      });
      return out;
    }
    // Cajas de un svg (lámina o zoom) con su contexto, leídas del DOM (sirve igual para la lámina y para los zooms).
    function contextos(svg, Dt, donde) {
      const out = [];
      const cajas = [...svg.querySelectorAll("g[data-caja]")].filter((g) => !g.closest(".mf-capa"));
      const reg = donde === "lamina" ? new Map(X.boxes.map((b) => [b.g, b])) : new Map();
      const M = Dt && Dt.modelo;
      const ops = new Map(), norms = new Map(), arriba = new Set(), abajo = new Set(), piezas = new Map(), perdidas = new Map();
      if (M) {
        const repl = {};
        lista(Dt.reemplazos).forEach((r) => { if (r) repl[una(r.op)] = r; });
        lista(M.subcapas).forEach((s) => {
          if (!s) return;
          const r = repl[una(s.op)];
          ops.set(una(r ? r.por : s.op), s);
          if (r) ops.set(una(s.op), s);                          // la caja original del reemplazo (a-lamina)
          norms.set(una(s.norm), s);
        });
        lista(M.arriba).forEach((a) => arriba.add(una(a)));
        lista(M.abajo).forEach((a) => abajo.add(una(a)));
      }
      lista(Dt && Dt.piezas).forEach((p) => { if (p && p.label != null) piezas.set(una(p.label), p); });
      lista(Dt && Dt.perdidas).forEach((p) => { if (p && p.label != null) perdidas.set(una(p.label), p); });
      // Partes de las filas de entrada, en el orden en que el núcleo las dibuja.
      const partes = [];
      lista(Dt && Dt.entradas).forEach((f) => lista(f && f.partes).forEach((pt) => { if (pt && pt.t !== "‖") partes.push({ fila: f, parte: pt }); }));
      const cajasE = cajas.filter((g) => { const f = g.closest("[data-fase]"); return f && f.getAttribute("data-fase") === "entradas" && !g.hasAttribute("data-ma-orig"); });
      // Etapas de una tubería, por carril y en orden.
      const carriles = !M && Dt ? (Array.isArray(Dt.tuberia) ? [{ nombre: "", etapas: Dt.tuberia }] : lista(Dt.tuberia && Dt.tuberia.carriles)) : [];
      const etapaDe = new Map();
      carriles.forEach((cr, li) => {
        const gs = [...svg.querySelectorAll(`:scope > g[data-fase="carril-${li}"] > g[data-caja]`)], ets = lista(cr && cr.etapas);
        if (gs.length === ets.length) gs.forEach((g, i) => etapaDe.set(g, { etapa: ets[i], carril: cr }));
      });
      cajas.forEach((g) => {
        const r = reg.get(g);
        const fig1 = g.querySelector(":scope > rect, :scope > circle");
        if (!fig1) return;
        const kind = g.getAttribute("data-kind") === "plus" || (r && r.kind === "plus") ? "plus" : "box";
        const geo = fig1.tagName.toLowerCase() === "circle"
          ? { x: num(fig1, "cx") - num(fig1, "r"), y: num(fig1, "cy") - num(fig1, "r"), w: 2 * num(fig1, "r"), h: 2 * num(fig1, "r"), rx: num(fig1, "r") }
          : { x: num(fig1, "x"), y: num(fig1, "y"), w: num(fig1, "width"), h: num(fig1, "height"), rx: num(fig1, "rx") };
        const label = g.getAttribute("data-caja") || "";
        const faseEl = g.closest("[data-fase]");
        const c = { svg, g, donde, label, kind, ...geo, fase: faseEl ? faseEl.getAttribute("data-fase") : null, id: r ? r.id : null, reg: r || null, orig: g.hasAttribute("data-ma-orig") };
        if (M) {
          if (ops.has(label)) c.subcapa = ops.get(label), c.rol = "op";
          else if (norms.has(label)) c.subcapa = norms.get(label), c.rol = "norm";
          else if (arriba.has(label)) c.rol = "arriba";
          else if (abajo.has(label)) c.rol = "abajo";
        }
        if (piezas.has(label) && c.fase === "nuevo") c.pieza = piezas.get(label), c.rol = "pieza";
        if (perdidas.has(label) && c.fase === "perdida") c.perdida = perdidas.get(label), c.rol = "perdida";
        if (cajasE.length === partes.length && cajasE.includes(g)) { const p = partes[cajasE.indexOf(g)]; c.parte = p.parte; c.fila = p.fila; c.rol = "entrada"; }
        else if (c.fase === "entradas") c.rol = "entrada";
        const et = etapaDe.get(g);
        if (et) { c.etapa = et.etapa; c.carril = et.carril; c.rol = "etapa"; }
        if (kind === "plus") c.rol = "plus";
        out.push(c);
      });
      if (donde === "lamina") { const zs = zoomsDe(out); out.forEach((c) => { c.zooms = zs.get(c) || []; }); }
      else out.forEach((c) => { c.zooms = []; });
      out.forEach((c) => { c.D = Dt; });
      return out;
    }

    /* ================= asignación del tipo ================= */
    // Devuelve { tipo, variante, varNombre, como, nota } o null. «como» dice cómo se decidió (para el informe y las pruebas).
    function asignar(c) {
      const z = c.zooms && c.zooms[0];
      const clases = Object.assign({}, c.D && c.D.clases, c.D && c.D.modelo && c.D.modelo.clases, c.D && c.D.tuberia && !Array.isArray(c.D.tuberia) && c.D.tuberia.clases);
      const fuentes = [
        [c.etapa, "clase", "variante", "campo «clase» de la etapa"],
        [c.pieza, "clase", "variante", "campo «clase» de la pieza"],
        [c.parte, "clase", "variante", "campo «clase» de la parte de la entrada"],
        [c.rol === "op" ? c.subcapa : null, "clase", "variante", "campo «clase» de la subcapa"],
        [c.rol === "norm" ? c.subcapa : null, "clase_norm", "variante_norm", "campo «clase_norm» de la subcapa"],
      ];
      let tipo = null, varId = null, como = "", explicita = false;
      for (const [o, kc, kv, txt] of fuentes) {
        const t = o ? tipoExplicito(o[kc]) : null;
        if (t) { tipo = t; varId = o[kv] != null ? String(o[kv]) : null; como = txt; break; }
      }
      if (!tipo && clases[c.label] != null) {
        const [t, v] = String(clases[c.label]).split(":");
        if (tipoExplicito(t)) { tipo = tipoExplicito(t); varId = v || null; como = "mapa «clases» del diagrama"; }
      }
      if (!tipo && z && tipoExplicito(z.clase)) { tipo = tipoExplicito(z.clase); varId = z.variante != null ? String(z.variante) : null; como = `campo «clase» del zoom «${limpio(z.titulo || z.id)}»`; }
      explicita = !!varId;
      if (!tipo && c.kind === "plus") { tipo = "suma"; como = "círculo «+» de la residual"; }
      if (!tipo && c.rol === "perdida") { tipo = "perdida"; como = "es una de las «perdidas» del blueprint"; }
      if (!tipo && c.rol === "norm") { tipo = "norma"; como = "campo «norm» de la subcapa"; }
      const notaEt = String((c.etapa && c.etapa.nota) || "");
      if (!tipo && AGENTE && c.etapa && /^herramienta$|llamada a herramienta|tool call/i.test(notaEt)) { tipo = "herramienta"; como = "nota de la etapa: «herramienta»"; }
      if (!tipo && AGENTE && c.etapa && /\bdato\b/i.test(notaEt) && ES_IDENT.test(c.label)) { tipo = "datos"; como = "nota de la etapa: «dato…»"; }
      // Las partes de las filas de entrada son datos, no componentes: solo llevan tipo si lo dice un campo o el zoom que las explica.
      if (!tipo && c.rol !== "entrada") {
        const r = porRegla(c.label, AGENTE);
        if (r) { tipo = r.tipo; como = `rótulo (regla /${r.regla}/)`; }
        else if (AGENTE && c.etapa && ES_IDENT.test(c.label)) { tipo = "datos"; varId = "variable"; como = "rótulo: una variable suelta del código"; }
      }
      if (!tipo && z) {
        const r = porRegla(z.titulo, AGENTE);
        if (r) { tipo = r.tipo; como = `título del zoom «${limpio(z.titulo)}» (regla /${r.regla}/)`; }
      }
      if (!tipo) return null;
      let varNombre = null, nota = null;
      const textos = [c.label].concat(z ? [z.titulo, z.subtitulo] : []).concat(notaEt ? [notaEt] : []).concat(c.pieza && c.pieza.enganche ? [c.pieza.enganche] : []);
      if (varId) varNombre = varId === "variable" ? "Variable" : nombreVariante(tipo, varId);
      else {
        const sub = c.rol === "op" && c.D && c.D.modelo && c.D.modelo.ref ? [c.D.modelo.ref] : [];   // «MLP de dos capas con GELU»
        const v = varianteDe(tipo, textos.concat(sub));
        if (v) { varId = v[0]; varNombre = v[1]; }
      }
      if (!explicita) {
        // Encoder que es copia EMA: «del <nombre>» si el modelo dice entre paréntesis qué encoder es (p. ej. «(x-encoder)»).
        if (tipo === "encoder" && varId === "ema") {
          const de = (String(limpio(BP.modelo && BP.modelo.nombre)).match(/\(([^()]*encoder)\)/i) || [])[1];
          varNombre = "Copia EMA" + (de ? " del " + de : "") + (/stop.?grad/.test(plano(textos.join(" "))) ? ", con stop-gradient" : "");
        }
        // En los zooms de un decoder, la atención es causal aunque el rótulo no lo diga (salvo la cross-attention).
        if (tipo === "atencion" && c.donde !== "lamina" && MODELO_TIPO === "decoder") {
          if (varId === "gqa") { varId = "gqa-causal"; varNombre = "Grouped-query (GQA) causal"; como += "; causal porque el modelo es un decoder"; }
          else if (!varId) { varId = "causal"; varNombre = "Causal (con máscara)"; como += "; causal porque el modelo es un decoder"; }
        }
        // Nota de la lámina del tipo «Encoder = el mismo LLM»: es el subtipo de la caja de ese tipo, y su texto va a la ficha.
        if (c.donde === "lamina" && !varId && NOTA_TIPO[tipo]) { varId = "nota"; varNombre = NOTA_TIPO[tipo].nombre; nota = NOTA_TIPO[tipo].texto; }
      }
      // El color de la etapa (y el nombre del carril) dicen si el dato es del atacante: es una variante, no un tipo.
      const noConfiable = c.etapa && (c.etapa.color === "magenta" || /no confiable/.test(plano(c.carril && c.carril.nombre)));
      if (tipo === "datos" && !varId && c.etapa && c.etapa.color === "magenta") { varId = "no-confiable"; varNombre = "Dato no confiable"; }
      else if (tipo === "datos" && varId === "salida-herramienta" && noConfiable) varNombre += " (no confiable)";
      return { tipo, variante: varId, varNombre, como, nota };
    }

    /* ================= contenedores: el modelo y el bloque repetido ================= */
    // El tipo del modelo: el campo «clase»; si no, decoder si la atención de alguna subcapa es causal (masked) y encoder si no.
    function tipoModelo(M) {
      if (!M) return null;
      const t = tipoExplicito(M.clase);
      if (t) return { tipo: t, como: "campo «clase» del modelo" };
      const subs = lista(M.subcapas);
      const ops = subs.map((s) => plano(una(s && s.op))).join(" | ");
      const hayAtt = subs.some((s) => s && (s.clase === "atencion" || /attention|atencion/.test(plano(una(s.op)))));
      if (/masked|causal/.test(ops)) return { tipo: "decoder", como: "la atención del bloque es causal (masked)" };
      if (hayAtt) return { tipo: "encoder", como: "la atención del bloque no tiene máscara causal" };
      if (/encoder/.test(plano(M.nombre))) return { tipo: "encoder", como: "nombre del modelo" };
      if (/decoder/.test(plano(M.nombre))) return { tipo: "decoder", como: "nombre del modelo" };
      return null;
    }
    function contenedores(svg, Dt, donde) {
      const M = Dt && Dt.modelo;
      if (!M) return [];
      const out = [];
      const subs = lista(M.subcapas);
      // El rectángulo gris del modelo es hijo directo del svg (sin fase); el rosa del bloque, de la capa «base».
      const gris = [...svg.querySelectorAll(":scope > rect")].find((r) => r.getAttribute("fill") === X.C.outer);
      const rosa = [...svg.querySelectorAll(':scope > g[data-fase="base"] > rect')].find((r) => r.getAttribute("fill") === X.C.block);
      const geo = (r) => ({ x: num(r, "x"), y: num(r, "y"), w: num(r, "width"), h: num(r, "height"), rx: num(r, "rx") });
      const tm = gris ? tipoModelo(M) : null;
      if (tm && (tm.tipo === "encoder" || tm.tipo === "decoder")) {
        const sub = M.variante ? [String(M.variante), String(M.variante)] : tm.tipo === "decoder" ? [null, "Transformer solo decoder"] : ["bidireccional", "Transformer encoder (bidireccional)"];
        out.push({ svg, donde, cont: "modelo", kind: "cont", label: limpio(M.nombre || "Modelo"), ...geo(gris), fase: null,
          asig: { tipo: tm.tipo, variante: sub[0], varNombre: sub[1], como: tm.como } });
      }
      if (rosa && subs.length) {
        const tipo = tipoExplicito(M.bloque_clase) || "bloque";
        const prenorm = subs.every((s) => s && una(s.norm)) && subs.some((s) => s && (s.clase === "atencion" || /attention|atencion/.test(plano(una(s.op)))));
        out.push({ svg, donde, cont: "bloque", kind: "cont", label: `Bloque repetido${M.n != null ? ` ${M.n} ×` : ""}`, ...geo(rosa), fase: "base",
          asig: { tipo, variante: M.bloque_variante || (prenorm ? "prenorm" : null), varNombre: M.bloque_variante ? String(M.bloque_variante) : prenorm ? "Transformer pre-norm" : null,
            como: M.bloque_clase ? "campo «bloque_clase» del modelo" : "rectángulo del bloque que se repite «n» veces" } });
      }
      return out;
    }

    /* ================= dónde va la insignia: a caballo del borde superior, pegada a la esquina izquierda ================= */
    // Obstáculos del svg: textos (medidos con getBBox si el svg se ve; si no, estimados desde sus atributos), puntas de flecha,
    // «+» de zoom, las otras cajas y los trazos (líneas y flechas, muestreados). Las insignias ya puestas se agregan al montarlas.
    function trazoPuntos(d, paso) {                             // puntos sobre un path (M L H V C Q Z, absolutos y relativos)
      const tk = String(d || "").match(/[MLHVCQZmlhvcqz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
      const out = [];
      if (!tk) return out;
      let x = 0, y = 0, x0 = 0, y0 = 0, cmd = "", i = 0;
      const seg = (ax, ay, bx, by) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / paso)); for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]); };
      const bez = (pts) => { const n = 16; for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; let px, py;
        if (pts.length === 4) { px = u * u * u * pts[0][0] + 3 * u * u * t * pts[1][0] + 3 * u * t * t * pts[2][0] + t * t * t * pts[3][0]; py = u * u * u * pts[0][1] + 3 * u * u * t * pts[1][1] + 3 * u * t * t * pts[2][1] + t * t * t * pts[3][1]; }
        else { px = u * u * pts[0][0] + 2 * u * t * pts[1][0] + t * t * pts[2][0]; py = u * u * pts[0][1] + 2 * u * t * pts[1][1] + t * t * pts[2][1]; }
        out.push([px, py]); } };
      while (i < tk.length) {
        if (/[a-z]/i.test(tk[i])) { cmd = tk[i]; i++; if (cmd === "Z" || cmd === "z") { seg(x, y, x0, y0); x = x0; y = y0; } continue; }
        const v = (k) => parseFloat(tk[i + k]), rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
        const ox = rel ? x : 0, oy = rel ? y : 0;
        if (C === "M") { x = ox + v(0); y = oy + v(1); x0 = x; y0 = y; out.push([x, y]); i += 2; cmd = rel ? "l" : "L"; }
        else if (C === "L") { const nx = ox + v(0), ny = oy + v(1); seg(x, y, nx, ny); x = nx; y = ny; i += 2; }
        else if (C === "H") { const nx = (rel ? x : 0) + v(0); seg(x, y, nx, y); x = nx; i += 1; }
        else if (C === "V") { const ny = (rel ? y : 0) + v(0); seg(x, y, x, ny); y = ny; i += 1; }
        else if (C === "C") { const p = [[x, y], [ox + v(0), oy + v(1)], [ox + v(2), oy + v(3)], [ox + v(4), oy + v(5)]]; bez(p); x = p[3][0]; y = p[3][1]; i += 6; }
        else if (C === "Q") { const p = [[x, y], [ox + v(0), oy + v(1)], [ox + v(2), oy + v(3)]]; bez(p); x = p[2][0]; y = p[2][1]; i += 4; }
        else i++;
      }
      return out;
    }
    function obstaculos(svg, medir) {
      const obs = [], pts = [];
      const fuera = ".mf-capa, .zoom-badge, .ma-capa, .me-anillo, .ma-formas, defs, marker, svg svg";
      svg.querySelectorAll("text").forEach((t) => {
        if (t.closest(fuera)) return;
        const n = (t.textContent || "").length;
        if (!n) return;
        const g = t.closest("g[data-caja]");
        if (medir) {
          try { const bb = t.getBBox(); if (bb.width > 0) { obs.push({ x0: bb.x, y0: bb.y + bb.height * 0.12, x1: bb.x + bb.width, y1: bb.y + bb.height * 0.92, g, texto: true }); return; } } catch (e) { /* sin medida */ }
        }
        const s = parseFloat(t.getAttribute("font-size")) || 24, x = num(t, "x"), y = num(t, "y");
        const mono = /Mono|Menlo|Consolas/.test(t.getAttribute("font-family") || ""), negrita = Number(t.getAttribute("font-weight")) >= 600;
        const ancho = n * s * (mono ? 0.6 : negrita ? 0.58 : 0.54);
        const an = t.getAttribute("text-anchor") || "start", x0 = an === "middle" ? x - ancho / 2 : an === "end" ? x - ancho : x;
        obs.push({ x0, y0: y - 0.8 * s, x1: x0 + ancho, y1: y + 0.25 * s, g, texto: true });
      });
      svg.querySelectorAll("path[marker-end]").forEach((p) => {
        const e = finDe(p.getAttribute("d") || "");
        if (e) obs.push({ x0: e[0] - 12, y0: e[1] - 12, x1: e[0] + 12, y1: e[1] + 12 });
      });
      svg.querySelectorAll(".zoom-badge circle").forEach((cc) => {
        const cx = num(cc, "cx"), cy = num(cc, "cy"), r = num(cc, "r") + 4;
        obs.push({ x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r });
      });
      // Las otras cajas (su rectángulo o círculo), con un margen de 3 unidades.
      svg.querySelectorAll("g[data-caja]").forEach((g) => {
        if (g.closest(fuera)) return;
        const f = g.querySelector(":scope > rect, :scope > circle");
        if (!f) return;
        const circ = f.tagName.toLowerCase() === "circle";
        const x = circ ? num(f, "cx") - num(f, "r") : num(f, "x"), y = circ ? num(f, "cy") - num(f, "r") : num(f, "y");
        const w = circ ? 2 * num(f, "r") : num(f, "width"), h = circ ? 2 * num(f, "r") : num(f, "height");
        if (w > 0 && h > 0) obs.push({ x0: x - 3, y0: y - 3, x1: x + w + 3, y1: y + h + 3, g, caja: true });
      });
      // Trazos: líneas, flechas y anotaciones punteadas (no las de adentro de una caja, que ya cuenta como caja).
      svg.querySelectorAll("path, line, polyline").forEach((p) => {
        if (p.closest(fuera) || p.closest("g[data-caja]")) return;
        const st = p.getAttribute("stroke");
        if (!st || st === "none") return;
        const tag = p.tagName.toLowerCase();
        const d = tag === "path" ? p.getAttribute("d") : tag === "line" ? `M${num(p, "x1")},${num(p, "y1")} L${num(p, "x2")},${num(p, "y2")}`
          : "M" + String(p.getAttribute("points") || "").trim().split(/[\s,]+/).reduce((a, v, k, arr) => (k % 2 ? a : a.concat([`${v},${arr[k + 1]}`])), []).join(" L");
        trazoPuntos(d, 5).forEach((q) => pts.push(q));
      });
      obs.pts = pts;
      return obs;
    }
    function finDe(d) {                                         // último punto de un path con comandos absolutos M L H V C
      const tk = d.match(/[MLHVCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi);
      if (!tk) return null;
      let x = 0, y = 0, cmd = "", i = 0;
      while (i < tk.length) {
        if (/[A-Za-z]/.test(tk[i])) { cmd = tk[i].toUpperCase(); i++; continue; }
        const v = (k) => parseFloat(tk[i + k]);
        if (cmd === "M" || cmd === "L") { x = v(0); y = v(1); i += 2; }
        else if (cmd === "H") { x = v(0); i += 1; }
        else if (cmd === "V") { y = v(0); i += 1; }
        else if (cmd === "C") { x = v(4); y = v(5); i += 6; }
        else i++;
      }
      return [x, y];
    }
    function solape(cx, cy, r, o) {                            // área aproximada de choque entre un círculo y una caja
      const dx = Math.max(o.x0 - cx, 0, cx - o.x1), dy = Math.max(o.y0 - cy, 0, cy - o.y1);
      if (dx * dx + dy * dy >= r * r) return 0;
      const w = Math.min(cx + r, o.x1) - Math.max(cx - r, o.x0), h = Math.min(cy + r, o.y1) - Math.max(cy - r, o.y0);
      return Math.max(1, w * h);
    }
    // Choque de una insignia de radio r en (cx, cy): textos y cajas ajenas (margen 3), puntas, marcas de zoom, otras insignias y
    // puntos de los trazos (cada punto adentro cuenta como un choque chico pero cierto).
    function choque(c, cx, cy, r, obs) {
      let s = 0;
      for (const o of obs) {
        if (o.caja && o.g === c.g) continue;                    // la caja propia: la insignia va a caballo de su borde
        s += solape(cx, cy, r + 3, o);
      }
      for (const q of obs.pts || []) if (Math.hypot(q[0] - cx, q[1] - cy) < r + 2) s += 25;
      return s;
    }
    function lugar(c, obs) {
      const r = D / 2;
      let cands;
      if (c.kind === "cont") {
        const k = c.rx * 0.29;                                  // sobre el arco de la esquina redondeada, a 45°
        cands = [[c.x + k, c.y + k]];                             // siempre sobre el arco de su esquina
      } else {
        // Siempre pegada a la caja: centrada sobre el borde superior. Si tapa el rótulo u otra cosa, se corre hacia la esquina
        // izquierda por el mismo borde, sin despegarse nunca de la caja (pedido explícito del usuario).
        cands = [[c.x + r + 4, c.y], [c.x + r - 2, c.y], [c.x + 8, c.y], [c.x, c.y], [c.x - r + 8, c.y]];
      }
      let mejor = null;
      for (const [cx, cy] of cands) {
        const s = choque(c, cx, cy, r, obs);
        if (!mejor || s < mejor.s) mejor = { cx, cy, s };
        if (s === 0) break;
      }
      return mejor;
    }

    /* ================= montar ================= */
    const TODAS = [];                                           // todas las cajas con tipo (lámina y zooms) y los contenedores
    const SIN = [];                                             // cajas sin tipo
    const POR_G = new Map();                                    // g de la caja (o de la insignia de un contenedor) → contexto
    const PUESTAS = new Map();                                  // svg → contextos con insignia, en orden de montaje
    let gruesa = false;                                         // puntero táctil: zona de toque más grande en los contenedores
    try { gruesa = matchMedia("(pointer: coarse)").matches; } catch (e) { /* sin matchMedia */ }
    function capaDe(svg) {
      let capa = svg.querySelector(":scope > g.mf-capa");
      if (capa) return capa;
      capa = el(null, "g", { class: "mf-capa" });
      // Encima de las cajas y de las marcas de a-lamina; debajo de los «+» de zoom.
      svg.insertBefore(capa, svg.querySelector(":scope > .zoom-badge"));
      return capa;
    }
    // Dibuja (o vuelve a dibujar en su lugar) las insignias de un svg; con «medir», los rótulos se miden con getBBox.
    function colocar(svg, medir) {
      const cs = PUESTAS.get(svg);
      if (!cs) return;
      const obs = obstaculos(svg, medir);
      const cajas = obs.filter((o) => o.caja);
      cs.forEach((c) => {
        const p = lugar(c, obs), b = c.badge;
        while (b.firstChild) b.removeChild(b.firstChild);
        if (c.kind === "cont") {
          // Zona de toque: con dedo, hasta ≈ 44 px de diámetro, sin tapar ninguna caja.
          let rh = D / 2 + 4;
          if (gruesa) for (let r = D / 2 + 27; r > D / 2 + 4; r -= 2) if (!cajas.some((o) => solape(p.cx, p.cy, r, o))) { rh = r; break; }
          el(b, "circle", { class: "mf-foco", cx: n2(p.cx), cy: n2(p.cy), r: D / 2 + 7, fill: "none" });
          el(b, "circle", { class: "mf-hit", cx: n2(p.cx), cy: n2(p.cy), r: n2(rh), fill: "transparent" });
        }
        insignia(b, c.asig.tipo, n2(p.cx), n2(p.cy), D, c.asig.variante);
        c.pos = p;
        obs.push({ x0: p.cx - D / 2, y0: p.cy - D / 2, x1: p.cx + D / 2, y1: p.cy + D / 2 });
      });
    }
    function decorar(svg, Dt, donde) {
      const cs = contextos(svg, Dt, donde), conts = contenedores(svg, Dt, donde);
      const capa = capaDe(svg), puestas = [];
      if (donde !== "lamina") cs.forEach((c) => { c.zoomPropio = Dt; });
      cs.forEach((c) => {
        c.asig = asignar(c);
        if (!c.asig) { SIN.push(c); window.MF_ICONOS.lista.push({ donde, caja: limpio(c.label), tipo: null, variante: null, como: "sin tipo" }); return; }
        TODAS.push(c);
        POR_G.set(c.g, c);
        c.fila = { donde, caja: limpio(c.label), tipo: c.asig.tipo, variante: c.asig.variante, varNombre: c.asig.varNombre, como: c.asig.como };
        window.MF_ICONOS.lista.push(c.fila);
        c.g.classList.add("mf-tipada");
        const t = TIPO[c.asig.tipo], al = c.g.getAttribute("aria-label");
        const sufijo = ` (${CATEGORIA[t.cat] === t.nombre ? "" : CATEGORIA[t.cat] + ": "}${t.nombre}${c.asig.varNombre ? ", " + c.asig.varNombre : ""})`;
        c.g.setAttribute("aria-label", (al || limpio(c.label)) + sufijo);
        // El «+» de la residual ya se dibuja como el glifo de la suma: lleva tipo y ficha, sin insignia (igual que en la galería).
        if (c.kind === "plus") return;
        const b = el(capa, "g", { class: "mf-badge", "data-mf-tipo": c.asig.tipo, "data-mf-caja": limpio(c.label), "aria-hidden": "true" });
        if (c.fase && donde === "lamina") b.setAttribute("data-fase", c.fase);
        if (c.orig) b.classList.add("mf-de-orig");
        if (donde === "lamina" && c.g.closest(".ma-delta")) b.classList.add("ma-delta");
        c.badge = b;
        puestas.push(c);
      });
      conts.forEach((c) => {
        TODAS.push(c);
        window.MF_ICONOS.lista.push({ donde, caja: c.label, tipo: c.asig.tipo, variante: c.asig.variante, varNombre: c.asig.varNombre, como: c.asig.como, contenedor: c.cont });
        const t = TIPO[c.asig.tipo];
        const b = el(capa, "g", { class: "mf-badge mf-cont", "data-mf-tipo": c.asig.tipo, "data-mf-caja": c.label, "data-mf-cont": c.cont, role: "button", tabindex: "0",
          "aria-label": `${c.cont === "modelo" ? "Tipo del modelo" : "Tipo del bloque repetido"}: ${t.nombre} (${CATEGORIA[t.cat]})` });
        if (c.fase) b.setAttribute("data-fase", c.fase);
        c.badge = b; c.g = b;
        POR_G.set(b, c);
        puestas.push(c);
      });
      PUESTAS.set(svg, puestas);
      colocar(svg, svg.getBoundingClientRect().width > 0);
    }
    if (fig) decorar(fig, BP, "lamina");
    document.querySelectorAll("svg.zoom-svg[data-zoom-fig]").forEach((s) => {
      const z = X.zoom.get(s.getAttribute("data-zoom-fig"));
      if (z) decorar(s, z, "zoom:" + z.id);
    });
    if (!TODAS.length) return;
    // Cuando un svg se ve por primera vez (su pestaña estaba oculta), las insignias se vuelven a ubicar con los rótulos medidos.
    if (window.ResizeObserver) {
      const medidos = new WeakSet();
      const ro = new ResizeObserver((es) => es.forEach((e) => {
        const svg = e.target;
        if (medidos.has(svg) || !svg.getBoundingClientRect().width) return;
        medidos.add(svg);
        const ir = () => colocar(svg, true);
        if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(ir); else ir();
      }));
      PUESTAS.forEach((_, svg) => ro.observe(svg));
    }
    // Un módulo de un zoom (encoder, decoder, predictor) sin subtipo hereda el de la caja de la lámina del mismo tipo cuyo rótulo
    // empieza con la misma palabra («y-encoder una sola vez» ← «y-encoder Ē_θ»).
    const primera = (s) => plano(s).split(" ")[0];
    TODAS.forEach((c) => {
      if (!c.zoomPropio || !c.asig || c.asig.variante || !ES_PLACA(c.asig.tipo)) return;
      const l = TODAS.find((x) => x.donde === "lamina" && x.kind === "box" && x.asig && x.asig.tipo === c.asig.tipo && x.asig.variante && x.asig.variante !== "nota" && primera(x.label) === primera(c.label));
      if (l) {
        c.asig.variante = l.asig.variante; c.asig.varNombre = l.asig.varNombre; c.asig.como += `; subtipo de «${limpio(l.label)}» en la lámina`;
        if (c.fila) Object.assign(c.fila, { variante: c.asig.variante, varNombre: c.asig.varNombre, como: c.asig.como });
        if (c.badge) colocar(c.svg, c.svg.getBoundingClientRect().width > 0);   // el glifo puede depender del subtipo
      }
    });
    // En un zoom, la fórmula del zoom va en la ficha de la caja que la fórmula describe: la del tipo del zoom (su «clase», la regla
    // sobre su título o el tipo de la caja de la lámina que explica); si el zoom no tiene tipo, la única caja tipada en azul.
    const porZoom = new Map();
    TODAS.forEach((c) => { if (c.zoomPropio) { if (!porZoom.has(c.zoomPropio)) porZoom.set(c.zoomPropio, []); porZoom.get(c.zoomPropio).push(c); } });
    porZoom.forEach((propias, zp) => {
      if (!zp.ecuacion || !zp.ecuacion.tex) return;
      let T = tipoExplicito(zp.clase) || (porRegla(zp.titulo, AGENTE) || {}).tipo || null;
      if (!T) { const l = TODAS.find((c) => c.donde === "lamina" && c.kind !== "cont" && (c.zooms || []).includes(zp)); T = l ? l.asig.tipo : null; }
      let elegidas = T ? propias.filter((c) => c.asig.tipo === T) : [];
      if (!T && !elegidas.length) { const az = propias.filter((c) => c.etapa && c.etapa.color === "azul"); if (az.length === 1) elegidas = az; }
      elegidas.forEach((c) => { c.formulaPropia = true; });
    });

    /* ================= la ficha del tipo ================= */
    // Las oraciones de la ficha: la del tipo y, si el subtipo agrega algo, la del subtipo.
    const haceDe = (a) => [TIPO[a.tipo].hace, a.variante != null ? HACE_VAR[a.tipo + ":" + a.variante] : null].filter(Boolean);
    // Rótulo de una cifra del modelo: sin los dos puntos ni el conector final («Vocabulary size of»), y en castellano cuando es
    // una de las cifras de la galería de Raschka. El valor siempre va tal cual.
    function rotuloCifra(cf) {
      const s = limpio(cf.texto).trim().replace(/:\s*$/, "").replace(/\s+(of|de|del|de la)$/i, "").trim();
      if (/^vocabulary size$/i.test(s)) return "Tamaño del vocabulario";
      if (/^hidden layer dimension$/i.test(s)) return cf.donde === "ffn" ? "Dimensión interna de la feed forward" : "Dimensión de la capa oculta";
      if (/^attention heads$/i.test(s)) return "Cabezas de atención";
      if (/^embedding dimension$/i.test(s)) return "Dimensión de embedding";
      if (/^context length$/i.test(s)) return "Largo de contexto";
      if (/^parameters$/i.test(s)) return "Parámetros";
      return s;
    }
    function attrsDe(c) {
      const out = [];
      const pone = (k, v) => { if (v != null && v !== "") out.push([k, v]); };
      if (c.kind === "cont") {
        const M = c.svg === fig ? BP.modelo : (c.D || {}).modelo;
        if (c.cont === "modelo" && M) lista(M.cifras).forEach((cf) => { if (cf && cf.texto) pone(rotuloCifra(cf), rich(cf.valor) + (cf.sufijo ? " " + rich(cf.sufijo) : "") + (cf.ref ? ` <span class="mf-nota">${rich(cf.ref)}</span>` : "")); });
        if (c.cont === "bloque" && M) {
          if (M.n != null) pone("Se repite", esc(M.n) + " ×" + (M.n_ref ? ` <span class="mf-nota">${rich(M.n_ref)}</span>` : ""));
          pone("Subcapas", lista(M.subcapas).map((s) => `${rich(una(s.norm))} → ${rich(una(s.op))} → +`).join("<br>"));
        }
        return out;
      }
      const z = c.zooms && c.zooms[0], info = (z && z.info) || (c.pieza && c.pieza.info) || (c.etapa && c.etapa.info) || {};
      pone("Entra", info.entra ? rich(info.entra) : "");
      pone("Sale", info.sale ? rich(info.sale) : "");
      pone("Dimensiones", info.dims ? rich(info.dims) : "");
      if (info.parametros != null && info.parametros !== "") pone("Parámetros", rich(info.parametros) + (info.parametros_nota ? ` <span class="mf-nota">${rich(info.parametros_nota)}</span>` : ""));
      if (!info.entra && !info.sale && z && z.tipo === "tabla" && !Array.isArray(z.columnas)) lista(z.filas).slice(0, 3).forEach((f) => { if (Array.isArray(f)) pone(limpio(f[0]), rich(f[1])); });
      if (c.asig && c.asig.nota) pone("Nota de la lámina", rich(c.asig.nota));
      if (c.etapa && c.etapa.nota) pone("Nota", rich(c.etapa.nota));
      // Textos cortos de la lámina cuyo sentido el blueprint no fija (enganche de una pieza, subtítulo de una pérdida): sin rótulo que los interprete.
      if (c.pieza && c.pieza.enganche) pone("En la lámina", rich(c.pieza.enganche));
      if (c.perdida && c.perdida.sub) pone("En la lámina", rich(c.perdida.sub));
      if (c.carril && c.carril.nombre) pone("Carril", rich(c.carril.nombre));
      return out;
    }
    // La fórmula de una caja: la del zoom que la explica (lámina) o, en un zoom, la del propio zoom si la caja es la que la fórmula
    // describe (ver «FORMULA_DE» más abajo). Si el zoom avisa que el modelo cambia una pieza de la fórmula, el aviso va debajo.
    function texDe(c) {
      const z = (c.zooms && c.zooms[0]) || (c.formulaPropia ? c.zoomPropio : null);
      if (!z || !z.ecuacion || !z.ecuacion.tex) return null;
      const tex = String(z.ecuacion.tex);
      const nombres = (tex.match(/\\(?:mathrm|operatorname|text)\{([A-Za-z][A-Za-z-]*)\}/g) || []).map((m) => m.replace(/^.*\{|\}$/g, ""));
      const aviso = lista(z.texto).flatMap((t) => String(t).split(/(?<=\.)\s+/)).find((o) => /reemplaza|en lugar de|en vez de/i.test(o) && nombres.some((n) => n.length > 2 && o.includes(n)));
      return { tex, ref: z.ecuacion.ref, aviso: aviso || null };
    }
    // Una fórmula larga en una ficha angosta: primero se parte en renglones (en cada \qquad de primer nivel); si igual no entra,
    // se achica hasta un 30 %; si ni así, queda con desplazamiento, un degradado a la derecha y una pista.
    function partirTex(tex) {
      const s = String(tex), partes = [];
      let prof = 0, ini = 0;
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === "\\") {
          const resto = s.slice(i);
          if (/^\\left(?![a-zA-Z])/.test(resto)) prof++;
          else if (/^\\right(?![a-zA-Z])/.test(resto)) prof--;
          else if (prof === 0 && /^\\qquad(?![a-zA-Z])/.test(resto)) { partes.push(s.slice(ini, i)); ini = i + 6; i += 5; continue; }
          i++;
          continue;
        }
        if (ch === "{") prof++;
        else if (ch === "}") prof--;
      }
      partes.push(s.slice(ini));
      const p = partes.map((x) => x.trim().replace(/,\s*$/, "")).filter(Boolean);
      return p.length > 1 ? "\\begin{gathered}" + p.join(" \\\\ ") + "\\end{gathered}" : null;
    }
    function ajustar(f) {
      if (!f.isConnected || !f.clientWidth || !f.querySelector("svg")) return;   // oculta (un <details> cerrado): se reintenta al verse
      f.classList.remove("mf-encoge", "mf-desliza", "mf-fin");
      const pista = f.nextElementSibling && f.nextElementSibling.classList.contains("mf-pista-f") ? f.nextElementSibling : null;
      if (f.scrollWidth <= f.clientWidth + 1) { if (pista) pista.remove(); return; }
      if (!f.hasAttribute("data-mf-partida")) {
        const p = partirTex(f.getAttribute("data-mf-tex"));
        f.setAttribute("data-mf-partida", p ? "1" : "0");
        if (p) { X.tex(p, true).then((s) => { if (s) { f.textContent = ""; f.appendChild(s); } ajustar(f); }); return; }
      }
      const cs = getComputedStyle(f), pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const k = (f.clientWidth - pad) / (f.scrollWidth - pad);
      if (k >= 0.7) { f.classList.add("mf-encoge"); if (pista) pista.remove(); return; }
      f.classList.add("mf-desliza");
      if (!pista) f.insertAdjacentElement("afterend", nodo('<p class="mf-pista-f">Deslizá para ver toda la fórmula →</p>'));
    }
    const roF = window.ResizeObserver ? new ResizeObserver((es) => es.forEach((e) => {
      const f = e.target, w = Math.round(e.contentRect.width);
      if (String(w) === f.getAttribute("data-mf-w")) return;
      f.setAttribute("data-mf-w", String(w));
      ajustar(f);
    })) : null;
    function formula(c, cont) {
      const T = texDe(c);
      if (!T) return;
      const f = nodo(`<div class="mf-formula" aria-label="Fórmula"><code class="mf-tex-raw">${esc(T.tex)}</code></div>`);
      f.setAttribute("data-mf-tex", T.tex);
      f.addEventListener("scroll", () => f.classList.toggle("mf-fin", f.scrollLeft + f.clientWidth >= f.scrollWidth - 2), { passive: true });
      cont.appendChild(f);
      // La fórmula es la de la fuente citada (a veces la del paper que introdujo el componente, no la del modelo): se dice de dónde es.
      cont.appendChild(nodo(`<p class="mf-ref">${T.ref ? `Fórmula según ${rich(T.ref)}` : "Fórmula del componente"}</p>`));
      if (T.aviso) cont.appendChild(nodo(`<p class="mf-ref mf-aviso">${rich(T.aviso)}</p>`));
      X.tex(T.tex, true).then((s) => {
        if (!s) return;
        f.textContent = ""; f.appendChild(s);
        if (roF) roF.observe(f); else ajustar(f);
      });
    }
    // Cabecera: ícono grande, categoría, tipo y subtipo. «conRotulo»: con el rótulo «Tipo de componente» (en la ficha de a-lamina,
    // que tiene su propia fila «Rol en el diagrama»).
    function cabecera(c, conNombre, conRotulo) {
      const a = c.asig, t = TIPO[a.tipo];
      const cab = nodo(`<div class="mf-cab" data-mf-tipo="${esc(a.tipo)}"><span class="mf-ico-caja"></span><div class="mf-cab-t">
        ${conRotulo ? '<div class="mf-rot">Tipo de componente</div>' : ""}
        <div class="mf-cat"><span class="mf-pastilla" style="background:${colorDe(a.tipo)}"></span>${esc(CATEGORIA[t.cat])}</div>
        <div class="mf-tipo">${esc(t.nombre)}${a.varNombre ? ` <span class="mf-var">· ${rich(a.varNombre)}</span>` : ""}</div>
        ${conNombre ? `<div class="mf-nom">${rich(c.kind === "plus" ? "Suma residual" : c.label)}</div>` : ""}</div></div>`);
      cab.querySelector(".mf-ico-caja").appendChild(icono(a.tipo, a.variante, "mf-ico", true));
      return cab;
    }
    // La ficha entera (vista previa en el panel y ficha flotante de los zooms).
    function tarjeta(c, o) {
      o = o || {};
      const a = c.asig;
      const card = nodo(`<div class="mf-card" data-mf-tipo="${esc(a.tipo)}"></div>`);
      card.appendChild(cabecera(c, !!o.conNombre));
      haceDe(a).forEach((h) => card.appendChild(nodo(`<p class="mf-hace">${esc(h)}</p>`)));
      formula(c, card);
      const at = attrsDe(c);
      if (at.length) card.appendChild(nodo(`<dl class="mf-attrs">${at.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`));
      if (o.pista) card.appendChild(nodo(`<p class="mf-pista">${esc(o.pista)}</p>`));
      return card;
    }

    /* ================= en la lámina: el panel lateral ================= */
    const P = { modo: null, ctx: null, cuerpo: null, prevSel: null, tShow: 0, tHide: 0 };
    const custom = document.getElementById("f-custom");
    // El panel es una región aria-live: la vista previa (pasar el mouse) no se anuncia; un clic, una tecla o un toque sí.
    const LIVE0 = custom ? custom.getAttribute("aria-live") : null;
    const callar = () => { if (custom && LIVE0 != null) custom.setAttribute("aria-live", "off"); };
    const hablar = (ya) => { if (!custom || LIVE0 == null) return; if (ya) custom.setAttribute("aria-live", LIVE0); else setTimeout(() => { if (P.modo !== "previa") custom.setAttribute("aria-live", LIVE0); }, 0); };
    const fichaAbierta = () => (custom ? custom.querySelector(".ma-ficha") : null);
    const seleccionada = () => (fig ? fig.querySelector("g[data-caja].ma-sel") : null);
    const enCamino = () => !!fig && fig.classList.contains("ma-walk");
    const panelAjeno = () => !!custom && !custom.hidden && !custom.querySelector(".ma-ficha") && !(P.cuerpo && custom.contains(P.cuerpo));
    const ctxDe = (n) => {
      if (!n || !n.closest || !fig || !fig.contains(n)) return null;
      const b = n.closest(".mf-badge.mf-cont");
      if (b) return POR_G.get(b) || null;
      const g = n.closest("g[data-caja]");
      return g ? POR_G.get(g) || null : null;
    };
    function mostrarPanel(c, modo) {
      if (modo === "previa") callar(); else hablar(true);
      const card = tarjeta(c, { pista: modo === "previa" && c.kind !== "cont" ? "Clic o Enter: ficha completa del componente" : "" });
      const cuerpo = X.panel.show({ kicker: c.kind === "cont" ? "Tipo de componente · contenedor" : "Tipo de componente", titulo: c.kind === "plus" ? "Suma residual" : c.label, html: card,
        onClose: () => { if (P.cuerpo === cuerpo) { P.modo = null; P.ctx = null; P.cuerpo = null; hablar(); } } });
      if (!cuerpo) { hablar(true); return false; }
      cuerpo.classList.add("mf-panel");
      P.modo = modo; P.ctx = c; P.cuerpo = cuerpo;
      return true;
    }
    function previa(c) {
      if (!c || enCamino() || panelAjeno()) return;
      if (P.ctx === c && P.modo) return;
      const sel = seleccionada();
      if (sel && sel === c.g && fichaAbierta()) return;          // ya está abierta la ficha de esa caja
      const prev = P.modo === "previa" ? P.prevSel : fichaAbierta() ? sel : null;
      if (mostrarPanel(c, "previa")) P.prevSel = prev;
    }
    function soltar() {
      if (P.modo !== "previa") return;
      const prev = P.prevSel;
      P.prevSel = null;
      if (prev && prev.isConnected && prev.getAttribute("aria-hidden") !== "true") prev.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      else X.panel.restore();
      P.modo = null;
      hablar();
    }
    const hayHover = () => { try { return matchMedia("(hover: hover)").matches; } catch (e) { return true; } };
    if (fig) {
      fig.addEventListener("pointerover", (e) => {
        if (e.pointerType !== "mouse" || !hayHover()) return;
        const c = ctxDe(e.target);
        if (!c) return;
        clearTimeout(P.tHide); clearTimeout(P.tShow);
        P.tShow = setTimeout(() => previa(c), 90);
      });
      fig.addEventListener("pointerout", (e) => {
        if (e.pointerType !== "mouse") return;
        const de = ctxDe(e.target), a = ctxDe(e.relatedTarget);
        if (de && de === a) return;
        clearTimeout(P.tShow);
        clearTimeout(P.tHide);
        P.tHide = setTimeout(soltar, 220);
      });
      fig.addEventListener("focusin", (e) => {
        const c = ctxDe(e.target);
        if (!c || (c.kind !== "cont" && e.target !== c.g)) return;
        let teclado = true;
        try { teclado = e.target.matches(":focus-visible"); } catch (x) { /* sin :focus-visible */ }
        if (!teclado) return;
        clearTimeout(P.tHide); clearTimeout(P.tShow);
        previa(c);
      });
      fig.addEventListener("focusout", () => { clearTimeout(P.tHide); P.tHide = setTimeout(soltar, 220); });
      // Un clic, Enter o Espacio sobre la lámina vuelve a anunciar el panel antes de que a-lamina abra su ficha.
      fig.addEventListener("click", () => { clearTimeout(P.tShow); hablar(true); }, true);
      fig.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") hablar(true); }, true);
      // Un contenedor no tiene ficha en a-lamina: su insignia abre la ficha del tipo, fija.
      const fijar = (c) => { clearTimeout(P.tHide); clearTimeout(P.tShow); P.prevSel = null; mostrarPanel(c, "fija"); };
      fig.addEventListener("click", (e) => {
        const b = e.target.closest && e.target.closest(".mf-badge.mf-cont");
        if (!b) return;
        e.stopPropagation();
        const c = POR_G.get(b);
        if (c) fijar(c);
      });
      fig.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const b = e.target.closest && e.target.closest(".mf-badge.mf-cont");
        if (!b) return;
        e.preventDefault();
        const c = POR_G.get(b);
        if (c) fijar(c);
      });
    }
    // El <title> nativo de una caja tipada (el núcleo lo pone en todas) se calla mientras el puntero está encima: si no, el
    // tooltip del navegador aparece junto a la ficha. La caja conserva su aria-label.
    document.addEventListener("pointerover", (e) => {
      const g = e.pointerType === "mouse" && e.target.closest ? e.target.closest("g[data-caja].mf-tipada") : null;
      const t = g && g.querySelector(":scope > title");
      if (t && t.textContent && !g.hasAttribute("data-mf-title")) { g.setAttribute("data-mf-title", t.textContent); t.textContent = ""; }
    }, true);
    document.addEventListener("pointerout", (e) => {
      const g = e.target.closest ? e.target.closest("g[data-caja][data-mf-title]") : null;
      if (!g || (e.relatedTarget && g.contains(e.relatedTarget))) return;
      const t = g.querySelector(":scope > title");
      if (t) t.textContent = g.getAttribute("data-mf-title");
      g.removeAttribute("data-mf-title");
    }, true);
    // La ficha de a-lamina (clic, toque, Enter) recibe la cabecera del tipo; la oración del tipo y la fórmula van en un
    // desplegable, abierto en pantallas anchas y cerrado en las angostas, para que los datos del paper queden a la vista.
    const ancha = () => { try { return matchMedia("(min-width: 1200px)").matches; } catch (e) { return true; } };
    function inyectar(f) {
      if (f.querySelector(":scope > .mf-cab")) return;
      const sel = seleccionada();
      let c = sel ? POR_G.get(sel) : null;
      if (!c || c.label !== f.getAttribute("data-caja")) c = TODAS.find((x) => x.svg === fig && x.kind !== "cont" && x.label === f.getAttribute("data-caja")) || c;
      if (!c || !c.asig) return;
      // La fila «Tipo» de a-lamina dice el papel de la caja en el diagrama, no el tipo de componente: se renombra.
      f.querySelectorAll(":scope > dl > dt").forEach((dt) => { if (dt.textContent.trim() === "Tipo") dt.textContent = "Rol en el diagrama"; });
      const cab = cabecera(c, false, true);
      const mas = nodo('<details class="mf-mas"><summary>Qué hace este tipo de componente</summary><div class="mf-mas-c"></div></details>');
      const cuerpo = mas.querySelector(".mf-mas-c");
      haceDe(c.asig).forEach((h) => cuerpo.appendChild(nodo(`<p class="mf-hace">${esc(h)}</p>`)));
      formula(c, cuerpo);
      if (ancha()) mas.open = true;
      f.insertBefore(mas, f.firstChild);
      f.insertBefore(cab, f.firstChild);
      if (P.modo === "previa") { P.modo = null; P.ctx = null; P.cuerpo = null; }
      hablar();
    }
    if (custom && window.MutationObserver) {
      new MutationObserver(() => { const f = fichaAbierta(); if (f) inyectar(f); }).observe(custom, { childList: true, subtree: true });
      const f0 = fichaAbierta();
      if (f0) inyectar(f0);
    }

    /* ---------- fases, modo base y «Seguir un token» en la capa de insignias ---------- */
    const F = X.fases;
    const revelada = (k) => { const i = F.list.findIndex((f) => f.k === k); return i < 0 || F.all() || i <= F.cur(); };
    function porFase() {
      if (!fig) return;
      fig.querySelectorAll(":scope > .mf-capa > .mf-badge").forEach((b) => {
        const k = b.getAttribute("data-fase");
        const on = !k || revelada(k);
        b.classList.toggle("mf-rev", on);
        // Misma opacidad que la capa de su caja en el núcleo: 1 en la fase actual (o «Ver todo»), 0.32 en las anteriores, 0 en las que faltan.
        const i = k ? F.list.findIndex((f) => f.k === k) : -1;
        b.style.opacity = i < 0 || F.all() || i === F.cur() ? "" : i < F.cur() ? "0.32" : "0";
        if (b.classList.contains("mf-cont")) { b.setAttribute("tabindex", on ? "0" : "-1"); if (on) b.removeAttribute("aria-hidden"); else b.setAttribute("aria-hidden", "true"); }
      });
    }
    F.on(porFase);
    porFase();
    if (fig && window.MutationObserver) {
      // Seguir un token: la insignia de la caja encendida queda a pleno, como su caja.
      new MutationObserver((ms) => ms.forEach((m) => {
        const c = POR_G.get(m.target);
        if (c && c.badge) c.badge.classList.toggle("mf-on", m.target.classList.contains("ma-on"));
      })).observe(fig, { subtree: true, attributes: true, attributeFilter: ["class"] });
    }

    /* ================= en los zooms: ficha flotante ================= */
    const flot = nodo('<div class="mf-flot" role="dialog" aria-label="Tipo de componente" hidden></div>');
    document.body.appendChild(flot);
    const FL = { ctx: null, fija: false, tShow: 0, tHide: 0 };
    const ctxZoom = (n) => {
      if (!n || !n.closest) return null;
      const s = n.closest("svg.zoom-svg");
      if (!s) return null;
      const g = n.closest("g[data-caja]");
      return g ? POR_G.get(g) || null : null;
    };
    function flotCerrar() {
      if (!FL.ctx) return;
      FL.ctx.g.classList.remove("mf-activa");
      FL.ctx = null; FL.fija = false;
      flot.hidden = true; flot.textContent = "";
    }
    function flotAbrir(c, fija) {
      if (FL.ctx === c && FL.fija === fija) return;
      if (FL.ctx) FL.ctx.g.classList.remove("mf-activa");
      FL.ctx = c; FL.fija = fija;
      flot.textContent = "";
      flot.classList.toggle("mf-fija", fija);
      const card = tarjeta(c, { conNombre: true });
      if (fija) {
        const x = nodo('<button type="button" class="mf-cerrar" aria-label="Cerrar la ficha">×</button>');
        x.addEventListener("click", (e) => { e.stopPropagation(); const g = FL.ctx && FL.ctx.g; flotCerrar(); if (g) try { g.focus({ preventScroll: true }); } catch (er) { /* sin foco */ } });
        card.querySelector(".mf-cab").appendChild(x);
      }
      flot.appendChild(card);
      flot.hidden = false;
      c.g.classList.add("mf-activa");
      ubicar();
    }
    function ubicar() {
      const c = FL.ctx;
      if (!c) return;
      const r = (c.badge || c.g).getBoundingClientRect(), rb = c.g.getBoundingClientRect();
      if (!rb.width) { flotCerrar(); return; }
      const top0 = Math.min(r.top, rb.top), bot = rb.bottom;
      const w = flot.offsetWidth, h = flot.offsetHeight, vw = document.documentElement.clientWidth, vh = innerHeight;
      let left = rb.left + rb.width / 2 - w / 2;
      left = Math.max(8, Math.min(left, vw - w - 8));
      let top = bot + 8;
      if (top + h > vh - 8 && top0 - h - 8 > 8) top = top0 - h - 8;
      flot.style.left = `${Math.round(left + scrollX)}px`;
      flot.style.top = `${Math.round(top + scrollY)}px`;
    }
    document.addEventListener("pointerover", (e) => {
      if (e.pointerType !== "mouse" || !hayHover() || FL.fija) return;
      const c = ctxZoom(e.target);
      if (!c) return;
      clearTimeout(FL.tHide); clearTimeout(FL.tShow);
      FL.tShow = setTimeout(() => flotAbrir(c, false), 60);
    });
    document.addEventListener("pointerout", (e) => {
      if (e.pointerType !== "mouse" || FL.fija) return;
      const de = ctxZoom(e.target);
      if (!de || de === ctxZoom(e.relatedTarget)) return;
      clearTimeout(FL.tShow);
      FL.tHide = setTimeout(() => { if (!FL.fija) flotCerrar(); }, 120);
    });
    document.addEventListener("click", (e) => {
      if (flot.contains(e.target)) return;
      const c = ctxZoom(e.target);
      if (c) { e.stopPropagation(); if (FL.ctx === c && FL.fija) flotCerrar(); else flotAbrir(c, true); return; }
      if (FL.ctx) flotCerrar();
    });
    document.addEventListener("focusin", (e) => {
      const c = ctxZoom(e.target);
      if (!c || e.target !== c.g) { if (FL.ctx && !FL.fija && !flot.contains(e.target)) flotCerrar(); return; }
      let teclado = true;
      try { teclado = e.target.matches(":focus-visible"); } catch (x) { /* sin :focus-visible */ }
      if (teclado && !(FL.fija && FL.ctx === c)) flotAbrir(c, false);
    });
    document.addEventListener("focusout", (e) => {
      const c = ctxZoom(e.target);
      if (c && FL.ctx === c && !FL.fija && !flot.contains(e.relatedTarget)) setTimeout(() => { if (FL.ctx === c && !FL.fija && document.activeElement !== c.g) flotCerrar(); }, 0);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && FL.ctx) { const g = FL.ctx.g; const fija = FL.fija; flotCerrar(); if (fija) try { g.focus({ preventScroll: true }); } catch (er) { /* sin foco */ } return; }
      if (e.key !== "Enter" && e.key !== " ") return;
      const c = ctxZoom(e.target);
      if (!c || e.target !== c.g) return;
      e.preventDefault();
      if (FL.ctx === c && FL.fija) flotCerrar(); else flotAbrir(c, true);
    });
    addEventListener("resize", () => { if (FL.ctx) ubicar(); });
    addEventListener("scroll", () => { if (FL.ctx && !FL.fija) flotCerrar(); else if (FL.ctx) ubicar(); }, { passive: true });
    document.querySelectorAll(".plate").forEach((pl) => pl.addEventListener("scroll", () => { if (FL.ctx) ubicar(); }, { passive: true }));
    X.tabs.on(() => flotCerrar());

    /* ================= leyenda «Tipos de componente» e interruptor ================= */
    const root = document.documentElement;
    let mostrar = X.store.get("mf-iconos", true) !== false;
    root.classList.toggle("mf-sin-iconos", !mostrar);
    const barra = X.slot("recorrido-toolbar");
    if (barra) {
      // Tipos presentes en este blueprint, por categoría, con las variantes que aparecen.
      const usados = new Map();
      TODAS.forEach((c) => {
        const a = c.asig;
        if (!usados.has(a.tipo)) usados.set(a.tipo, { vars: new Set(), variante: a.variante, donde: new Set() });
        const u = usados.get(a.tipo);
        if (a.varNombre) u.vars.add(limpio(a.varNombre));
        u.donde.add(c.donde === "lamina" ? "lámina" : "zoom");
      });
      const cats = ORDEN_CAT.filter((k) => TIPOS.some((t) => t.cat === k && usados.has(t.id)));
      const raiz = nodo(`<div class="mf-leyenda" data-modulo="iconos">
        <button type="button" class="btn mf-ley-btn" aria-expanded="false" aria-controls="mf-ley-pop"><span class="mf-ley-mini" aria-hidden="true"></span>Tipos de componente</button>
        <div class="mf-ley-pop" id="mf-ley-pop" role="dialog" aria-label="Tipos de componente" hidden>
          <div class="mf-ley-cab"><strong>Tipos de componente</strong>
            <button type="button" class="btn mf-switch" aria-pressed="${mostrar}">Íconos en las cajas</button></div>
          <p class="mf-ley-nota">El dibujo dice el tipo. Tinta: aprende o decide; gris: solo calcula, sin pesos. Placa cuadrada: módulo compuesto, con otras cajas adentro. Pasá el mouse por una caja, o tocala, para ver su ficha.</p>
          <div class="mf-ley-grupos"></div>
        </div></div>`);
      const mini = raiz.querySelector(".mf-ley-mini");
      [...usados.keys()].slice(0, 3).forEach((t) => mini.appendChild(icono(t, usados.get(t).variante, "mf-ico-mini")));
      const grupos = raiz.querySelector(".mf-ley-grupos");
      cats.forEach((k) => {
        const sec = nodo(`<section class="mf-ley-cat"><h3><span class="mf-pastilla" style="background:${k === "modulo" ? PIZARRA : COLOR[k]}"></span>${esc(CATEGORIA[k])}</h3><ul></ul></section>`);
        const ul = sec.querySelector("ul");
        TIPOS.filter((t) => t.cat === k && usados.has(t.id)).forEach((t) => {
          const u = usados.get(t.id);
          const li = nodo(`<li data-mf-tipo="${esc(t.id)}"><span class="mf-ley-ico"></span><span><b>${esc(t.nombre)}</b>${u.vars.size ? ` <span class="mf-ley-var">${esc([...u.vars].join(" · "))}</span>` : ""}</span></li>`);
          li.querySelector(".mf-ley-ico").appendChild(icono(t.id, u.variante, "mf-ico-ley", true));
          ul.appendChild(li);
        });
        grupos.appendChild(sec);
      });
      barra.appendChild(raiz);
      // Leyenda fija de tipos, siempre visible bajo la lámina: un ícono y su nombre por cada tipo presente.
      const fija = nodo(`<div class="mf-ley-fija" role="group" aria-label="Tipos de componente"><span class="mf-ley-fija-t">Tipos</span><ul></ul></div>`);
      const fu = fija.querySelector("ul");
      ORDEN_CAT.forEach((k) => TIPOS.filter((t) => t.cat === k && usados.has(t.id)).forEach((t) => {
        const u = usados.get(t.id);
        const li = nodo(`<li data-mf-tipo="${esc(t.id)}"><span class="mf-ley-ico"></span><span>${esc(t.nombre)}</span></li>`);
        li.querySelector(".mf-ley-ico").appendChild(icono(t.id, u.variante, "mf-ico-ley", true));
        fu.appendChild(li);
      }));
      const abajo = X.slot("recorrido-below");
      if (abajo) {
        const ley = abajo.querySelector(".ma-leyenda");
        if (ley && ley.nextSibling) abajo.insertBefore(fija, ley.nextSibling); else if (ley) abajo.appendChild(fija); else abajo.insertBefore(fija, abajo.firstChild);
      }
      const btn = raiz.querySelector(".mf-ley-btn"), pop = raiz.querySelector(".mf-ley-pop"), sw = raiz.querySelector(".mf-switch");
      function ubicarPop() {
        pop.style.left = "0px";
        pop.classList.remove("mf-arriba");
        const vw = document.documentElement.clientWidth, rr = raiz.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
        const left = Math.max(8, Math.min(rr.left, vw - w - 8));
        pop.style.left = `${Math.round(left - rr.left)}px`;
        // Si abajo no entra y arriba hay más lugar, se abre hacia arriba.
        if (rr.bottom + h + 16 > innerHeight && rr.top - h - 16 > 0) pop.classList.add("mf-arriba");
      }
      function abrirPop(on) {
        pop.hidden = !on;
        btn.setAttribute("aria-expanded", String(on));
        if (on) ubicarPop();
      }
      btn.addEventListener("click", (e) => { e.stopPropagation(); abrirPop(pop.hidden); });
      sw.addEventListener("click", () => {
        mostrar = !mostrar;
        root.classList.toggle("mf-sin-iconos", !mostrar);
        sw.setAttribute("aria-pressed", String(mostrar));
        X.store.set("mf-iconos", mostrar);
      });
      document.addEventListener("click", (e) => { if (!pop.hidden && !raiz.contains(e.target)) abrirPop(false); });
      raiz.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pop.hidden) { e.stopPropagation(); abrirPop(false); btn.focus(); } });
      addEventListener("resize", () => { if (!pop.hidden) ubicarPop(); });
      X.tabs.on(() => abrirPop(false));
    }
  });
})();
