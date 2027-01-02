"""One flat local frame for everything: metres east (x) and south (z) of the summit of Sugarloaf."""
import math
LAT0, LON0 = 45.0318106, -70.3131008
_p = math.radians(45.05)
MX = 111412.84 * math.cos(_p) - 93.5 * math.cos(3 * _p) + 0.118 * math.cos(5 * _p)
MY = 111132.92 - 559.82 * math.cos(2 * _p) + 1.175 * math.cos(4 * _p)
def xz(lat, lon): return (lon - LON0) * MX, -(lat - LAT0) * MY
def ll(x, z): return LAT0 - z / MY, LON0 + x / MX
def bbox(x0, z0, x1, z1):
    a, b = ll(x0, z1), ll(x1, z0)
    return f"{a[1]:.8f},{a[0]:.8f},{b[1]:.8f},{b[0]:.8f}"
# The three grids: first sample, spacing in metres, samples to a side
CORE = (-2304, -5856, 3, 2208)
MID = (-9216, -9216, 16, 1153)
FAR = (-34560, -34560, 64, 1081)
