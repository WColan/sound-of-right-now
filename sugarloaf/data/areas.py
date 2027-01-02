"""Ground that is open to ride but has no trails drawn through most of it: Brackett Basin and the rest of the east side. OpenStreetMap has each as an outline.
bake.py puts these in mountain.json with everything else. To do only this again:  python areas.py <folder from fetch.py>"""
import json, os, sys
from geo import xz
NAMES = {"Brackett Basin Sidecountry Terrain": "Brackett Basin", "Burnt Mountain Sidecountry Area": "Burnt Mountain", "Eastern Territory": "Eastern Territory"}
RATE = {"easy": 0, "intermediate": 1, "advanced": 2, "expert": 3}
def areas(osm):
    out = []
    for e in osm:
        t = e.get("tags", {}); g = e.get("geometry") or []
        if e["type"] != "way" or t.get("piste:type") != "downhill" or len(g) < 4 or g[0] != g[-1] or not t.get("name"): continue
        P = [xz(q["lat"], q["lon"]) for q in g[:-1]]; size = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))) / 2
        out.append(dict(name=NAMES.get(t["name"], t["name"]), rate=RATE.get(t.get("piste:difficulty"), 2), size=round(size), pts=[round(v, 1) for p in P for v in p]))
    return sorted(out, key=lambda a: a["name"])
if __name__ == "__main__":
    at = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../web/public/mountain.json"); info = json.load(open(at)); info["areas"] = areas(json.load(open(os.path.join(sys.argv[1], "osm.json")))["elements"])
    json.dump(info, open(at, "w"), separators=(",", ":"), ensure_ascii=False); print([(a["name"], round(a["size"] / 4046.86), "acres") for a in info["areas"]])
