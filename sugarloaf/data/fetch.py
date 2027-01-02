"""Downloads everything the mountain is made from into a folder outside the repository.  python fetch.py <folder>
Elevation: USGS 3DEP. Aerial photographs: USDA NAIP, through the USGS. Both are in the public domain. Trails, lifts, buildings, roads: OpenStreetMap, ODbL."""
import os, subprocess, sys
from geo import bbox
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
DEM = "https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage"
AIR = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage"
F32 = "format=tiff&pixelType=F32&noDataInterpretation=esriNoDataMatchAny&interpolation=RSP_BilinearInterpolation"
U8 = "format=tiff&pixelType=U8&bandIds=0,1,2,3"
def curl(out, *args):
    p = os.path.join(OUT, out)
    if os.path.exists(p): return
    for _ in range(4):
        r = subprocess.run(["curl", "-sS", "-m", "280", "-A", "ski-map-builder/1.0", "-o", p + ".part", "-w", "%{http_code} %{content_type}", *args], capture_output=True, text=True)
        if r.stdout.startswith("200") and "html" not in r.stdout: os.rename(p + ".part", p); print(out, r.stdout, flush=True); return
    sys.exit(f"{out}: {r.stdout} {r.stderr}")
def image(url, out, box, n, extra, m=None): curl(out, f"{url}?bbox={box}&bboxSR=4326&imageSR=4326&size={n},{m or n}&f=image&{extra}")
for i in range(2):
    for j in range(2):
        a, b = -2304 + i * 2640, -4512 + j * 2640
        image(DEM, f"dem_{i}{j}.tif", bbox(a, b, a + 2640, b + 2640), 1760, F32); image(AIR, f"naip_{i}{j}.tif", bbox(a, b, a + 2640, b + 2640), 2640, U8)
        a, b = -9600 + i * 9600, -9600 + j * 9600
        image(AIR, f"naipmid_{i}{j}.tif", bbox(a, b, a + 9600, b + 9600), 1200, U8)
# North and east of those, for the Outdoor Center and its trails
for k, (a, b, w, h) in enumerate([(-2304, -5856, 2640, 1344), (336, -5856, 2640, 1344), (2976, -5856, 1344, 1344), (2976, -4512, 1344, 2640), (2976, -1872, 1344, 2640)]):
    image(DEM, f"dem_n{k}.tif", bbox(a, b, a + w, b + h), round(w / 1.5), F32, round(h / 1.5)); image(AIR, f"naip_n{k}.tif", bbox(a, b, a + w, b + h), w, U8, h)
image(DEM, "mid.tif", bbox(-9600, -9600, 9600, 9600), 1280, F32); image(DEM, "far.tif", bbox(-36000, -36000, 36000, 36000), 1200, F32)
B = "45.02,-70.36,45.09,-70.25"
curl("osm.json", "--data-urlencode", f'data=[out:json][timeout:120];(way["piste:type"]({B});way["aerialway"]({B});node["aerialway"]({B});way["building"]({B});way["highway"]({B});way["amenity"="parking"]({B});way["natural"]({B});node["natural"="peak"](44.95,-70.45,45.2,-70.15););out body geom;', "https://overpass-api.de/api/interpreter")
