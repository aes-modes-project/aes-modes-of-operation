"""The News page's fetcher (tools/fetch_news.py), tested offline with sample feeds."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
from fetch_news import collect, is_about_aes, parse_feed  # noqa: E402

RSS = b"""<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>
<item><title>Faster AES-GCM on small chips</title><link>https://example.org/a</link>
<pubDate>Tue, 24 Nov 2026 10:00:00 GMT</pubDate><description>about AES</description></item>
<item><title>Voice calls over Tor</title><link>https://example.org/c</link>
<pubDate>Mon, 23 Nov 2026 09:00:00 GMT</pubDate><description>uses AES once for transport</description></item>
<item><title>Lattice signatures</title><link>https://example.org/b</link>
<pubDate>Mon, 23 Nov 2026 10:00:00 GMT</pubDate><description>no block ciphers here</description></item>
</channel></rss>"""

ATOM = b"""<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><title>  New related-key   analysis of AES-256 </title><id>http://arxiv.org/abs/1</id>
<link href="https://arxiv.org/abs/1" rel="alternate"/><published>2026-11-20T00:00:00Z</published>
<summary>We study AES.</summary></entry></feed>"""


def test_parse_rss_and_atom():
    rss = parse_feed(RSS, "IACR ePrint", "research")
    assert [i["date"] for i in rss] == ["2026-11-24", "2026-11-23", "2026-11-23"]
    atom = parse_feed(ATOM, "arXiv", "research")
    assert atom[0]["title"] == "New related-key analysis of AES-256" and atom[0]["link"] == "https://arxiv.org/abs/1"


def test_only_items_about_aes_are_kept():
    items = parse_feed(RSS, "IACR ePrint", "research")
    assert [is_about_aes(i) for i in items] == [True, False, False]   # AES only in passing: dropped
    assert not is_about_aes({"title": "aes sedai fan fiction", "kind": "news", "text": ""})


def test_collect_sorts_dedupes_and_survives_a_broken_source():
    feeds = {"r": RSS, "a": ATOM, "r2": RSS}

    def fake(url):
        if url == "down":
            raise OSError("no network")
        return feeds[url]

    out = collect([("r", "IACR ePrint", "research"), ("down", "Broken", "news"),
                   ("a", "arXiv", "research"), ("r2", "Copy", "research")], fetcher=fake)
    titles = [i["title"] for i in out["items"]]
    assert titles == ["Faster AES-GCM on small chips", "New related-key analysis of AES-256"]
    assert out["failed"] == ["Broken: OSError"]
    assert all("text" not in i for i in out["items"])          # titles and links only
