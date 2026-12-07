<p align="center">
  <img src="brand/png/paper-diff-logo-horizontal.png" alt="paper-diff.io" width="420">
</p>

# paper-diff.io

Blueprints de papers de machine learning: cada paper en el mismo formato, con qué propone, la arquitectura recorrida por fases, zooms de cada componente, los resultados con su fuente y un repaso de opción múltiple.

## Qué hay en el repo

| Carpeta | Contenido |
|---|---|
| `docs/` | El sitio listo para publicar: portada con buscador, filtros por tipo y miniatura de cada lámina, y un HTML por paper. |
| `tools/` | Portada (`portal.html`, `build_portal.py`), miniaturas (`thumbs.js`) y el paso que deja cada página como documento completo (`standalone.py`). |
| `blueprints/` | La fuente de cada blueprint (`<citekey>.json`), los componentes compartidos (`componentes/`) y el índice de papers (`indice.json`). |
| `.claude/skills/leer-paper/` | El generador: plantilla, módulos (lámina, resultados, matemática, repaso, navegación, íconos, marca), motor de grafos y scripts. |
| `brand/` | Kit de marca: logos en SVG, tokens de diseño, CSS y guía de marca. |

## Papers incluidos

- LLM-JEPA (Huang, LeCun y Balestriero, 2025)
- V-JEPA (Bardes et al., 2024)
- CaMeL (Debenedetti et al., 2025)

## Construir el sitio

Requiere Python 3; para regenerar las miniaturas, también Node con Playwright (`npm i -D playwright`). Desde la raíz del repo:

```bash
./build.sh
```

Regenera `docs/` a partir de `blueprints/`: blueprints, miniaturas y portada. Sin Playwright se conservan las miniaturas que ya están en `docs/thumbs/`. Los avisos de «falta conclusion» son de campos opcionales y no frenan la construcción.

## Agregar un paper

1. Crear `blueprints/<citekey>.json` siguiendo el estándar de `.claude/skills/leer-paper/references/estandar.md` (con Claude Code, la skill `leer-paper` lo arma a partir del ID de arXiv o del PDF).
2. Agregarlo a `blueprints/indice.json` con `"url": "<citekey>.html"`.
3. Correr `./build.sh`.

## Publicar

El sitio es estático. Para GitHub Pages: Settings → Pages → Deploy from a branch → `main` y carpeta `/docs`.

## Marca

Inter para el texto, tinta `#171717`, grises neutros y Signal Orange `#F36B21` reservado para lo nuevo del paper y las acciones. Detalle en `brand/BRAND-GUIDE.md`.
