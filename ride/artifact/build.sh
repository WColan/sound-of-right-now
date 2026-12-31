#!/bin/sh
# Assembles the offline version for a Claude artifact in ride/dist-artifact. Run ../build.sh first.
set -e
cd "$(dirname "$0")/.."
npx vite build web --mode artifact
D=dist-artifact
cp ../now/artifact/places.json $D/
# This version has no live data, so its sources list leaves that part out
sed -i '' '/<h2>Live/,/<\/dl>/d' $D/sources.html; if grep -q 'Open-Meteo' $D/sources.html; then exit 1; fi
# As JSON, because .gz files are only served as downloads
python3 -c "import base64,json;json.dump({'gz':base64.b64encode(open('$D/world.bin.gz','rb').read()).decode()},open('$D/world.json','w'))"
rm $D/world.bin.gz
sed -i '' 's/ crossorigin//g' $D/index.html
if grep -rlE 'open-meteo|gbif|bigdatacloud|usgs' $D/assets; then echo 'A file still contacts the network'; exit 1; fi
find $D -type f -exec ls -l {} + | awk '{print $5, $9}'
