#!/bin/sh
# Assembles the offline version for a Claude artifact in now/dist-artifact: the live app's own files,
# with data.js and place.js replaced by ones that need no network and no location permission.
set -e
cd "$(dirname "$0")/.."
rm -rf dist-artifact; mkdir -p dist-artifact/src
cp web/src/*.js web/src/style.css dist-artifact/src/
cp artifact/data.js artifact/place.js artifact/map.js dist-artifact/src/
cp artifact/index.html artifact/places.json web/public/now.wasm web/public/worklet.js web/public/sources.html dist-artifact/
# This version has no live data, so its sources list leaves that part out
sed -i '' '/<h2>Live/,/<\/dl>/d' dist-artifact/sources.html; if grep -q 'Open-Meteo' dist-artifact/sources.html; then exit 1; fi
# As JSON, because .gz files are only served as downloads
python3 -c "import base64,json;json.dump({'gz':base64.b64encode(open('web/public/world.bin.gz','rb').read()).decode()},open('dist-artifact/world.json','w'))"
sed -i '' 's/world\.bin\.gz/world.json/' dist-artifact/src/atlas.js; grep -q world.json dist-artifact/src/atlas.js
if grep -rlE 'fetch\(.?https?:' dist-artifact/src; then echo 'A file still contacts the network'; exit 1; fi
find dist-artifact -type f -exec ls -l {} + | awk '{print $5, $9}'
