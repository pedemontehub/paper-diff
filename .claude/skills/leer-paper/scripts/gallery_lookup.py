"""Busca un modelo en la LLM Architecture Gallery de Sebastian Raschka (models.yml) y muestra su ficha.

Uso:
    python3 -I gallery_lookup.py "llama 3.2 1b" --cache <carpeta> [--image <salida.webp>]

- Descarga models.yml de github.com/rasbt/llm-architecture-gallery (Apache-2.0) a la carpeta de caché.
- Busca por subcadena, sin distinguir mayúsculas, en el nombre de cada modelo.
- Con --image baja la imagen del primer resultado. Es solo para mirar el estilo: no se copia ni se publica.
"""

import argparse
import os
import sys
import urllib.request

import yaml

URL = "https://raw.githubusercontent.com/rasbt/llm-architecture-gallery/main/models.yml"
FIELDS = ["company", "date", "scale", "decoder_type", "attention", "layer_mix", "context_tokens", "vocab_size",
          "kv_cache_per_token_bf16", "highlight", "related_concepts", "image", "config", "tech_report"]


def load(cache: str) -> dict:
    os.makedirs(cache, exist_ok=True)
    path = os.path.join(cache, "models.yml")
    if not os.path.exists(path):
        urllib.request.urlretrieve(URL, path)
    with open(path, encoding="utf-8") as f:
        return yaml.safe_load(f)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("query")
    ap.add_argument("--cache", required=True)
    ap.add_argument("--image")
    args = ap.parse_args()

    models = load(args.cache)
    hits = [(name, m) for name, m in models.items() if args.query.lower() in name.lower()]
    if not hits:
        print(f"Sin resultados para «{args.query}». Modelos disponibles ({len(models)}):")
        print(", ".join(sorted(models)))
        sys.exit(1)
    for name, m in hits:
        print(f"## {name}")
        for k in FIELDS:
            if k in m and m[k] not in (None, ""):
                v = m[k]
                if isinstance(v, dict):
                    v = v.get("url") or v
                print(f"  {k}: {v}")
    if args.image:
        urllib.request.urlretrieve(hits[0][1]["image"], args.image)
        print(f"imagen de referencia → {args.image}")


if __name__ == "__main__":
    main()
