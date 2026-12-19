#!/usr/bin/env python3
"""Synchronise canonical article URLs from the confirmed public share manifest."""
import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import quote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://corceptivemedia.com"
ARTICLE_PREFIX = "/mind-to-market/article/"
NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
ET.register_namespace("", NS)
URL = f"{{{NS}}}url"
LOC = f"{{{NS}}}loc"


def sync_article_sitemap(root=ROOT):
    sitemap = root / "sitemap.xml"
    folder = root / "mind-to-market/article"
    slugs = json.loads((folder / "share-index.json").read_text(encoding="utf-8"))
    if not isinstance(slugs, list) or not slugs:
        raise ValueError("Refusing to replace article sitemap with an empty or invalid manifest")
    for slug in slugs:
        if not isinstance(slug, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_&-]{0,159}", slug):
            raise ValueError("Invalid public article slug")
        if not (folder / slug / "index.html").is_file():
            raise ValueError("Published article page missing: " + slug)
    tree = ET.parse(sitemap)
    urlset = tree.getroot()
    if urlset.tag != f"{{{NS}}}urlset":
        raise ValueError("Invalid sitemap root")
    # Leave all non-article URL entries and their metadata intact.
    for node in list(urlset):
        loc = node.findtext(LOC, default="")
        parsed = urlsplit(loc)
        if node.tag == URL and parsed.netloc == urlsplit(ORIGIN).netloc and parsed.path.startswith(ARTICLE_PREFIX):
            urlset.remove(node)
    for slug in sorted(set(slugs)):
        node = ET.SubElement(urlset, URL)
        ET.SubElement(node, LOC).text = ORIGIN + ARTICLE_PREFIX + quote(slug, safe="") + "/"
    ET.indent(tree, space="  ")
    data = '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(urlset, encoding="unicode") + "\n"
    if sitemap.read_text(encoding="utf-8") != data:
        temporary = sitemap.with_suffix(".xml.tmp")
        temporary.write_text(data, encoding="utf-8")
        temporary.replace(sitemap)
    print(f"Sitemap: {len(set(slugs))} published articles, {len(urlset.findall(URL))} total URLs.")


if __name__ == "__main__":
    sync_article_sitemap()
