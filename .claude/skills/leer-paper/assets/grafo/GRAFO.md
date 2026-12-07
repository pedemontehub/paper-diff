# GRAFO: un solo formato para dibujar cualquier arquitectura

`grafo.js` dibuja un grafo de cómputo (GAN, VQ-VAE, ResNet, JEPA, Transformer, LeNet, RNN…) dentro de un `<svg>`.
Quien lee el paper escribe un JSON chico; el motor mide el texto, ubica todo, traza las aristas y arma la leyenda.
Este archivo es la referencia completa para escribir un grafo a mano.

```js
BPGrafo.render(svg, spec, opciones).then((r) => { … });   // r = { ancho, alto, nodos, aristas, grupos, motor, ms, avisos, … }
BPGrafo.validar(spec);                                     // { errores, avisos } sin dibujar
BPGrafo.mostrarFase(svg, "clave" | índice, "ocultar" | "atenuar");
```

## 1. Opciones de `render`

| opción | valores | por defecto |
|---|---|---|
| `notacion` | nombre en `BPGrafo.notaciones` o un objeto notación (§9) | `"tipada"` |
| `tema` | `"claro"`, `"oscuro"`, `"auto"` (sigue `prefers-color-scheme` y `data-theme` de la página) o `{ base: "oscuro", azul: "#…", … }` | `"claro"` |
| `motor` | `"auto"`: ELK si `window.ELK` existe y el grafo tiene hasta `maxNodosElk` nodos; `"elk"`: siempre ELK; `"propio"`: sin biblioteca | `"auto"` |
| `maxNodosElk` | con `"auto"`, más nodos que esto usa la disposición propia (ELK bloquea la página ~0.5 s con 150 nodos) | `100` |
| `topeElk` | ms que se espera a ELK antes de caer a la propia | `3000 + 5 × nodos` |
| `escala` | factor de tamaño. Se fija con atributos **y** con estilo (una regla CSS de la página no lo pisa). `null` deja solo el `viewBox` | `1` |
| `envolver` | `{ alto: 1100 }` (o `{ ancho }` en horizontal, o un número): si la tira es más larga, se corta en columnas donde la cruza una sola conexión; los cortes se unen con conectores con letra (A → A) | no envuelve |
| `anchoMax` | px disponibles. Un grafo horizontal más ancho se parte en filas; si ni así entra, se dibuja de abajo hacia arriba | sin límite |
| `titulo` | nombre accesible del SVG (`<title>` y `aria-label`) | «Diagrama del grafo de cómputo» |
| `leyenda` | `false` para no dibujarla | se dibuja |
| `espaciado`, `elk`, `margen` | separaciones (`sepNodo`, `sepCapa`, `airePunta`…; ver `OPC`), opciones extra de ELK, margen del lienzo | ver `grafo.js` |
| `silencio` | `true`: no escribe los avisos en la consola | `false` |

El resultado trae las cajas ya ubicadas (`nodos: [{ id, tipo, x, y, w, h, el }]`, `aristas: [{ de, a, estilo, puntos, etiqueta, … }]`,
`grupos`, `uniones`, `puentes`), `motor` (`"elk"` o `"propio"`), `direccion`, `columnas`, `ms` y `avisos`.
No lanza errores por contenido: lo raro se dibuja igual y queda en `avisos` (un tipo desconocido sale como `operacion` con un «?»).
Un spec sin nodos sí rechaza la promesa, y el SVG muestra un cartel en lugar del dibujo anterior.

## 2. El spec

```jsonc
{
  "direccion": "abajo-arriba",                 // por defecto (modelos); o "izquierda-derecha"
  "fases":   [ { "id": "base", "titulo": "Modelo base" }, … ],    // en orden; opcional (§7)
  "grupos":  [ { "id", "titulo", "padre"?, "repite"?, "pesos"?, "fase"?, "hasta"?, "nuevo"?, "nota"? } ],
  "nodos":   [ { "id", "tipo", "label", "sub"?, "forma"?, "params"?, "grupo"?, "fase"?, "hasta"?, "nuevo"?, "zoom"?, "nota"?,
                 "entrena"?, "descarta"?, "diferenciable"?, "pesos"?, "copias"?, "eje"?, "sentido"? } ],
  "aristas": [ { "de", "a", "estilo"?, "nombre"?, "label"?, "forma"?, "sentido"?, "fase"?, "hasta"?, "nuevo"?, "nota"? } ],
  "alinear": [ ["h1", "h2", "h3"], … ],        // filas de piezas a la misma altura (RNN desenrollada, ramas parejas)
  "leyenda": { "azul": "qué es lo azul", "magenta": "qué es lo magenta" }
}
```

### Texto

- Una lista de cadenas son renglones (`"label": ["\\frac{1}{M} Σ_i", "‖a − b‖_2^2"]`); si no, se parte por palabras.
- `_x`, `_{…}` subíndice; `^x`, `^{…}` superíndice; se anidan (`∇_{θ_d}`, `{m_j}_{j ∈ B_i}`, `e^{-x^2}`). `^⊤`, `^*` toman un símbolo.
- Macros: letras griegas, `\nabla \partial \sum \prod \odot \oplus \otimes \sim \to \in \le \ge \neq \infty \cdot \dots \top \E`,
  `\hat{s}`, `\bar{θ}` (raya encima), `\tilde{x}`, `\mathcal{L}`, `\mathbb{R}`, `\frac{1}{M}` (→ 1/M), `\sqrt{x}` (√ con raya),
  `\mathrm{…}`, `\text{…}`. No usa MathJax.
- Para escribir el carácter tal cual: `\_  \^  \{  \}  \\` (por ejemplo `"conv2\\_x"` en JSON).
- Lo que quede sin interpretar (`\foo`, una llave suelta) se dibuja tal cual **y** va a `avisos`; el banco de pruebas lo cuenta como defecto.
- Sub y superíndices van al 80 % del renglón (86 % más en el segundo nivel), nunca por debajo de 10 px a escala 1.

## 3. Tipos de nodo (alfabeto cerrado: 18)

Regla para que un tipo exista: cambia lo que el lector tiene que concluir sobre **parámetros**, **formas** o **azar**.
Cada tipo tiene silueta propia (se distingue en gris y a 75 %) y la mayoría un glifo a la izquierda del texto.
Borde: 1.5 px lo que aprende y los extremos del grafo; 1.25 px lo que no aprende; 2 px la pérdida; 1 px el tensor.

| tipo | silueta y glifo | qué es | cuándo usarlo |
|---|---|---|---|
| `entrada` | ficha redondeada con la base gruesa (el lado por donde arranca el flujo); glifo ● | dato que entra al grafo | no recibe aristas de datos |
| `tensor` | ficha gris de borde fino, sin glifo | dato o activación intermedia | ver la regla de §8 (cuándo un tensor es nodo) |
| `salida` | ficha de doble borde; glifo ◎ | resultado final | no tiene consumidores; si el grafo sigue, es `tensor` |
| `constante` | texto suelto, sin caja | hiperparámetro o valor fijo: `ε = .007`, `λ`, `β` | no recibe datos |
| `param` | cilindro | pesos aprendidos que se muestran aparte: codebook, token de máscara | un valor guardado, no una capa |
| `lineal` | rectángulo; glifo de red completa (cuatro puntos cruzados) | capa lineal o densa | lleva `forma` (`"2,048 → 8,192"`) |
| `conv` | rectángulo apilado (tres hojas); glifo de grilla con una celda llena | convolución | |
| `embedding` | tarjeta con la esquina cortada; glifo de tabla con una fila llena | tabla aprendida índice → vector | |
| `atencion` | rectángulo oscuro de esquinas amplias; glifo de abanico | operador de atención | |
| `norm` | romboide (barra inclinada) gris; glifo de campana | BatchNorm, LayerNorm, RMSNorm | |
| `modulo` | rectángulo con dos barras laterales; glifo de caja dentro de caja | subred opaca (encoder, G, FFN) | cuando hay un zoom o el paper no la detalla |
| `activacion` | cápsula; glifo de la curva (rampa ReLU, S sigmoide/tanh, escalón sign, según el label) | no linealidad sin parámetros | |
| `pool` | trapecio que se angosta; glifo de cuatro flechas hacia adentro | pooling o submuestreo | si tiene parámetros (LeNet S2), `params` lo dice |
| `elemento` | círculo con el símbolo vectorial (+, ×, ⊙, −) o texto corto (`max`) | operación elemento a elemento | texto largo → se vuelve cápsula y avisa: usá `operacion` |
| `concat` | cuadrado con ‖ | concatenación | |
| `muestreo` | cápsula de borde punteado; glifo de dado | **fuente** de azar: ruido `z ∼ p_z`, máscara, `B_1 … B_M` | no recibe datos: la operación que usa ese azar es `operacion` |
| `operacion` | rectángulo achaflanado (octógono) | cualquier otra operación con nombre: argmin, recortar, RBF, `∇_x` | el comodín |
| `perdida` | hexágono de borde grueso; glifo según `sentido`: ↓ minimizar, ↑ maximizar, ⇅ uno sube y otro baja | término de la función objetivo | |

Tipo interno (lo pone el motor): `conector`, círculo lleno con una letra, donde `envolver` cortó el grafo.
Alias que se aceptan con aviso: `suma` → `elemento "+"`, `stopgrad` → estilo `sin-gradiente`, `cuantizar` → `operacion` + `param`,
`hiperparametro` → `constante`, `fc` → `lineal`, `dato` → `tensor`.

### Campos y marcas de un nodo

| campo | dibujo | significa |
|---|---|---|
| `label`, `sub` | renglón principal; renglones chicos grises | nombre del paper; aclaración corta |
| `forma`, `params` | renglón en monoespaciada (`"256 → 64"` o lista `["B", "T", 2048]` → `B × T × 2048`) | forma del tensor; cantidad de parámetros |
| `nuevo: "azul" \| "magenta" \| true` | relleno suave y borde de 2.25 px del color; magenta suma una pestaña arriba a la izquierda (se distingue sin color) | lo que agrega el paper (colores de `estandar.md`) |
| `entrena: false \| "ema"` | candado a la derecha del texto | no se entrena por gradiente: fijo (θ del modelo atacado, RBF de LeNet) o media móvil (target encoder) |
| `descarta: true` | borde de guiones | se descarta al terminar de entrenar (expander de VICReg) |
| `diferenciable: false` | doble línea del lado por donde entran los datos | el gradiente no atraviesa la operación (argmin del VQ-VAE) |
| `pesos: "θ"` | píldora «≡ θ» dentro de la caja | todo lo que lleva la misma clave es la misma red; si dos piezas con la misma clave no tienen ya una arista entre ellas, el motor dibuja la línea doble entre vecinas |
| `copias: "k"` | baraja (dos copias asoman detrás) con la insignia «× k» | k copias en paralelo del mismo operador (las piezas de maxout) |
| `eje: "lote"` | etiqueta enmarcada «eje: lote» bajo el texto | eje sobre el que reduce u opera (normalizar en el lote, `v(Z)`) |
| `sentido: "min" \| "max" \| "minmax"` | glifo de la pérdida | quién la baja o la sube (`V(D, G)` es `minmax`) |
| `zoom: "id"` | lupa en la esquina superior derecha; el nodo es foco de teclado (Tab) | abre un zoom; lo recibe quien escucha `bpgrafo:nodo` |
| `nota` | no se dibuja: va al `<title>` | lo que el paper aclara y no entra en la caja |
| `fase`, `hasta` | ver §7 | |

## 4. Estilos de arista (8)

| estilo | dibujo | significa | se escribe |
|---|---|---|---|
| `normal` | línea llena, punta llena | el dato fluye hacia adelante | de quien produce a quien consume |
| `residual` | línea gris, punta **hueca** (se distingue sin color) | atajo o conexión residual | ídem |
| `sin-gradiente` | línea gris con dos rayitas que la cortan (nunca bajo una píldora) | stop-gradient: el dato pasa, el gradiente no vuelve | ídem |
| `retardo` | línea con un cuadradito lleno | el valor llega un paso de tiempo después (RNN) | ídem; si cierra un ciclo, se dibuja como realimentación: sale por arriba del origen, rodea y entra por abajo del destino |
| `gradiente` | guiones, punta abierta | camino de vuelta del gradiente **a lo largo o alrededor** de aristas dibujadas (straight-through, el gradiente de G que atraviesa D) | en el sentido en que viaja el gradiente; se ubica al revés y no desordena el flujo |
| `actualiza` | raya-punto, punta doble; píldora «↑ maximiza» / «↓ minimiza» | este objetivo entrena estos parámetros (quién optimiza qué) | del objetivo (`perdida`) al módulo o `param`; `sentido: "min" \| "max"` |
| `ema` | puntos, anillo en el origen, punta llena | los pesos del destino son la media móvil de los del origen | de la fuente de pesos al que copia; une nodos **o grupos** |
| `pesos-compartidos` | línea doble sin punta | las dos piezas son la misma red | une nodos **o grupos** |

`ema` y `pesos-compartidos` son lazos: no cuentan para las capas y piden que sus dos extremos queden a la misma altura.
Su píldora va sobre la línea solo si quedan 28 px visibles a cada lado; si no, al costado.

Campos de una arista: `nombre` (variable, en cursiva: `z_{ij}`), `label` (texto libre), `forma` (forma del tensor, monoespaciada).
Los tres van en una píldora sobre la línea. `nota` va al `<title>`. `nuevo` colorea la arista.
Una arista de `de` a sí mismo (`h → h`) se dibuja como un arco que rodea el nodo.

## 5. Grupos

- `padre`: los grupos se anidan sin límite (etapa → bloque → subcapa). Un grupo vacío no se dibuja (aviso).
- `repite: "× 16"` o `{ n: "M", modo: "serie" | "paralelo" }`. **Serie** (ResNet × 3, Transformer × 16): insignia «× N».
  **Paralelo** (predictor de I-JEPA aplicado M veces, m unidades maxout): baraja detrás del grupo más la insignia.
- `pesos: "θ"`: marca «≡ θ» junto al título; un lazo `pesos-compartidos` o `ema` puede unir dos grupos (`"de": "A", "a": "B"`).
- `nuevo` colorea el borde y el fondo. El título va arriba a la izquierda, en el hueco que ninguna arista cruza.
- Las aristas de un mismo origen que entran a un grupo cruzan el borde una vez y se separan adentro: lo que se repite incluye la bifurcación.

## 6. Cómo se ubica todo (para escribir sin sorpresas)

1. **Capas.** Cada nodo va una capa después de su entrada más lejana. `gradiente` y `actualiza` se dan vuelta para ubicar; los lazos no cuentan.
2. **Misma altura.** Los extremos de un lazo y los vecinos de una fila de `alinear` quedan en la misma capa.
3. **Fuentes sueltas.** Un `param`, un ruido o una constante que solo alimenta a un nodo lejano sube hasta quedar justo antes de él.
4. **Orden.** Lo que el spec escribe primero queda a la izquierda (arriba, en horizontal), salvo que cambiarlo quite cruces.
5. **Camino principal recto.** Manda la arista `normal` entre capas contiguas; atajos y gradientes ceden.
6. **Entradas.** En un nodo redondo la entrada principal llega de frente y el atajo de costado. Las entradas de frente se
   reparten a 11 px o más; si no entran, convergen en un tronco con una sola punta.
7. **Mismo origen, un solo tronco.** Las aristas de un nodo comparten línea hasta que se separan (punto lleno), y el punto
   queda a 22 px o más de la punta siguiente.
8. **Grupos.** Cada grupo se ubica por dentro y después es una caja: un nodo de afuera no queda a la altura de uno de adentro.

Las dos disposiciones comparten los pasos 1 a 4: con ELK, capas y orden salen de la propia y ELK hace coordenadas y ruteo.
Si ELK falla, tarda más de `topeElk` o devuelve un resultado incompleto, se usa la propia y queda en `avisos`.

## 7. Fases

- `fase` (en nodos, aristas y grupos): primera fase en que se ve. Sin fase, un nodo toma la de su grupo o la primera; una
  arista, la más tardía de sus extremos; un grupo, la más temprana de lo que contiene.
- `hasta`: última fase en que se ve. Sirve para **reemplazar** algo (una arista provisional, la variante A de un atajo que en
  la fase siguiente pasa a ser B, la vista de entrenamiento frente a la de inferencia).
- **Puentes.** Si en una fase falta una pieza intermedia (todavía no apareció o ya se fue), sus vecinos visibles se unen con
  una línea punteada gris provisional; así el grafo temprano nunca queda cortado. No hace falta escribirlos.
- La leyenda muestra solo los renglones de lo que se ve en la fase y se reacomoda sin huecos.
- `mostrarFase(svg, f)` oculta lo demás (`aria-hidden`, fuera del orden de Tab); con `"atenuar"`, lo apaga.
  Sin llamarla, el SVG muestra la última fase.
- La disposición es la del grafo completo: en una fase temprana quedan huecos donde va a aparecer lo que falta.

## 8. Reglas para escribir (hacer / no hacer)

Hacer:
- Una variable es nodo `tensor` cuando el paper la nombra **y** tiene dos o más consumidores o alimenta una pérdida
  (`z_e(x)`, `s_y`, `Z`). Si no, va como `nombre` en la arista (`z_{ij}` en maxout, `Y^A` en Barlow Twins).
- El azar es una fuente: `muestreo` sin entradas (`B_1 … B_M`); quien lo usa es una `operacion` (`recortar`) con dos entradas.
- `gradiente` solo para el gradiente que vuelve por un camino dibujado o lo rodea; quién optimiza qué es `actualiza`;
  que una operación no deja pasar el gradiente es `diferenciable: false`; que un dato no lo devuelve es `sin-gradiente`.
- «Gradiente respecto de x» como valor que sigue hacia adelante (FGSM) es una `operacion` `∇_x` con entradas `J` y `x`.
- Hiperparámetros con `constante`. Pesos que no entrena el gradiente, con `entrena`.
- Repetición: en serie con `repite`; en paralelo con `repite: { modo: "paralelo" }` o `copias` en un nodo. Nunca un nodo falso «⋯».
- Lo que el paper aclara y no entra va en `nota`, con página. Los números, tal cual el paper.
- Lo nuevo del paper con `nuevo`; si hay dos acentos, `leyenda: { azul, magenta }` dice qué es cada uno.

No hacer:
- Nombrar un operador con el nombre de su salida (un `lineal` que dice `z_{i1}`): el operador lleva su nombre, la salida va en la arista.
- Usar `salida` en medio del grafo, ni `entrada` para algo que recibe datos.
- Dibujar el gradiente de G directo desde la pérdida: va a través de D, arista por arista.
- Etiquetar dos ramas con parámetros distintos (`f′_{θ′}`) y a la vez atarlas con `pesos-compartidos`: o son la misma red o no.
- Muchas aristas `actualiza` sobre un grafo ya cargado (en VQ-VAE dejaban 9 cruces): mejor `nota`, o un zoom aparte.
- Guiones bajos literales sin escapar (`conv2_x` se lee como subíndice): `conv2\_x`.

## 9. Ejemplo completo: VQ-VAE (van den Oord et al., 2017, Fig. 1 y ec. 1–3)

| en el paper | en el spec |
|---|---|
| encoder y decoder CNN que el diagrama no detalla | `modulo` |
| `z_e(x)`, `z_q(x) = e_k`, `p(x \| z_q(x))` | `tensor` (alimentan pérdidas o tienen dos consumidores) |
| espacio de embeddings `e ∈ ℝ^{K×D}` | `param` |
| `k = argmin_j ‖z_e(x) − e_j‖_2`, «no real gradient defined for equation 2» (p. 3) | `operacion` con `diferenciable: false`; su salida, `sin-gradiente` |
| «copy gradients from decoder input z_q(x) to encoder output z_e(x)» | arista `gradiente` de `zq` a `ze` |
| `‖sg[z_e(x)] − e‖²` | `perdida` que recibe `ze` con `sin-gradiente` y `e` normal |
| `β‖z_e(x) − sg[e]‖²` | `perdida` que recibe `ze` normal y `e` con `sin-gradiente` |
| `log p(x \| z_q(x))` | `perdida` que recibe la distribución y la `x` que puntúa |

```json
{
  "direccion": "abajo-arriba",
  "leyenda": { "azul": "lo nuevo: cuello de botella discreto", "magenta": "lo nuevo: gradiente directo (straight-through)" },
  "fases": [
    { "id": "auto", "titulo": "Autoencoder" }, { "id": "cuant", "titulo": "Cuello de botella discreto" },
    { "id": "st", "titulo": "Gradiente directo" }, { "id": "perdida", "titulo": "Los tres términos de la pérdida" }
  ],
  "grupos": [ { "id": "vq", "titulo": "Cuantización vectorial", "fase": "cuant", "nuevo": "azul" } ],
  "nodos": [
    { "id": "x",    "tipo": "entrada",   "label": "x", "fase": "auto" },
    { "id": "enc",  "tipo": "modulo",    "label": "Encoder", "sub": "CNN", "fase": "auto" },
    { "id": "ze",   "tipo": "tensor",    "label": "z_e(x)", "fase": "auto" },
    { "id": "e",    "tipo": "param",     "label": "e ∈ ℝ^{K×D}", "sub": "codebook", "grupo": "vq" },
    { "id": "q",    "tipo": "operacion", "label": "vecino más cercano", "sub": "k = argmin_j ‖z_e(x) − e_j‖_2",
      "grupo": "vq", "nuevo": "azul", "diferenciable": false },
    { "id": "zq",   "tipo": "tensor",    "label": "z_q(x) = e_k", "grupo": "vq" },
    { "id": "dec",  "tipo": "modulo",    "label": "Decoder", "sub": "CNN", "fase": "auto" },
    { "id": "xr",   "tipo": "tensor",    "label": "p(x | z_q(x))", "sub": "distribución sobre x", "fase": "auto" },
    { "id": "lrec", "tipo": "perdida",   "label": "log p(x | z_q(x))", "sub": "reconstrucción", "fase": "perdida",
      "nota": "La ec. (3) escribe este término sin signo menos (p. 4)." },
    { "id": "lvq",  "tipo": "perdida",   "label": "‖sg[z_e(x)] − e‖_2^2", "sub": "VQ: acerca el codebook al encoder", "fase": "perdida" },
    { "id": "lcom", "tipo": "perdida",   "label": "β ‖z_e(x) − sg[e]‖_2^2", "sub": "compromiso, β = 0.25", "fase": "perdida" },
    { "id": "sum",  "tipo": "elemento",  "label": "+", "fase": "perdida" },
    { "id": "L",    "tipo": "perdida",   "label": "L", "sub": "ec. (3)", "fase": "perdida" }
  ],
  "aristas": [
    { "de": "x", "a": "enc" }, { "de": "enc", "a": "ze" }, { "de": "ze", "a": "q" }, { "de": "e", "a": "q" },
    { "de": "q", "a": "zq", "estilo": "sin-gradiente" }, { "de": "zq", "a": "dec" }, { "de": "dec", "a": "xr" },
    { "de": "zq", "a": "ze", "estilo": "gradiente", "label": "∇_z L se copia", "fase": "st", "nuevo": "magenta" },
    { "de": "xr", "a": "lrec" }, { "de": "x", "a": "lrec" },
    { "de": "ze", "a": "lvq", "estilo": "sin-gradiente" }, { "de": "e", "a": "lvq", "label": "e_k" },
    { "de": "ze", "a": "lcom" }, { "de": "e", "a": "lcom", "estilo": "sin-gradiente", "label": "e_k" },
    { "de": "lvq", "a": "sum" }, { "de": "lcom", "a": "sum" }, { "de": "lrec", "a": "sum" }, { "de": "sum", "a": "L" }
  ]
}
```

Leído con las reglas de la figura: el gradiente de la reconstrucción llega a `z_q`, no atraviesa el argmin (doble línea y
rayitas), y vuelve al encoder solo por la flecha magenta. El codebook solo recibe gradiente del término VQ
(la única arista sin rayitas que sale de `e`), como dice el paper («the embeddings are optimised by the middle loss term», p. 4).
En la fase 1 el cuantizador todavía no está: el motor une `z_e(x)` con el Decoder con un puente provisional.
Es `fixtures/vqvae.json` (con `fuente` y `nota` completas).

## 10. La notación es un enchufe

Lo que dibuja el motor sale de un objeto notación. `BPGrafo.definirNotacion("mia", "tipada", cambios)` crea una a partir de
otra: lo que no se pisa se hereda.

```js
{
  transformar(spec, { TIPOS, ESTILOS }) → spec,      // opcional: reescribe el grafo antes de medir (fundir operador y salida…)
  nodo(tipo) → { nombre, desc, contorno, lateral?, medir(n, ctx) → { w, h, … }, dibujar(g, n, caja, ctx, medida),
                 muestra(g, caja, ctx, primerNodo), sombra?(g, n, caja, ctx, medida) },
  arista(estilo, A) → { nombre, desc, color, ancho, guion, punta, marca, doble, sentido, orden,
                        dibujar?(g, puntos, A, { color, ctx, util, camino, pildora }) },   // A = la arista (forma, formaLista, label…)
  grupo:    { margen, medir(G, ctx), dibujar(g, G, caja, ctx, pos), sobre? },
  etiqueta: { medir(A, ctx), dibujar(g, A, caja, ctx, medida) },
  camino(puntos, radio) → "d",  union(g, punto, color),  foco(g, caja),  insignia(g, "zoom"|"copias"|"desconocido", n, caja),
  leyenda:  { textos de renglones fijos…, items?(M, ctx) → [{ w, texto, pinta(g, caja) }] },
  espaciado: { sepNodo, sepCapa, … },  fuentes: { label: { px, peso, fam }, … }
}
```

- `medir` decide el tamaño de cada nodo; la disposición usa esas medidas.
- `contorno` (`"rect"`, `"circulo"`, `"capsula"`, `"hex"`) dice dónde termina la silueta para que la punta la toque.
- `sentido` de un estilo: `"atras"` (se ubica al revés) o `"lazo"` (no entra en las capas).
- `arista(estilo, A)` recibe la arista: una notación puede dar ancho por `forma` (Sankey, «la arista engorda»), color por línea
  (mapa de metro) o dibujarla entera con `dibujar`. `forma` puede ser una lista (`["B", "T", 2048]`) y llega como `A.formaLista`.
- `harness.html` trae `cajas`, una notación mínima. Probado también: una con `transformar` y grosor por `forma`.

Tamaños de letra de `tipada` (tabla `FU`, px a escala 1): label 16, sub 13.5, forma 13, píldora 13, rótulo 13.5, grupo 14,
insignia 13.5, leyenda 13.5, marca 12.5. Alto de renglón 20 / 17 / 17 (+3 px si el renglón lleva sub o superíndices).

## 11. Interacción y accesibilidad

- Nodo: `<g class="bpg-nodo" data-id data-tipo data-fase-n …>` con `<title>`. Clic emite `bpgrafo:nodo` (burbujea) con
  `{ id, tipo, zoom, spec }`. Solo los nodos con `zoom` son foco de teclado (`tabindex=0`, `role=button`, Enter y Espacio,
  cursor de mano); su `<title>` termina en «· abre zoom». El anillo de foco es tinta con halo de fondo.
- El SVG es `role=group` con nombre; la leyenda es `role=img` con la lista de sus renglones; cada píldora tiene `<title>`.

## 12. Fixtures y banco de pruebas

`fixtures/*.json`, cada uno con `fuente` (página y figura): `swiglu`, `transformer-prenorm`, `resnet-bottleneck`,
`resnet34` (agrupado, atajos opción A), `resnet34-desenrollada` (124 nodos), `resnet50-desenrollada` (173 nodos, opción B),
`gan`, `vqvae`, `vicreg`, `barlow`, `fgsm`, `ijepa`, `maxout`, `lenet5`. Los de ResNet salen de `fixtures/generar-resnet.js`.

```bash
cd assets/grafo && python3 -m http.server 8000            # http://localhost:8000/harness.html (no funciona desde file://)
CDN_CACHE=<carpeta con elk.bundled.min.js> node harness-capturas.js <salida> [fixtures|todos] [elk|propio|ambos] [notacion] [tema]
```

La revisión (`window.__informe`) cuenta como defecto: texto encimado o fuera de su caja, texto sin interpretar, cosas fuera
del lienzo, cajas encimadas, nodos fuera de su grupo, aristas sobre una caja, una píldora ajena o un título, puntas al mismo
nodo a menos de 11 px, bifurcación a menos de 17 px de una punta, lazo con menos de 28 px visibles a cada lado de su píldora
y marca de stop-gradient bajo una píldora. Informa además cruces y escalones cortos. La letra mínima cuenta los `<tspan>`.

## 13. Límites

- Un nodo de afuera no queda a la altura de uno de adentro de un grupo: el grupo ocupa una capa de su padre.
- Las fases usan la disposición del grafo final: en las primeras quedan huecos.
- Un grafo desenrollado es una tira alta (ResNet-50: ~12 500 px); `envolver` la parte en columnas, pero no colapsa bloques iguales.
- Con ELK, el borde de un grupo no siempre queda centrado bajo lo que alimenta; un título puede acortarse (aviso).
- Muchas realimentaciones o lazos en un grafo denso pueden dejar puntas encimadas (lo marca la revisión).
- El texto se mide con canvas: si la página cambia la fuente después de dibujar, hay que volver a llamar a `render`.
- Acentos sobre letras sin forma precompuesta (`\hat`, `\tilde`) dependen de la fuente; `\bar` se dibuja con una raya.
