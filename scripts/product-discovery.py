#!/usr/bin/env python3
"""
Discovery produit FeedAI — scanne routes Expo, endpoints API et stores.
Usage:
  python scripts/product-discovery.py
  python scripts/product-discovery.py --write   # met à jour la section AUTO dans DISCOVERY.md
"""
from __future__ import annotations

import argparse
import re
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FEEDAI_APP = ROOT / "feedai" / "app"
BACKEND_ROUTERS = ROOT / "backend" / "routers"
DISCOVERY_MD = ROOT / ".cursor" / "product" / "DISCOVERY.md"
MARKER_START = "<!-- AUTO:START -->"
MARKER_END = "<!-- AUTO:END -->"


def scan_expo_routes() -> list[str]:
    routes: list[str] = []
    if not FEEDAI_APP.exists():
        return routes
    for path in sorted(FEEDAI_APP.rglob("*.tsx")):
        rel = path.relative_to(FEEDAI_APP)
        parts = list(rel.parts)
        if parts[-1].startswith("+") or parts[-1] == "_layout.tsx":
            continue
        name = parts[-1].replace(".tsx", "")
        if name.startswith("(") and name.endswith(")"):
            continue
        route_parts = [p for p in parts[:-1] if not (p.startswith("(") and p.endswith(")"))]
        if name not in ("index", "_layout"):
            route_parts.append(name)
        route = "/" + "/".join(route_parts) if route_parts else "/"
        routes.append(route)
    return sorted(set(routes))


def scan_api_endpoints() -> list[str]:
    endpoints: list[str] = []
    if not BACKEND_ROUTERS.exists():
        return endpoints
    pattern = re.compile(r'@router\.(get|post|put|patch|delete)\("([^"]+)"')
    for path in sorted(BACKEND_ROUTERS.glob("*.py")):
        text = path.read_text(encoding="utf-8")
        for method, route in pattern.findall(text):
            endpoints.append(f"{method.upper()} {route}")
    return sorted(set(endpoints))


def scan_stores() -> list[str]:
    stores_dir = ROOT / "feedai" / "stores"
    if not stores_dir.exists():
        return []
    return sorted(p.name for p in stores_dir.glob("*.ts"))


def build_auto_section() -> str:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    routes = scan_expo_routes()
    apis = scan_api_endpoints()
    stores = scan_stores()

    lines = [
        MARKER_START,
        f"_Généré le {now} par `scripts/product-discovery.py`_",
        "",
        "### Écrans (Expo Router)",
        "",
    ]
    for r in routes:
        lines.append(f"- `{r}`")
    lines += ["", "### API (FastAPI)", ""]
    for a in apis:
        lines.append(f"- `{a}`")
    lines += ["", "### Stores Zustand", ""]
    for s in stores:
        lines.append(f"- `{s}`")
    lines += ["", MARKER_END, ""]
    return "\n".join(lines)


def write_discovery(section: str) -> None:
    if not DISCOVERY_MD.exists():
        DISCOVERY_MD.parent.mkdir(parents=True, exist_ok=True)
        DISCOVERY_MD.write_text(
            "# FeedAI — Discovery produit\n\n"
            + section
            + "\n## Parcours & gaps (manuel / @pm)\n\n_À compléter par l’agent PM._\n",
            encoding="utf-8",
        )
        return

    text = DISCOVERY_MD.read_text(encoding="utf-8")
    if MARKER_START in text and MARKER_END in text:
        start = text.index(MARKER_START)
        end = text.index(MARKER_END) + len(MARKER_END)
        text = text[:start] + section.rstrip() + text[end:]
    else:
        text = text.rstrip() + "\n\n" + section
    DISCOVERY_MD.write_text(text, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Discovery produit FeedAI")
    parser.add_argument("--write", action="store_true", help="Met à jour .cursor/product/DISCOVERY.md")
    args = parser.parse_args()

    section = build_auto_section()
    if args.write:
        write_discovery(section)
        print(f"Mis à jour : {DISCOVERY_MD.relative_to(ROOT)}")
    else:
        print(section)


if __name__ == "__main__":
    main()
