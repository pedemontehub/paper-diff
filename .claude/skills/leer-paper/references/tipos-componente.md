# Tipos de componente

Cada caja de un diagrama del blueprint (la lámina, los zooms y las tuberías) puede llevar un **tipo**: un ícono en una insignia
arriba a la izquierda de la caja, a caballo del borde, que dice qué clase de componente es. El rótulo de la caja no cambia.
Lo implementa el módulo `assets/modulos-iconos/f-iconos.js` (prefijo CSS `mf-`). Este documento fija los tipos, las reglas
con que se infieren y los dos campos explícitos, para que el estándar los adopte.

## Cómo se lee una insignia

- **El dibujo dice el tipo.** Los subtipos (variantes) comparten el ícono de su tipo: ReLU, SiLU y GELU son todos «Activación»;
  dos bloques transformer distintos son los dos «Bloque».
- **El tono, con la paleta de la marca:** tinta `#171717` para lo que aprende o decide; gris `#777777` para el cálculo sin pesos.
  El gris es exactamente la categoría «Cálculo sin pesos»: un tono, una regla. Por eso la normalización va en tinta (aprende una
  ganancia por dimensión) y la posición fija (sin-cos, RoPE) va en gris.
- **La forma:** los módulos compuestos (tienen otras cajas adentro) van en una placa cuadrada de esquinas redondeadas; todo lo
  demás va en un disco. Glifo blanco y filete blanco alrededor, para separarla de cualquier fondo.
- **Los colores de «lo nuevo del paper» quedan reservados**: ningún ícono los usa. La esquina superior derecha de una caja es de
  la marca de zoom: la insignia no la toca.
- **Sin letras.** Cada ícono es un dibujo (familia «Sólido de color», n = 2 en `assets/iconos/iconos-d2.js`).
- **Tamaño:** 38 unidades del diagrama, unos 20 px con la escala de escritorio (66rem para 1500 unidades) y unos 18 px en un
  teléfono de 390 px.
- **Lugar:** a caballo del borde superior, pegada a la esquina izquierda. Si ahí pisa el rótulo, otra caja, una línea, una punta
  de flecha, la marca de zoom u otra insignia, prueba en orden: un poco más arriba, sobre la esquina, inscripta adentro de la caja
  y, si arriba no hay lugar (una fila de cajas pegada encima), a caballo del borde inferior. Los rótulos se miden (`getBBox`)
  cuando el diagrama se ve; con la pestaña oculta se estiman y se vuelven a ubicar al mostrarse.
- El «+» de la suma residual ya se dibuja como el glifo de la suma: lleva tipo (ficha, leyenda) pero no insignia, igual que en la
  galería aprobada.

## Categorías y tipos

| Categoría | Tono | Tipo (`clase`) | Nombre | Qué es (una línea, sin cifras) |
|---|---|---|---|---|
| Módulo compuesto | tinta, placa | `encoder` | Encoder | Convierte la entrada en una representación (un vector por posición o uno por secuencia) que usan otras partes del modelo. |
| | | `decoder` | Decoder | Genera la salida de a un paso: cada posición solo mira a las anteriores (máscara causal). |
| | | `bloque` | Bloque | Grupo de capas con la misma estructura que se repite, cada copia con sus propios pesos. |
| | | `predictor` | Predictor | Estima la representación de lo que no ve a partir de la de lo que ve. |
| | | `mlp` | Feed forward | Capas lineales con una activación en el medio, por posición. |
| Capa con pesos | tinta | `embedding` | Embedding | Cambia cada id discreto (un token, por ejemplo) por su fila en una tabla aprendida. |
| | | `lineal` | Lineal | Multiplica por una matriz de pesos (y suma un sesgo). |
| | | `conv` | Convolución | Desliza un núcleo chico de pesos sobre la entrada. |
| Mezcla de posiciones | tinta | `atencion` | Atención | Cada posición combina las otras con pesos según cuánto se parecen. |
| No linealidad | tinta | `activacion` | Activación | Función no lineal número por número (variantes `relu`, `silu`, `gelu`, `tanh`, `sigmoide`; ReLU, SiLU y GELU tienen su propia curva dentro del mismo ícono). |
| | | `softmax` | Softmax | Puntajes → probabilidades positivas que suman uno. |
| Normalización | tinta | `norma` | Normalización | Reescala cada vector para estabilizar su magnitud; suele tener una ganancia aprendida por dimensión. |
| Cálculo sin pesos | gris | `suma` | Suma residual | Suma el camino directo y la salida de la rama. |
| | | `producto` | Producto | Multiplica dos tensores valor por valor. |
| | | `concat` | Concatenación | Pega tensores uno al lado del otro. |
| | | `pooling` | Pooling | Resume varios valores en uno. |
| | | `posicion` | Posición | Información de posición con una función fija, sin pesos: suma un patrón (sin-cos) o rota (RoPE). |
| | | `operacion` | Operación elemental | Cálculo sin pesos: un cuadrado, una raíz, un promedio, una división. |
| | | `reshape` | Cambio de forma | Reordena los mismos números en otra forma (flatten). |
| | | `tokenizador` | Tokenizador | Corta el texto en tokens con su id. |
| Selección y azar | tinta | `mascara` | Máscara | Decide qué posiciones se ven y cuáles se tapan. |
| | | `muestreo` | Muestreo | Saca un valor al azar o elige uno según una distribución. |
| | | `cuantizacion` | Cuantización | Redondea al nivel más cercano. |
| Entrenamiento | tinta | `perdida` | Pérdida | Mide el error que el entrenamiento achica. |
| | | `stopgrad` | Stop-gradient | Deja pasar el valor y corta el gradiente. |
| | | `ema` | EMA | Copia que sigue con retraso los pesos del modelo. |
| Sistema de agente | tinta | `llm` | Modelo de lenguaje | Un LLM como componente: recibe un prompt y devuelve texto o una salida con estructura (globo de diálogo). |
| | | `herramienta` | Herramienta | Función externa que el sistema llama (llave). |
| | | `interprete` | Intérprete | Ejecuta código y controla qué se llama con qué datos (indicador de terminal). |
| | | `politica` | Política | Regla que permite o bloquea una acción (escudo). |
| | | `datos` | Datos o memoria | Lo que el sistema guarda o lee: variable, memoria, documento, mensaje (cilindro). |
| | | `entrada` | Entrada o usuario | Lo que entra desde afuera, por ejemplo la consulta del usuario (flecha que entra). |

Los 23 tipos de la familia aprobada (`assets/iconos/base.js`, `TIPOS`) conservan su dibujo. Cambian dos agrupaciones: «Combinación»
y el nuevo «Cálculo fijo» se unen en «Cálculo sin pesos», y `posicion` pasa de «Capa con pesos» a «Cálculo sin pesos», porque
sin-cos y RoPE son funciones fijas. Una tabla de posiciones aprendida (la 1D de ViT, la de GPT-2) es `embedding`, variante
`posicion`. «Sistema de agente» se agrega con seis tipos dibujados con la misma mano (formas llenas, un solo grosor de trazo, lo
secundario por tono).

Algunos subtipos agregan una oración a la del tipo (en la ficha, debajo de la del tipo): `encoder:bidireccional` (la atención no
tiene máscara: cada posición mira a todas), `encoder:ema` (no se entrena por gradiente; sigue con retraso al encoder entrenado),
`lineal:ganancia` (una matriz diagonal: un peso por dimensión), `lineal:patch`, `embedding:posicion`, `llm:privilegiado`,
`llm:cuarentena` (el patrón de dos LLM), `datos:no-confiable` y `datos:etiquetado` (valor con capacidades que revisan las
políticas).

## Campos explícitos: `clase` y `variante`

Opcionales. Un campo explícito siempre gana a la inferencia.

```jsonc
"modelo": {
  "clase": "decoder", "variante": "…",                 // el contenedor del modelo
  "bloque_clase": "bloque", "bloque_variante": "…",    // el bloque repetido
  "subcapas": [{ "norm": "RMSNorm 1", "op": "…", "clase": "atencion", "variante": "gqa-causal",
                 "clase_norm": "norma", "variante_norm": "rmsnorm" }],
  "clases": { "Linear output layer": "lineal:salida" }  // cajas sin objeto propio (arriba, abajo): "tipo" o "tipo:variante"
},
"piezas": [{ "id": "pred", "label": "…", "clase": "predictor", "variante": "…" }],
"entradas": [{ "partes": [{ "t": "…", "clase": "mascara" }] }],
"tuberia": { "carriles": [{ "etapas": [{ "id": "pllm", "label": "P-LLM", "clase": "llm", "variante": "privilegiado" }] }],
             "clases": { "rótulo de una etapa": "tipo:variante" } },
// componente o zoom: el tipo de la caja (o cajas) que explica (su «de»)
"clase": "norma", "variante": "rmsnorm"
```

- `clase` es un id de la tabla de arriba. El `clase` que ya usan las subcapas para el dibujo (`"atencion"`, `"ffn"`) se lee como
  `atencion` y `mlp`.
- `variante` es un id libre (de preferencia, los de la tabla de variantes de abajo); si no está en la tabla, se muestra tal cual.
  Una variante explícita no se completa ni se corrige con las reglas de abajo.
- Un zoom que se dibuja como diagrama también puede traer `clases` (rótulo → `"tipo:variante"`) para las cajas de su propio dibujo.

## Inferencia (cuando no hay campo explícito)

**Blueprint de agente.** Los tipos de «Sistema de agente» (`llm`, `herramienta`, `interprete`, `politica`, `datos`, `entrada`)
solo se infieren cuando la lámina del blueprint es una tubería sin modelo (`tuberia` sin `modelo`). En un blueprint de modelo,
«Query projection», «Input tokens», «x», «logits» o «Policy network» no son eso, y el texto de entrada o el clip de video quedan
sin tipo, como los demás tensores. Con un campo explícito, cualquier tipo vale en cualquier blueprint.

Orden de decisión para cada caja:

1. Campo `clase` de la etapa, la pieza, la parte de la entrada o la subcapa (`clase_norm` para la normalización de la subcapa);
   el mapa `clases` del diagrama; el campo `clase` del zoom que explica la caja.
2. Estructura: el círculo «+» de la residual es `suma`; una caja que es una de las `perdidas` del blueprint es `perdida`; la caja
   `norm` de una subcapa es `norma`. En un blueprint de agente, además: una etapa cuya nota dice «herramienta» es `herramienta`;
   una etapa con rótulo de variable suelta y nota «dato…» es `datos`.
3. Rótulo, con la tabla de reglas (sobre el rótulo sin tildes y en minúsculas; gana la primera que coincide; «agente» = solo en
   blueprints de agente):

| Regla (expresión) | Tipo |
|---|---|
| `^«+»`, `+` solo, «suma residual», «residual add / connection», «conexión residual», «residual» solo | `suma` |
| «pérdida», «loss», «entropía cruzada» | `perdida` |
| «stop-grad» | `stopgrad` |
| `Pred(`…, «predictor» | `predictor` |
| «attention mask», «máscara de atención» | `mascara` |
| «attention», «atención», «attn», empieza con QKᵀ, «dot-product» | `atencion` (antes que encoder y decoder: «Encoder-decoder attention» es atención, variante cross) |
| «decoder» | `decoder` |
| «encoder», `Enc(`… | `encoder` |
| empieza con «EMA», «EMA update», «media móvil exponencial» | `ema` (un encoder EMA es `encoder`, variante `ema`) |
| agente: «P-LLM», «Q-LLM», «LLM», «language model», «modelo de lenguaje» | `llm` |
| agente: «intérprete», «interpreter», «ejecución de código» | `interprete` |
| agente: «política», «policy», «guardrail» | `politica` |
| agente: «salida de herramienta», «capacidades», «dato(s)», «memoria», «base de datos» | `datos` |
| agente: «herramienta», «tool», o empieza con leer, reenviar, enviar, buscar, llamar, send | `herramienta` |
| «tokeniz…» | `tokenizador` |
| «feed forward», «FFN», «MLP», «SwiGLU» | `mlp` |
| posición aprendida («learned position…», «posición aprendida») | `embedding` (variante `posicion`) |
| «RoPE», «rotary», «position», «posición», «pos. embedding», «sin-cos» | `posicion` |
| «patch embedding», «patchify», «unembedding», «LM head», termina en «head» | `lineal` |
| «embedding», «lookup» | `embedding` |
| «conv…» | `conv` |
| «softmax» | `softmax` |
| agente: «consulta», «usuario», «user», «query» solo, «texto de entrada», empieza con «clip», «input» o «entrada» | `entrada` |
| «máscara», «mask» | `mascara` |
| «ReLU», «SiLU», «Swish», «GELU», «tanh», «sigmoid», «activation», «activación» | `activacion` |
| «RMSNorm», «LayerNorm», «BatchNorm», «GroupNorm», «normaliz…» | `norma` |
| «concaten…», «concat» | `concat` |
| «ganancia», «gain» | `lineal` (variante `ganancia`: pesos por dimensión) |
| «linear», «lineal», «proyección», «projection», «clasificador», «capa de salida», «output layer» | `lineal` |
| empieza con «×», «producto», «elemento a elemento», «Hadamard», «⊗» | `producto` |
| «cuadrado», «raíz», «sqrt», empieza con «dividir», «división» | `operacion` |
| «flatten», «reshape», «aplanar», «transpose» | `reshape` |
| «pool…» | `pooling` |
| «al azar», «random», «muestreo», «sorteo», «sample», «próximo token», «argmax» | `muestreo` |
| «cuantiz…», «quantiz…» | `cuantizacion` |
| agente: una etapa con una variable suelta del código (`email`, `date`) | `datos` (variante `variable`) |

4. Título del zoom que explica la caja, con la misma tabla (así «región y (M tokens)…», que abre el zoom «Máscara multi-block
   3D», queda como `mascara`).
5. Si nada decide: **sin tipo, sin insignia**. No se adivina. Quedan sin tipo, por ejemplo, los tensores y valores
   («x (dimensión 2,048)», «Salida [N×d]», «8 × 14 × 14 × d», «Texto de entrada», «clip de 16 frames…»), los rótulos de
   configuración («aspect ratio en (0.75, 1.5)») y los pasos que no son un componente («Cada K y V sirve a 4 Q»).

Las partes de las filas de entrada (los trozos de texto o de clip debajo de la lámina) son datos, no componentes: solo llevan
tipo por un campo explícito o por el título del zoom que las explica (pasos 1 y 4).

**Contenedores.** El rectángulo gris del modelo lleva `decoder` (subtipo «Transformer solo decoder») si la atención de alguna
subcapa es causal o enmascarada («masked», «causal» en el rótulo) y `encoder` (subtipo «Transformer encoder (bidireccional)») si
hay atención sin máscara; si no hay atención, decide el nombre del modelo. El rectángulo rosa del bloque repetido lleva `bloque`
(subtipo «Transformer pre-norm» cuando cada subcapa tiene su normalización antes y hay atención). Las tuberías no tienen
contenedores con tipo (los carriles son flujos).

### Variantes inferidas

Se buscan en el rótulo, en el título y subtítulo del zoom de la caja, en la nota de la etapa, en el `enganche` de la pieza y,
para las subcapas del bloque, en `modelo.ref` (así la «MLP» de V-JEPA es «MLP con GELU»). Un subtipo que solo repetiría el nombre
del tipo no se nombra («Suma residual · Residual», «Bloque · Bloque transformer»).

| Tipo | Variantes (id → nombre) |
|---|---|
| `norma` | `rmsnorm` → RMSNorm · `layernorm` → LayerNorm |
| `activacion` | `relu` → ReLU · `silu` → SiLU · `gelu` → GELU · `tanh` → tanh · `sigmoide` → Sigmoide |
| `mlp` | `swiglu` → SwiGLU · `gelu` → MLP con GELU |
| `atencion` | `cross` → Cross-attention (también «encoder-decoder») · `gqa-causal` → Grouped-query (GQA) causal · `gqa` → Grouped-query (GQA) · `causal` → Causal (con máscara) · `multi-head` → Multi-head self-attention |
| `posicion` | `rope` → RoPE (también «rotary») · `sincos` → Sin-cos |
| `lineal` | `ganancia` → Ganancia por dimensión · `patch` → Patch embedding · `clasificador` → Clasificador lineal · `salida` → Capa de salida (también «unembedding», «LM head») · `proyeccion` → Proyección |
| `embedding` | `posicion` → Posición aprendida · `token` → Token embedding · `lookup` → Lookup en la tabla |
| `encoder` | `ema` → Copia EMA (con «del x-encoder» si el modelo se llama así entre paréntesis, y «con stop-gradient» si el rótulo o el enganche lo dicen); `bidireccional` (contenedor) |
| `conv` | `3d` → Convolución 3D |
| `mascara` | `complemento` → Complemento de la máscara · `multiblock` → Multi-block |
| `muestreo` | `azar` → Muestreo al azar · `proximo-token` → Elección del próximo token |
| `producto` | `elemento` → Elemento a elemento |
| `suma` | `prenorm` → Pre-norm (cuando el zoom de la suma dice «pre-norm») |
| `llm` | `privilegiado` → Privilegiado: planifica (P-LLM, «privileged», «planner») · `cuarentena` → En cuarentena: sin herramientas (Q-LLM, «quarantined») |
| `datos` | `no-confiable` → Dato no confiable (también si la etapa es magenta) · `salida-herramienta` → Salida de herramienta, con «(no confiable)» si la etapa es magenta o el carril lo dice · `etiquetado` → Valor etiquetado con capacidades · `variable` → Variable |
| `entrada` | `usuario` → Consulta del usuario |
| `operacion` | `division` → División por el RMS (o División) · `raiz` → Raíz cuadrada · `cuadrado` → Cuadrado y promedio |
| `reshape` | `flatten` → Flatten |

Tres reglas de contexto completan el subtipo:

- **Notas de la lámina.** Una nota cuyo título tiene la forma «Encoder = …», «Decoder = …» o «Predictor = …» da el subtipo de la
  caja de ese tipo en la lámina (en LLM-JEPA, «Encoder · El mismo LLM» y «Predictor · El mismo LLM»), y su texto va a la ficha
  como «Nota de la lámina».
- **Atención en los zooms de un decoder.** Si el contenedor del modelo es `decoder`, la atención de sus zooms es causal aunque el
  rótulo no lo diga («Atención (GQA)» → «Grouped-query (GQA) causal»); la cross-attention queda como está.
- **Módulos de un zoom.** Un encoder, decoder o predictor de un zoom sin subtipo hereda el de la caja de la lámina del mismo tipo
  cuyo rótulo empieza con la misma palabra («y-encoder una sola vez» ← «y-encoder Ē_θ»).

## La ficha del tipo

Al pasar el mouse por una caja (o enfocarla con el teclado) y al tocarla en un teléfono, se ve en un solo lugar: el ícono grande,
la categoría y el tipo, el subtipo, una oración genérica del tipo (sin cifras) y, si el subtipo la tiene, la suya; la fórmula del
componente (su `ecuacion.tex`, con MathJax) con «Fórmula según <ref>» y, si el zoom avisa que el modelo cambia una pieza de esa
fórmula («En Llama 3.2 (1B), RMSNorm reemplaza a LayerNorm»), ese aviso; y sus atributos (`info.entra`, `info.sale`,
`info.dims`, `info.parametros` del zoom; la nota de la etapa; la nota de la lámina; las primeras filas de un zoom de tabla; para el
modelo, sus `cifras` con su `ref`; para el bloque, `n` con su `n_ref`). Los textos cortos cuyo sentido el blueprint no fija (el
`enganche` de una pieza, el `sub` de una pérdida) van con el rótulo neutro «En la lámina». Los rótulos de las cifras pierden el
conector final («Vocabulary size of» → «Tamaño del vocabulario»); el valor va siempre tal cual.

- **Lámina:** al pasar el mouse es una vista previa en el panel lateral (sin anuncio de la región aria-live); al hacer clic,
  tocar o Enter es la ficha de siempre de a-lamina con la cabecera del tipo arriba (rotulada «Tipo de componente») y un
  desplegable «Qué hace este tipo de componente» con la oración y la fórmula: abierto en pantallas anchas, cerrado en las
  angostas para que los datos del paper queden a la vista. La fila «Tipo» de a-lamina se renombra «Rol en el diagrama».
- **Zooms:** no tienen panel al lado: la ficha flota junto a la caja. La fórmula del zoom va en la ficha de la caja que la
  fórmula describe: la del tipo del zoom (su `clase`, la regla sobre su título o el tipo de la caja de la lámina que explica) o,
  si el zoom no tiene tipo, la única caja tipada en azul.
- **Fórmulas largas** en una ficha angosta: se parten en renglones en cada `\qquad` de primer nivel; si igual no entran, se
  achican hasta un 30 %; si ni así, quedan con desplazamiento, un degradado a la derecha y la pista «Deslizá para ver toda la
  fórmula».
- Mientras el puntero está sobre una caja tipada, su `<title>` nativo se calla (la caja conserva su `aria-label`), para que el
  tooltip del navegador no aparezca junto a la ficha. La insignia de un contenedor, con dedo, tiene una zona de toque de hasta
  ≈ 44 px que no tapa ninguna caja.

Toda cifra sale del blueprint; si un dato no está, no se muestra.

## Leyenda

Botón «Tipos de componente» en la barra de la lámina: abre la lista de categorías y tipos presentes en ese blueprint (lámina y
zooms), con sus variantes, y el interruptor «Íconos en las cajas» (se recuerda con `BPX.store`, clave `mf-iconos`). Debajo de la
lámina, una leyenda fija con un ícono y su nombre por cada tipo presente.
