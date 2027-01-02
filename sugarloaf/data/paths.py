"""The Outdoor Center's ski trails: groomed, mostly level, and through the woods north and east of the village. From OpenStreetMap, like the rest.
A name is kept where most of that trail is on the measured ground. Other pieces are there to ski, without a name."""
import collections, math
from geo import CORE, xz
RATE = {"novice": 0, "easy": 0, "intermediate": 1, "advanced": 2, "expert": 3}; IN = 40
def paths(osm):
    x0, z0, x1, z1 = CORE[0] + IN, CORE[1] + IN, CORE[0] + CORE[2] * (CORE[3] - 1) - IN, CORE[1] + CORE[2] * (CORE[3] - 1) - IN; out = []; whole, kept = collections.Counter(), collections.Counter()
    for e in osm:
        t = e.get("tags", {})
        if e["type"] != "way" or "nordic" not in t.get("piste:type", "").split(";"): continue
        P = [xz(q["lat"], q["lon"]) for q in e["geometry"]]; name = t.get("name"); part = []; parts = [part]
        for a, b in zip(P, P[1:]):   # cut where it leaves the ground there is
            d = math.dist(a, b); whole[name] += d; n = max(1, int(d / 10))
            for k in range(n + 1):
                q = (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)
                if x0 < q[0] < x1 and z0 < q[1] < z1:
                    if not part or math.dist(part[-1], q) > .5: part.append(q)
                elif part: part = []; parts.append(part)
        for p in parts:
            size = sum(map(math.dist, p, p[1:]))
            if size > 8: kept[name] += size; out.append(dict(name=name, rate=RATE.get(t.get("piste:difficulty"), 1), len=round(size), pts=p))
    for o in out:
        if not (o["name"] and kept[o["name"]] >= 250 and kept[o["name"]] > .6 * whole[o["name"]]): o["name"] = None
    return out
