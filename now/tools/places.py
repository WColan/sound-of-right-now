"""Towns for the offline version: python3 -I tools/places.py data/raw/x_cities/cities5000.txt artifact/places.json
Source: GeoNames cities5000 (CC BY 4.0). Rows are largest first: name|state|country|lat|lon|zone"""
import json, sys
zones, rows = {}, []
for line in open(sys.argv[1], encoding='utf-8'):
    c = line.rstrip('\n').split('\t')
    if len(c) < 18 or not c[17]: continue
    z = zones.setdefault(c[17], len(zones))
    state = c[10] if c[8] == 'US' else ''
    rows.append((int(c[14] or 0), '|'.join([c[1].replace('|', ' '), state, c[8], f'{float(c[4]):.2f}', f'{float(c[5]):.2f}', str(z)])))
rows.sort(key=lambda r: -r[0])
json.dump({'zones': list(zones), 'rows': [r[1] for r in rows]}, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), indent=0)
print(len(rows), 'towns,', len(zones), 'zones')
