"""Prepare public-domain Van Gogh paintings in assets/paintings/ for GitHub Pages.
The Starry Night is checked into the repo so first-level art is available offline.
The other paintings are downloaded from Wikimedia Commons with procedural fallbacks."""
import json, os, sys, urllib.parse, urllib.request

UA = "vangogh-courier-build/1.0 (GitHub Actions; static game build)"
API = "https://commons.wikimedia.org/w/api.php"
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "paintings")
WIDTH = 1600

PAINTINGS = {
    "starry": (["File:Van Gogh - Starry Night - Google Art Project.jpg"], "Van Gogh Starry Night 1889 Google Art Project"),
    "wheat": (["File:Vincent Van Gogh - Wheatfield with Crows.jpg", "File:Van Gogh - Weizenfeld mit Raben.jpeg"], "Van Gogh Wheatfield with Crows"),
    "sunflowers": (["File:Vincent Willem van Gogh 127.jpg", "File:Vincent van Gogh - Sunflowers - VGM F458.jpg"], "Van Gogh Sunflowers National Gallery 1888"),
    "rhone": (["File:Starry Night Over the Rhone.jpg"], "Van Gogh Starry Night Over the Rhone"),
    "cafe": (["File:Van Gogh - Terrasse des Cafés an der Place du Forum in Arles am Abend1.jpeg", "File:Vincent Willem van Gogh - Cafe Terrace at Night (Yorck).jpg"], "Van Gogh Cafe Terrace at Night"),
    "almond": (["File:Vincent van Gogh - Almond blossom - Google Art Project.jpg", "File:Van Gogh Almond Blossoms 1890.jpg"], "Van Gogh Almond blossom 1890"),
}

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()

def api(params):
    params.update({"format": "json", "formatversion": "2"})
    return json.loads(get(API + "?" + urllib.parse.urlencode(params)))

def thumb_for_titles(titles):
    d = api({"action": "query", "titles": "|".join(titles), "prop": "imageinfo", "iiprop": "url|mime", "iiurlwidth": WIDTH})
    for p in d.get("query", {}).get("pages", []):
        ii = (p.get("imageinfo") or [None])[0]
        if ii and ii.get("mime", "").startswith("image/"):
            return p["title"], ii.get("thumburl") or ii.get("url")
    return None

def thumb_by_search(q):
    d = api({"action": "query", "generator": "search", "gsrsearch": q + " filetype:bitmap", "gsrnamespace": 6, "gsrlimit": 5,
             "prop": "imageinfo", "iiprop": "url|mime", "iiurlwidth": WIDTH})
    pages = sorted(d.get("query", {}).get("pages", []), key=lambda p: p.get("index", 99))
    for p in pages:
        ii = (p.get("imageinfo") or [None])[0]
        if ii and ii.get("mime") in ("image/jpeg", "image/png"):
            return p["title"], ii.get("thumburl") or ii.get("url")
    return None

os.makedirs(OUT, exist_ok=True)
credits = {}
for pid, (titles, query) in PAINTINGS.items():
    path = os.path.join(OUT, pid + ".jpg")
    if pid == "starry":
        if not os.path.isfile(path) or not os.path.getsize(path):
            raise SystemExit("Missing checked-in first-level artwork assets/paintings/starry.jpg")
        credits[pid] = {"source": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(titles[0].replace(" ", "_"))}
        print(f"[{pid}] {titles[0]} bundled from source control")
        continue
    try:
        found = None
        for t in titles:
            found = thumb_for_titles([t])
            if found: break
        if not found:
            found = thumb_by_search(query)
        if not found:
            print(f"[{pid}] not found"); continue
        title, url = found
        data = get(url)
        with open(path, "wb") as f:
            f.write(data)
        try:  # shrink for phones: long side 1100px, progressive JPEG
            from PIL import Image
            im = Image.open(path).convert("RGB")
            im.thumbnail((1100, 1100), Image.LANCZOS)
            im.save(path, "JPEG", quality=80, optimize=True, progressive=True)
            data = open(path, "rb").read()
        except Exception as e:
            print(f"[{pid}] resize skipped: {e}")
        credits[pid] = {"source": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_"))}
        print(f"[{pid}] {title} -> {len(data)} bytes")
    except Exception as e:
        print(f"[{pid}] failed: {e}", file=sys.stderr)
with open(os.path.join(OUT, "credits.json"), "w") as f:
    json.dump(credits, f, indent=1)
