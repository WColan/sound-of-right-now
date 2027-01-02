"""Makes web/public/mountain.bin.gz (heights, cover, trails) and mountain.json (names, lifts, buildings) from what fetch.py downloaded.
python bake.py <folder>     Needs numpy, scipy, pillow, tifffile, imagecodecs."""
import collections, gzip, heapq, json, math, os, re, struct, sys
import numpy as np, tifffile
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, map_coordinates, median_filter, gaussian_filter1d, uniform_filter, binary_opening, label
from scipy.spatial import cKDTree
from areas import areas
from paths import paths
from geo import *
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); PUBLIC = os.path.join(HERE, "../web/public")
OSM = json.load(open(os.path.join(SRC, "osm.json")))["elements"]
tag = lambda e, k, d=None: e.get("tags", {}).get(k, d)
line = lambda e: np.array([xz(q["lat"], q["lon"]) for q in e["geometry"]])
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ---------- Grids. A file covers more ground than was asked for, so its own tags say where it lies.
def sample(names, grid, bands=0, order=1):
    x0, z0, step, n = grid; c, r = np.meshgrid(np.arange(n), np.arange(n)); lat, lon = ll(x0 + c * step, z0 + r * step); out = np.full((n, n, bands or 1), np.nan, "f4")
    for f in names:
        with tifffile.TiffFile(os.path.join(SRC, f)) as t: p = t.pages[0]; s = p.tags["ModelPixelScaleTag"].value; k = p.tags["ModelTiepointTag"].value; a = p.asarray()
        u, v = (lon - k[3]) / s[0] - .5, (k[4] - lat) / s[1] - .5; h, w = a.shape[:2]; ok = (u >= -.6) & (v >= -.6) & (u <= w - .4) & (v <= h - .4)
        for b in range(bands or 1): o = out[..., b]; q = ok & np.isnan(o); o[q] = map_coordinates((a[..., b] if bands else a).astype("f4"), [v[q], u[q]], order=order, mode="nearest")
    for b in range(bands or 1):   # a hair's breadth between two files
        o = out[..., b]; bad = np.isnan(o)
        if bad.any(): o[bad] = blur(np.where(bad, 0, o), 2)[bad] / np.maximum(blur((~bad).astype("f4"), 2)[bad], 1e-6)
    assert np.isfinite(out).all(); return out if bands else out[..., 0]
four = lambda n: [f"{n}_{i}{j}.tif" for i in range(2) for j in range(2)]
fine = (CORE[0], CORE[1], 1.5, CORE[3] * 2)
print("reading"); more = lambda n: four(n) + [f"{n}_n{k}.tif" for k in range(5)]; H = sample(more("dem"), fine); A = sample(more("naip"), fine, 4); HM, HF = sample(["mid.tif"], MID), sample(["far.tif"], FAR); AM = sample(four("naipmid"), MID, 4)
def at(a, x, z, g=fine):
    o = map_coordinates(a, [(np.atleast_1d(z) - g[1]) / g[2], (np.atleast_1d(x) - g[0]) / g[2]], order=1, mode="nearest"); return o if np.ndim(x) else float(o[0])

# ---------- Trails
FIX = {"Hayburnder": "Hayburner", "Peavy X-Cut": "Peavey X-Cut", "Wiffletree Egress": "Whiffletree Egress", "Adroscoggin Glade": "Androscoggin Glade", "Doubble Runner West": "Double Runner West", "[condo access]": None}
def name(e):
    n = tag(e, "name"); n = FIX.get(n, n)
    if n and n[:3] in ("U. ", "L. "): n = {"U": "Upper", "L": "Lower"}[n[0]] + n[2:]
    return n and n.replace("X-Cut", "Crosscut")
RATE = {"novice": 0, "easy": 0, "intermediate": 1, "advanced": 2, "expert": 3, "extreme": 3}
GREEN = {"Moose Alley"}
raw = []
for e in OSM:
    if e["type"] != "way" or tag(e, "piste:type") != "downhill": continue
    L = line(e); area = tuple(L[0]) == tuple(L[-1])
    if area: continue   # these go in by themselves, in areas.py
    if at(H, *L[0]) < at(H, *L[-1]) - 2: L = L[::-1]
    length = np.hypot(*np.diff(L, axis=0).T).sum(); groom = tag(e, "piste:grooming", ""); n = name(e)
    raw.append(dict(name=n, rate=RATE.get(tag(e, "piste:difficulty"), 0), groom=groom, glade=tag(e, "gladed") == "yes" or "Glade" in (n or "") or "Can't Dog" in (n or ""), back=groom == "backcountry", pts=L, len=length))
# Pieces of one trail, end to end, become one
again = True
while again:
    again = False
    for a in raw:
        for b in raw:
            if a is not b and a["name"] and a["name"] == b["name"] and np.hypot(*(a["pts"][-1] - b["pts"][0])) < 9:
                if b["len"] > a["len"]: a["rate"], a["groom"] = b["rate"], b["groom"]
                a["pts"] = np.vstack([a["pts"], b["pts"][1:]]); a["len"] += b["len"]; raw = [t for t in raw if t is not b]; again = True; break
        if again: break
raw = [t for t in raw if t["len"] > 24]
# Joins between two trails that have no name take that of whatever they lead to
STEP = 4.0
def even(L, step=STEP, round_=2.2):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(L, axis=0).T))]; keep = np.r_[True, np.diff(d) > 1e-6]; d, L = d[keep], L[keep]; n = max(4, int(round(d[-1] / step)) + 1); s = np.linspace(0, d[-1], n); P = np.c_[np.interp(s, d, L[:, 0]), np.interp(s, d, L[:, 1])]
    if round_:   # corners of the map's straight pieces, with both ends held where they are
        for c in range(2): e = np.linspace(P[0, c], P[-1, c], n); P[:, c] = e + gaussian_filter1d(np.pad(P[:, c] - e, 12, mode="reflect", reflect_type="odd"), round_)[12:-12]
    return P
def normals(P): g = np.gradient(P, axis=0); g /= np.maximum(np.hypot(*g.T), 1e-6)[:, None]; return np.c_[-g[:, 1], g[:, 0]], g
for t in raw: t["pts"] = even(t["pts"])

# ---------- Forest, from the colours of the photographs: learned from the trails (open) and everywhere well away from them (mostly trees)
print("forest")
def looks(a, wide):
    r, g, b, n = [a[..., i] for i in range(4)]; lum = (r + g + b) / 3; ndvi = (n - r) / (n + r + 1)
    tex = np.sqrt(np.maximum(uniform_filter(lum ** 2, 5) - uniform_filter(lum, 5) ** 2, 0))
    return np.stack([blur(ndvi, wide), blur(tex, wide * 1.3) / 20, blur(g / (r + 1), wide), blur(lum, wide) / 100], -1)
def learn(F, yes, no):
    X = np.vstack([F[yes], F[no]]); y = np.r_[np.ones(yes.sum()), np.zeros(no.sum())]; mu, sd = X.mean(0), X.std(0); X = np.c_[(X - mu) / sd, np.ones(len(X))]; w = np.zeros(X.shape[1]); k = np.where(y > 0, .5 / y.sum(), .5 / (1 - y).sum())
    for _ in range(12): p = 1 / (1 + np.exp(-X @ w)); w += np.linalg.solve((X * (k * p * (1 - p))[:, None]).T @ X + 1e-6 * np.eye(len(w)), X.T @ (k * (y - p)))
    print("  told apart", round(float(((p > .5) == (y > .5)).mean()), 3)); return lambda F: 1 / (1 + np.exp(-(((F - mu) / sd) @ w[:-1] + w[-1])))
clearcut = np.vstack([t["pts"] for t in raw if t["groom"] in ("classic", "mogul") and not t["glade"]]); every = np.vstack([t["pts"] for t in raw]); tree = cKDTree(every)
G = np.stack(np.meshgrid(np.arange(0, 3520, 12), np.arange(896, 4416, 12)), -1).reshape(-1, 2)   # on the mountain itself, where the trails are
X = np.c_[fine[0] + G[:, 0] * 1.5, fine[1] + G[:, 1] * 1.5]; away = (tree.query(X)[0] > 70) & (X[:, 1] > -3000)
yes = np.zeros(A.shape[:2], bool); no = yes.copy(); yes[G[away, 1], G[away, 0]] = True; ij = ((clearcut - fine[:2]) / 1.5).round().astype(int); no[ij[:, 1], ij[:, 0]] = True
F = looks(A, 1.6); wood = learn(F, yes, no)(F).astype("f4"); wood = blur(median_filter(wood, 5), .8)
FM = looks(AM, .6); hm = HM; coarse = map_coordinates(wood, [((MID[1] + np.arange(MID[3]) * 16)[:, None] - fine[1]) / 1.5 * np.ones(MID[3]), ((MID[0] + np.arange(MID[3]) * 16)[None] - fine[0]) / 1.5 * np.ones((MID[3], 1))], order=1, mode="constant", cval=-1)
woodM = blur(learn(FM, coarse > .8, (coarse >= 0) & (coarse < .25))(FM).astype("f4"), .5); woodM = np.where(coarse >= 0, blur(np.maximum(coarse, 0), .7), woodM)
# Spruce and fir are dark in near infrared, birch and maple bright. High up there is nothing but spruce and fir.
def firs(a, h, wide): n = blur(a[..., 3], wide); return np.clip(1.25 * (1 - smooth(118, 168, n)) + .95 * smooth(760, 960, h) - .06, 0, 1)
fir, firM = firs(A, H, 5), firs(AM, HM, 1.0)

# ---------- How wide each trail is: out to the trees on both sides
for t in raw:
    P = t["pts"]; N, _ = normals(P); base = 7.0 if t["glade"] or t["back"] else 13.0; side = []
    for s in (-1, 1):
        out = np.arange(0, 60, 1.5); W = np.stack([at(wood, *(P + N * s * o).T) for o in out]); W = (W + np.vstack([W[1:], W[-1:]])) / 2; hit = np.argmax(W > .5, 0); hit = np.where(W.max(0) > .5, hit, len(out) - 1); side.append(np.minimum(out[hit], 42))
    l, r = [median_filter(s, 9, mode="nearest") for s in side]; seen = (l + r) / 2
    if t["glade"] or t["back"]: half = np.full(len(P), base); shift = np.zeros(len(P)); t["seen"] = False
    elif np.median(seen) < 5.5: half = np.full(len(P), {0: 14.0, 1: 14.0, 2: 12.0, 3: 10.0}[t["rate"]] if t["len"] > 200 else 8.0); shift = np.zeros(len(P)); t["seen"] = False   # cut since the photograph
    else: half = np.clip(seen, 5.0, 42); shift = np.clip((r - l) / 2, -12, 12); t["seen"] = True
    ends = np.minimum(1, np.minimum(np.arange(len(P)), np.arange(len(P))[::-1]) / 8); shift = gaussian_filter1d(shift, 5, mode="nearest") * ends
    t["pts"] = P + N * shift[:, None]; t["half"] = np.clip(gaussian_filter1d(half, 3.5, mode="nearest"), 5, 42)

# ---------- What each trail does to the ground: cleared, combed, or left in bumps
print("ground")
x0, z0, step, n = CORE
def paint(fn):
    im = Image.new("L", (n * 2, n * 2)); d = ImageDraw.Draw(im); fn(d, lambda P: [((x - x0) / 1.5, (z - z0) / 1.5) for x, z in P]); return np.asarray(im, "f4") / 255
def ribbon(sel, extra=0.0, value=lambda t: 255):
    def go(d, to):
        for t in sel:
            P = to(t["pts"]); h = (t["half"] + extra) / 1.5; v = value(t)
            for a, b, r in zip(P, P[1:], h): d.line([a, b], fill=v, width=max(2, int(round(2 * r)))); d.ellipse([a[0] - r, a[1] - r, a[0] + r, a[1] + r], fill=v)
    return paint(go)
nordic = paths(OSM)
for t in nordic: t["pts"] = even(np.array(t["pts"])); t["half"] = np.full(len(t["pts"]), 3.0)
cut = [t for t in raw if not t["glade"] and not t["back"]]; bumps = [t for t in cut if t["groom"] == "mogul" or t["rate"] == 3 and t["groom"] != "classic"]; combed = [t for t in cut if t["groom"] == "classic" and t["rate"] < 3 or not t["groom"] and t["rate"] < 3]
clear = blur(ribbon([t for t in cut if not t["seen"]]), 1.0); middle = ribbon([t for t in cut if t["seen"]], -2.5); groom = np.maximum(blur(ribbon(combed, -1.0), 1.6), blur(ribbon(nordic), 1.0)); mogul = blur(ribbon(bumps, -1.5), 2.0) * (1 - groom)
lifts_osm = [e for e in OSM if e["type"] == "way" and tag(e, "aerialway") in ("chair_lift", "t-bar", "magic_carpet")]
liftway = blur(paint(lambda d, to: [d.line(to(line(e)), fill=255, width=7) for e in lifts_osm]), 1.0)
wood *= (1 - clear) * (1 - blur(middle, 1.0)) * (1 - liftway) * (1 - blur(ribbon(nordic, 1.5), .8))
thin = blur(ribbon([t for t in raw if t["glade"] or t["back"]], 9.0), 4.0); wood *= 1 - .45 * thin
ROADS = {"primary": 11, "residential": 7, "service": 5, "unclassified": 7, "pedestrian": 4}; roads = [e for e in OSM if e["type"] == "way" and tag(e, "highway") in ROADS and tag(e, "area") != "yes"]; lots = [e for e in OSM if e["type"] == "way" and tag(e, "amenity") == "parking"]
paved = paint(lambda d, to: ([d.line(to(line(e)), fill=255, width=int(ROADS[tag(e, "highway")] / 1.5 + .5)) for e in roads], [d.polygon(to(line(e)), fill=255) for e in lots if len(e["geometry"]) > 3]))
water = paint(lambda d, to: [d.polygon(to(line(e)), fill=255) for e in OSM if e["type"] == "way" and tag(e, "natural") == "water" and len(e["geometry"]) > 3])
houses = [e for e in OSM if e["type"] == "way" and tag(e, "building") and len(e["geometry"]) > 3 and tag(e, "building") not in ("roof",)]
def gap(P, q):   # from a point to an outline, 0 inside it
    A, B = P, np.roll(P, -1, 0); d = B - A; t = np.clip(((q - A) * d).sum(1) / np.maximum((d * d).sum(1), 1e-9), 0, 1); up = (A[:, 1] > q[1]) != (B[:, 1] > q[1]); x = A[:, 0] + (q[1] - A[:, 1]) * d[:, 0] / np.where(d[:, 1] == 0, 1e-9, d[:, 1])
    return 0.0 if (up & (q[0] < x)).sum() % 2 else float(np.hypot(*(A + d * t[:, None] - q).T).min())
# What stands over the end of a lift is its station, which the game draws open, with the chairs going through
ends = [line(e)[k] for e in lifts_osm for k in (0, -1)]; stations = [e for e in houses if any(gap(line(e)[:-1], q) < 3 for q in ends)]; houses = [e for e in houses if e not in stations]; print("stations", [tag(e, "name") for e in stations])
built = paint(lambda d, to: [d.polygon(to(line(e)), fill=255) for e in houses])
# Car parks are mapped by their lanes alone, so the rest comes from the photographs: bare, below the lifts, and not a trail
ndvi = (A[..., 3] - A[..., 0]) / (A[..., 3] + A[..., 0] + 1); gz = fine[1] + np.arange(fine[3])[:, None] * 1.5
asphalt = binary_opening((blur(ndvi, 2) < -.02) & (wood < .3) & (gz < -2330) & (blur(ribbon(cut, 6), 1) < .1) & (blur(liftway, 4) < .05), np.ones((7, 7))); paved = np.maximum(paved, asphalt)
paved *= (groom < .3); wood *= (1 - blur(np.maximum(np.maximum(built, paved), water), 1.5))
bare = smooth(1120, 1180, H) * (1 - wood) * smooth(.35, .75, np.hypot(*np.gradient(blur(H, 1), 1.5)))
wood *= 1 - .55 * smooth(1170, 1262, H)
# Snow fills the ground in. Groomed: long and even. Bumps and woods: hollows and boulders covered, the shape kept.
soft, deep = blur(H, 1.7), blur(blur(H, 5.5), 1.0); mid = blur(H, 2.8); S = soft + (deep - soft) * np.clip(groom, 0, 1); S += (mid - S) * np.clip(mogul, 0, 1)
S += (blur(H, 4) - S) * np.clip(blur(built, 3), 0, 1)
half_ = lambda a: a.reshape(n, 2, n, 2).mean((1, 3)); down = lambda a: a[::2, ::2]
S = down(blur(S, .6))

# ---------- Lifts
print("lifts")
nodes = {e["id"]: e for e in OSM if e["type"] == "node"}
SAY = {"Sugarloaf SuperQuad": "SuperQuad", "Snubber Lower": "Snubber Lower", "Bateau T-Bar": "Bateau T-Bar"}
lifts = []
for e in lifts_osm:
    L = line(e); T = [tuple(L[i]) for i, k in enumerate(e["nodes"]) if tag(nodes.get(k, {}), "aerialway") == "pylon"]
    if at(H, *L[0]) > at(H, *L[-1]): L = L[::-1]; T = T[::-1]
    a, b = L[0], L[-1]; ln = float(np.hypot(*(b - a))); kind = {"chair_lift": "chair", "t-bar": "tbar", "magic_carpet": "carpet"}[tag(e, "aerialway")]
    if len(T) < 2 and kind != "carpet": k = max(3, int(ln / 85)); T = [tuple(a + (b - a) * (i + .5) / k) for i in range(k)]
    nm = FIX.get(tag(e, "name"), tag(e, "name")); seats = int(tag(e, "aerialway:occupancy", 1)); mins = float(tag(e, "aerialway:duration", 0) or 0) or round(ln / (2.3 if kind == "chair" else 2.0 if kind == "tbar" else .7) / 60, 1)
    lifts.append(dict(name=SAY.get(nm, nm), kind=kind, seats=seats, minutes=mins, a=[round(float(v), 1) for v in a], b=[round(float(v), 1) for v in b], rise=round(float(at(H, *b) - at(H, *a))), length=round(ln), towers=[[round(float(v), 1) for v in t] for t in T]))
lifts.sort(key=lambda l: -l["rise"])

# ---------- A run for every trail: from a lift above it, down through its own lower parts, to a lift at the base
print("runs")
nodesP, owner = [], []
for i, t in enumerate(raw):
    for p in t["pts"]: nodesP.append(p); owner.append(i)
nodesP = np.array(nodesP); owner = np.array(owner); first = {i: int(np.argmax(owner == i)) for i in range(len(raw))}; last = {i: first[i] + len(t["pts"]) - 1 for i, t in enumerate(raw)}; K = cKDTree(nodesP); hn = at(H, *nodesP.T); halves = np.concatenate([t["half"] for t in raw])
stem = lambda n: re.sub(r"^(Upper|Middle|Lower|Old) | Extension$| Trail$| \\(.*\\)$| \\d$", "", n) if n else None
stems = [stem(t["name"]) for t in raw]; wild = [t["glade"] or t["back"] for t in raw]
def toll(i): return 3.0 if wild[i] else [1.0, 1.0, 1.3, 1.9][raw[i]["rate"]] * (1.2 if raw[i]["groom"] == "mogul" else 1)
def downhill(a, b):   # how much of a climb there is going straight from one point to another
    t = np.linspace(0, 1, max(3, int(np.hypot(*(nodesP[b] - nodesP[a])) / 6)))[:, None]; h = at(H, *(nodesP[a] + (nodesP[b] - nodesP[a]) * t).T); return float((h - np.minimum.accumulate(h)).max()) < 1.2
edges = collections.defaultdict(list)
for q in range(len(nodesP)):
    i = owner[q]
    if q < last[i]: edges[q].append((q + 1, STEP * toll(i) + 60 * max(0.0, float(hn[q + 1] - hn[q]))))
    for p in K.query_ball_point(nodesP[q], 26):
        j = owner[p]
        if j != i:
            d = float(np.hypot(*(nodesP[p] - nodesP[q])))
            if d < max(9, .8 * min(halves[p] + 3, halves[q] + 3, 26)) and hn[p] < hn[q] + 1.0: edges[q].append((p, (10 if stems[i] and stems[i] == stems[j] else 60) + 4 * d))
    if q == last[i] and wild[i]:   # out of the woods, straight down to whatever is there
        for p in K.query_ball_point(nodesP[q], 420):
            d = float(np.hypot(*(nodesP[p] - nodesP[q])))
            if owner[p] != i and hn[p] < hn[q] - .08 * d and downhill(q, p): edges[q].append((p, 80 + 5 * d))
    if q == first[i] and wild[i]:
        for p in K.query_ball_point(nodesP[q], 300):
            d = float(np.hypot(*(nodesP[p] - nodesP[q])))
            if owner[p] != i and hn[p] > hn[q] + .03 * d and downhill(p, q): edges[p].append((q, 80 + 5 * d))
back = collections.defaultdict(list)
for a, L in edges.items():
    for b, c in L: back[b].append((a, c))
def spread(seeds, E):
    best = dict(seeds); prev = {}; heap = [(c, q) for q, c in seeds.items()]; heapq.heapify(heap)
    while heap:
        c, q = heapq.heappop(heap)
        if c > best[q]: continue
        for p, w in E[q]:
            if c + w < best.get(p, 1e18): best[p] = c + w; prev[p] = q; heapq.heappush(heap, (c + w, p))
    return best, prev
real = [l for l in lifts if l["kind"] != "carpet"]; base = [l for l in real if l["name"] not in ("Skyline", "Timberline", "Bateau T-Bar", "Double Runner West")]
tops, foots = {}, {}
for l in real:
    for q in K.query_ball_point(l["b"], 210):
        if hn[q] < at(H, *l["b"]) + 4: tops[q] = min(tops.get(q, 1e9), 4 * float(np.hypot(*(nodesP[q] - l["b"]))))
for l in base:
    for q in K.query_ball_point(l["a"], 230):
        if hn[q] > at(H, *l["a"]) - 4: foots[q] = min(foots.get(q, 1e9), 8 * float(np.hypot(*(nodesP[q] - l["a"]))))
up, upprev = spread(tops, edges); dn, dnprev = spread(foots, back)
def chase(prev, q):
    out = [q]
    while q in prev: q = prev[q]; out.append(q)
    return out
def follows(i, down):   # the next part of the same trail, above or below
    e = nodesP[last[i] if down else first[i]]; best = None
    for j in range(len(raw)):
        if j == i or not stems[i] or stems[j] != stems[i] or not down and raw[j]["rate"] > raw[i]["rate"]: continue
        P = raw[j]["pts"]; k = int(np.argmin(np.hypot(*(P - e).T))); d = float(np.hypot(*(P[k] - e)))
        if d < 30 and (len(P) - k > 10 if down else k > 10) and (best is None or d < best[2]): best = (j, k, d)
    return best
short = []
for i, t in enumerate(raw):
    ids = list(range(first[i], last[i] + 1)); seen = {i}; j = i
    while (f := follows(j, True)) and f[0] not in seen: j = f[0]; seen.add(j); ids += range(first[j] + f[1], last[j] + 1)
    j = i
    while (f := follows(j, False)) and f[0] not in seen: j = f[0]; seen.add(j); ids = list(range(first[j], first[j] + f[1] + 1)) + ids
    k = len(ids); ins = [m for m in range(max(1, min(k // 4, 60))) if ids[m] in up]; outs = [m for m in range(k - max(1, min(k // 4, 60)), k) if ids[m] in dn]; head, tail = [], []; m0, m1 = 0, k - 1
    if ins: m0 = min(ins, key=lambda m: up[ids[m]] + 8 * STEP * m); head = chase(upprev, ids[m0])[::-1][:-1]
    if outs: m1 = min(outs, key=lambda m: dn[ids[m]] + 8 * STEP * (k - 1 - m)); tail = chase(dnprev, ids[m1])[1:]
    if not ins or not outs: short.append((t["name"], "in" * (not ins), "out" * (not outs)))
    ids = head + ids[m0:m1 + 1] + tail; P = nodesP[ids]; hw = halves[ids]; who = owner[ids]
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; keep = np.r_[True, np.diff(d) > .5]; P, hw, who, d = P[keep], hw[keep], who[keep], d[keep]; m = max(24, int(d[-1] / STEP) + 1); s = np.linspace(0, d[-1], m); Q = np.c_[np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])]; hw = np.interp(s, d, hw); who = who[np.minimum(np.searchsorted(d, s), len(who) - 1)]
    for c in range(2): e = np.linspace(Q[0, c], Q[-1, c], m); Q[:, c] = e + gaussian_filter1d(np.pad(Q[:, c] - e, 20, mode="reflect", reflect_type="odd"), 3.0)[20:-20]
    Q = even(Q, STEP, 0); hw = np.interp(np.linspace(0, 1, len(Q)), np.linspace(0, 1, m), hw); who = who[np.round(np.linspace(0, m - 1, len(Q))).astype(int)]
    near = lambda P, key, L, far: min(((float(np.hypot(*(np.array(l[key]) - P))), l["name"]) for l in L if np.hypot(*(np.array(l[key]) - P)) < far), default=(0, None))
    t["run"] = dict(pts=Q, half=gaussian_filter1d(hw, 3, mode="nearest"), via=[int(w) for j, w in enumerate(who) if j == 0 or who[j - 1] != w], up=near(Q[0], "b", real, 215), down=near(Q[-1], "a", base, 260))
print("  no lift above or below:", short)

# ---------- Out it goes
def pack(a):   # each height as the error of guessing it from its neighbours
    q = np.round(a / .05).astype("i4"); assert q.min() >= 0 and q.max() < 65536, (a.min(), a.max()); g = np.zeros_like(q); g[1:, 1:] = q[1:, :-1] + q[:-1, 1:] - q[:-1, :-1]; g[0, 1:] = q[0, :-1]; g[1:, 0] = q[:-1, 0]
    r = ((q - g + 32768) % 65536 - 32768); z = np.where(r >= 0, 2 * r, -2 * r - 1).astype("u2"); return (z & 255).astype("u1").tobytes() + (z >> 8).astype("u1").tobytes()
nib = lambda a: np.clip(np.round(np.clip(a, 0, 1) * 15), 0, 15).astype("u1"); two = lambda a, b: (nib(a) << 4 | nib(b)).tobytes()
def lakes(h, step, least):
    g = np.hypot(*np.gradient(h, step)); L, k = label(binary_opening(g < .0025, np.ones((3, 3)))); size = np.bincount(L.ravel()); return (size[L] > least) & (L > 0)
W = half_(np.maximum(water, 0)) > .5; cls = np.zeros((n, n), "u1"); cls[half_(paved) > .4] = 1; cls[down(bare) > .45] = 3; cls[W] = 2; cls[half_(built) > .4] = 4
lakeM, lakeF = lakes(HM, 16, 60), lakes(HF, 64, 8); woodM[blur(lakeM.astype("f4"), .8) > .4] = 0; woodF = np.where(blur(lakeF.astype("f4"), .6) > .4, 0, .92) * (1 - .8 * smooth(1130, 1230, HF)); firF = np.clip(.45 + .5 * smooth(650, 950, HF) + .25 * np.sin(HF / 37), 0, 1)
woodM = woodM * (1 - .55 * smooth(1150, 1260, HM))
body = b""
def add(b): global body; body += struct.pack("<I", len(b)) + b + b"\0" * (-len(b) % 4)
add(pack(S)); add(two(down(blur(wood, 1)), down(fir))); add(two(half_(groom), half_(mogul))); add(cls.tobytes())
add(pack(blur(HM, .5))); add(two(woodM, firM)); add(lakeM.astype("u1").tobytes()); add(pack(HF)); add(two(woodF, firF)); add(lakeF.astype("u1").tobytes())
curve = lambda P, h: np.c_[P, h].astype("<f4").tobytes(); T = struct.pack("<I", len(raw)); R = struct.pack("<I", len(raw))
PARKS = {"Skybound": 1, "Spurline": 2, "Stomping Ground": 3, "Haywire": 4}   # the resort's terrain parks, by size of what is in them
for t in raw: T += struct.pack("<5I", len(t["pts"]), t["rate"] | PARKS.get(t["name"], 0) << 8, int(t["groom"] == "mogul" or t in bumps), int(t["glade"]), int(t["back"])) + curve(t["pts"], t["half"]); R += struct.pack("<I", len(t["run"]["pts"])) + curve(t["run"]["pts"], t["run"]["half"])
L = struct.pack("<I", len(lifts))
for l in lifts: L += struct.pack("<4f2I", *l["a"], *l["b"], ["chair", "tbar", "carpet"].index(l["kind"]), len(l["towers"])) + np.array(l["towers"], "<f4").reshape(-1, 2).tobytes()
add(T); add(R); add(L); os.makedirs(PUBLIC, exist_ok=True); z = gzip.compress(body, 9, mtime=0); open(os.path.join(PUBLIC, "mountain.bin.gz"), "wb").write(z)
print("mountain.bin.gz", len(z) // 1024, "KB of", len(body) // 1024)
def house(e):
    P = line(e)[:-1]; a = .5 * abs(np.dot(P[:, 0], np.roll(P[:, 1], 1)) - np.dot(P[:, 1], np.roll(P[:, 0], 1))); c = P.mean(0); lv = tag(e, "building:levels"); k = tag(e, "building"); nm = tag(e, "name")
    tall = float(lv) * 3 + 1 if lv else 26.0 if nm == "Sugarloaf Mountain Hotel" else 13.0 if k == "apartments" or a > 900 else 9.0 if a > 300 else 6.0 if a > 110 else 4.2 if a > 45 else 3.0
    return [nm or 0, round(tall, 1), [round(float(v), 1) for v in P.ravel()]] if a > 12 else None
box = lambda P: (x0 + 30 < P[:, 0].min() and P[:, 0].max() < x0 + 3 * n - 30 and z0 + 30 < P[:, 1].min() and P[:, 1].max() < z0 + 3 * n - 30)
peaks = [[tag(e, "name"), round(xz(e["lat"], e["lon"])[0]), round(xz(e["lat"], e["lon"])[1])] for e in OSM if e["type"] == "node" and tag(e, "natural") == "peak" and tag(e, "name")]
info = dict(lat=LAT0, lon=LON0, core=CORE, mid=MID, far=FAR, summit=round(float(H.max()), 1), base=round(min(float(at(H, *l["a"])) for l in lifts), 1), lifts=lifts, peaks=peaks, buildings=[h for h in (house(e) for e in houses if box(line(e))) if h],
    trails=[dict(name=t["name"], rate=t["rate"], bumps=int(t["groom"] == "mogul" or t in bumps), glade=int(t["glade"]), back=int(t["back"]), park=PARKS.get(t["name"], 0), len=round(float(t["len"])), drop=round(float(at(H, *t["pts"][0]) - at(H, *t["pts"][-1]))), run=dict(via=t["run"]["via"], up=t["run"]["up"][1], down=t["run"]["down"][1], len=round((len(t["run"]["pts"]) - 1) * STEP), drop=round(float(at(H, *t["run"]["pts"][0]) - at(H, *t["run"]["pts"][-1]))))) for t in raw])
info["areas"] = areas(OSM); info["paths"] = [dict(name=t["name"], rate=t["rate"], len=t["len"], pts=[round(float(v), 1) for v in t["pts"][sorted({*range(0, len(t["pts"]), 2), len(t["pts"]) - 1})].ravel()]) for t in nordic]
json.dump(info, open(os.path.join(PUBLIC, "mountain.json"), "w"), separators=(",", ":"), ensure_ascii=False); print("mountain.json", os.path.getsize(os.path.join(PUBLIC, "mountain.json")) // 1024, "KB;", len(raw), "trails", len(lifts), "lifts", len(info["buildings"]), "buildings", sum(t["seen"] for t in raw), "measured")
if len(sys.argv) > 2:   # pictures to check by eye
    D = sys.argv[2]; os.makedirs(D, exist_ok=True); g = np.gradient(S, 3); sh = np.clip((1 + .8 * g[1] + .8 * g[0]) / np.sqrt(1 + g[0] ** 2 + g[1] ** 2), .2, 1.4); w = down(wood)[..., None]; f = down(fir)[..., None]; c = np.array([250, 252, 255]) * (1 - w) + w * (np.array([120, 100, 90]) * (1 - f) + np.array([40, 75, 55]) * f)
    c = np.where((cls == 1)[..., None], [120, 120, 125], c); c = np.where((cls == 2)[..., None], [120, 170, 220], c); c = np.where((cls == 3)[..., None], [150, 130, 110], c); c = np.where((cls == 4)[..., None], [180, 60, 40], c); Image.fromarray(np.clip(c * sh[..., None], 0, 255).astype("u1")).save(os.path.join(D, "look.png"))
    for t in raw: r = t["run"]; print(f'{t["name"]} [{t["rate"]}] {np.median(t["half"]):.0f}m half; run {(len(r["pts"]) - 1) * STEP:.0f} m: {r["up"][1]} ({r["up"][0]:.0f}) > ' + " > ".join(str(raw[v]["name"]) for v in r["via"]) + f' > {r["down"][1]} ({r["down"][0]:.0f})')
