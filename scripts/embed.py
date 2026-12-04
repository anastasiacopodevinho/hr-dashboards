#!/usr/bin/env python3
"""Встраивает дизайн-систему в HTML-страницу: стили со шрифтами, графики и поведение — одним файлом.

    python3 scripts/embed.py страница.html

Из Python: `from embed import embed; html = embed(html)`.

Библиотека берётся из `assets/` этого скилла — другого места у неё нет. Вставка идёт перед `</head>`; повторный запуск
обновляет её, а не дублирует. Данные и собственные скрипты страницы не трогаются. Шрифты и картинки вшиваются в
страницу, внешних запросов у неё нет.
"""

from __future__ import annotations

import base64
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STYLESHEETS = ("assets/fonts/fonts.css", "assets/hr-styles.css")
SCRIPTS = ("assets/hr-charts.js", "assets/hr-ui.js")
MEDIA_TYPES = {".ttf": "font/ttf", ".webp": "image/webp"}
CSS_URL = re.compile(r"""url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)""")
# Ид вставки: по ним повторный запуск находит и заменяет прежнюю вставку.
RESOURCE_IDS = ("hr-v2-design", "hr-v2-charts", "hr-v2-ui")
# Ресурсы прежнего оформления, которые убираются при переводе страницы на систему.
LEGACY_IDS = ("hr-dashboard-design", "hr-dashboard-theme", "hr-dashboard-filters", "hr-dashboard-layers",
              "dashboard-interaction-contract", "dashboard-interaction-contract-script",
              "dashboard-line-interaction", "dashboard-line-runtime")


def inline_stylesheet(name: str) -> str:
    """Стили с файлами из url(…) (шрифты, картинки), вшитыми как data:-адреса."""
    source = ROOT / name

    def inline_url(match: re.Match) -> str:
        url = next(value for value in match.groups() if value is not None)
        if url.startswith(("data:", "#")):
            return match.group()
        if "://" in url or url.startswith("/"):
            raise ValueError(f"{name} ссылается на внешний файл: {url}")
        asset = (source.parent / url).resolve()
        asset.relative_to(ROOT)
        encoded = base64.b64encode(asset.read_bytes()).decode("ascii")
        return f'url("data:{MEDIA_TYPES[asset.suffix]};base64,{encoded}")'

    return CSS_URL.sub(inline_url, source.read_text(encoding="utf-8"))


def script_text(name: str) -> str:
    return re.sub(r"</script", r"<\\/script", (ROOT / name).read_text(encoding="utf-8"), flags=re.I)


def head_resources() -> str:
    """Блок для <head>: стили со шрифтами и оба скрипта библиотеки."""
    css = "\n".join(inline_stylesheet(name) for name in STYLESHEETS)
    parts = [f'<style id="{RESOURCE_IDS[0]}">\n{css}\n</style>']
    for resource_id, name in zip(RESOURCE_IDS[1:], SCRIPTS):
        parts.append(f'<script id="{resource_id}">\n{script_text(name)}\n</script>')
    return "\n".join(parts) + "\n"


def embed(html: str) -> str:
    """Убирает прежнюю вставку (и ресурсы прежнего оформления) и вставляет библиотеку перед </head>."""
    for resource_id in RESOURCE_IDS + LEGACY_IDS:
        html = re.sub(r'<(style|script)\b[^>]*\bid=["\']' + re.escape(resource_id) + r'["\'][^>]*>.*?</\1\s*>\s*',
                      "", html, flags=re.S | re.I)
    if "</head>" not in html:
        raise ValueError("В странице нет </head>: некуда встроить дизайн-систему")
    return html.replace("</head>", head_resources() + "</head>", 1)


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 1
    path = Path(sys.argv[1])
    path.write_text(embed(path.read_text(encoding="utf-8")), encoding="utf-8")
    print(f"Встроено: {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
