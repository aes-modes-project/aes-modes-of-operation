"""
fetch_news.py - collect recent AES news and research for the website's News page.

    python tools/fetch_news.py --out _site/static/news.json

Run by the GitHub Actions workflow on every publish and once a day. It reads three
public feeds, keeps the items about AES, and writes a small JSON file that the page
shows (title, link, source, date only). It uses only the standard library, never
fails the build (a source that does not answer is skipped), and keeps at most 40 items.
"""

import argparse
import json
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ATOM = "{http://www.w3.org/2005/Atom}"
UA = "aes-modes-of-operation news bot (https://github.com/aes-modes-project/aes-modes-of-operation)"

# feed URL, source name, kind ("research" / "news")
SOURCES = [
    ("https://eprint.iacr.org/rss/rss.xml", "IACR ePrint", "research"),
    ("https://export.arxiv.org/api/query?" + urllib.parse.urlencode({
        "search_query": 'all:"AES" AND cat:cs.CR', "sortBy": "submittedDate",
        "sortOrder": "descending", "max_results": "40"}), "arXiv", "research"),
    ("https://news.google.com/rss/search?" + urllib.parse.urlencode({
        "q": '"AES" encryption OR "Advanced Encryption Standard" when:60d',
        "hl": "en-US", "gl": "US", "ceid": "US:en"}), "Google News", "news"),
]

# "AES" in capitals; in lower case it is often not the cipher
ACRONYM = re.compile(r"\bAES\b")


def _text(node, tag, ns=""):
    child = node.find(ns + tag)
    return (child.text or "").strip() if child is not None and child.text else ""


def _date(value: str) -> str:
    """RSS (RFC 822) or Atom (ISO 8601) date -> 'YYYY-MM-DD', or '' if unreadable."""
    if not value:
        return ""
    try:
        return parsedate_to_datetime(value).astimezone(timezone.utc).strftime("%Y-%m-%d")
    except (TypeError, ValueError):
        pass
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).strftime("%Y-%m-%d")
    except ValueError:
        return ""


def parse_feed(xml: bytes, source: str, kind: str) -> list:
    """Items of an RSS 2.0 or Atom feed as dicts {title, link, date, source, kind, text}."""
    root = ET.fromstring(xml)
    items = []
    for it in root.iter("item"):                                       # RSS 2.0
        items.append({"title": _text(it, "title"), "link": _text(it, "link"),
                      "date": _date(_text(it, "pubDate")), "text": _text(it, "description")})
    for e in root.iter(ATOM + "entry"):                                # Atom (arXiv)
        link = next((l.get("href") for l in e.findall(ATOM + "link")
                     if l.get("rel", "alternate") == "alternate"), "") or _text(e, "id", ATOM)
        items.append({"title": _text(e, "title", ATOM), "link": link,
                      "date": _date(_text(e, "published", ATOM) or _text(e, "updated", ATOM)),
                      "text": _text(e, "summary", ATOM)})
    out = []
    for it in items:
        title = re.sub(r"\s+", " ", it["title"])
        if not title or not it["link"].startswith(("https://", "http://")):
            continue
        out.append({"title": title, "link": it["link"], "date": it["date"],
                    "source": source, "kind": kind, "text": it["text"]})
    return out


def is_about_aes(item: dict) -> bool:
    """Keep items that are really about AES: named in the title, or (for papers)
    mentioned at least twice in the abstract of a paper on ciphers or encryption."""
    title, text = item["title"], item.get("text", "")
    if ACRONYM.search(title) or re.search(r"Advanced Encryption Standard|Rijndael", title, re.I):
        return True
    if item["kind"] == "news":
        return False
    return len(ACRONYM.findall(text)) >= 2 and bool(re.search(r"cipher|encrypt|cryptanaly", title + text, re.I))


def fetch(url: str, timeout: float = 20) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:          # noqa: S310 (fixed https URLs)
        return r.read()


def collect(sources=SOURCES, fetcher=fetch, limit: int = 40, per_source: int = 15) -> dict:
    items, failed = [], []
    for url, name, kind in sources:
        try:
            found = [i for i in parse_feed(fetcher(url), name, kind) if is_about_aes(i)]
            items += sorted(found, key=lambda i: i["date"], reverse=True)[:per_source]   # keep the mix balanced
        except Exception as err:                                       # one bad source must not stop the rest
            failed.append(f"{name}: {type(err).__name__}")
    seen, unique = set(), []
    for it in sorted(items, key=lambda i: i["date"], reverse=True):
        key = re.sub(r"\W+", "", it["title"].lower())[:80]
        if key in seen:
            continue
        seen.add(key)
        it.pop("text", None)                                           # titles and links only
        unique.append(it)
    return {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
            "items": unique[:limit], "failed": failed}


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args(argv)
    data = collect()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(data, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"{len(data['items'])} items written to {args.out}; failed: {data['failed'] or 'none'}")
    sys.exit(0)                                                        # never fail the site build


if __name__ == "__main__":
    main()
