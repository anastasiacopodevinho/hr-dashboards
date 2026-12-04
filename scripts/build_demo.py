#!/usr/bin/env python3
"""Собирает демо одним файлом: `demo/design_demo.html` из `demo/design_demo.source.html`.

    python3 scripts/build_demo.py

Исходная страница подключает библиотеку и данные демо обычными ссылками (`<link href>`, `<script src>`) и открывается
в браузере как есть; сборка вшивает их, шрифты и картинки, и демо работает без интернета и без папки скилла.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from embed import ROOT, inline_stylesheet, script_text  # noqa: E402

DEMO = ROOT / "demo"
LICENSES = ("assets/fonts/onest-OFL.txt", "assets/fonts/unbounded-OFL.txt")
LINK = re.compile(r'<link rel="stylesheet" href="([^"]+)">')
SCRIPT = re.compile(r'<script src="([^"]+)"></script>')


def build() -> Path:
    html = (DEMO / "design_demo.source.html").read_text(encoding="utf-8")
    licenses = "\n\n".join((ROOT / name).read_text(encoding="utf-8").strip() for name in LICENSES)
    html = html.replace("<!doctype html>", f"<!doctype html>\n<!-- Собрано из demo/design_demo.source.html скриптом scripts/build_demo.py.\n\n{licenses}\n-->", 1)
    relative = lambda href: (DEMO / href).resolve().relative_to(ROOT).as_posix()  # noqa: E731
    html = LINK.sub(lambda m: f'<style data-source="{relative(m.group(1))}">\n{inline_stylesheet(relative(m.group(1)))}\n</style>', html)
    html = SCRIPT.sub(lambda m: f'<script data-source="{relative(m.group(1))}">\n{script_text(relative(m.group(1)))}\n</script>', html)
    output = DEMO / "design_demo.html"
    staged = output.with_suffix(".tmp")
    staged.write_text(html, encoding="utf-8")
    staged.replace(output)
    return output


if __name__ == "__main__":
    print(build())
