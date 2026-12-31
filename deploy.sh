#!/bin/sh
# Builds Sound of Now, SNOW or Sugarloaf and puts it on its own Vercel project. Never touches this repository's main app.
# Only the built files are sent, from a folder outside git, so no history or author goes with them.
set -e
cd "$(dirname "$0")"
case "$1" in
  now) NAME=sound-of-now; OUT=now/dist; V=$(cat now/VERSION)
    [ -d node_modules ] || npm ci
    node_modules/.bin/vite build now/web;;
  snow) NAME=snow-now; OUT=ride/dist; V=$(cat ride/VERSION)
    [ -d ride/node_modules ] || npm --prefix ride ci
    sh ride/build.sh # the engine and map are not kept in git
    npm --prefix ride run build;;
  sugarloaf) NAME=snow-loaf; OUT=sugarloaf/dist; V=$(cat sugarloaf/VERSION)
    [ -d sugarloaf/node_modules ] || npm --prefix sugarloaf ci
    sh sugarloaf/build.sh # the engine is not kept in git
    npm --prefix sugarloaf run build
    [ -f "$OUT/mountain.bin.gz" ] && [ -f "$OUT/mountain.json" ];;
  *) echo "sh deploy.sh now|snow|sugarloaf"; exit 1;;
esac
echo "$NAME $V"
[ -f "$OUT/sources.html" ] && [ -f "$OUT/world.bin.gz" ] && [ -f "$OUT/now.wasm" ]
D=$(mktemp -d)/$NAME; mkdir "$D"; cp -R "$OUT"/. "$D"/
cat > "$D/vercel.json" <<'J'
{ "framework": null, "buildCommand": null, "installCommand": null, "outputDirectory": ".",
  "headers": [
    { "source": "/(.*)", "headers": [{ "key": "X-Content-Type-Options", "value": "nosniff" }, { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }] },
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] }
  ] }
J
cd "$D"
TEAM=wcolan-6626s-projects
vercel project inspect "$NAME" --scope $TEAM >/dev/null 2>&1 || vercel project create "$NAME" --scope $TEAM
vercel link --yes --project "$NAME" --scope $TEAM
grep -q "\"projectName\":\"$NAME\"" .vercel/project.json
vercel deploy --prod --yes --scope $TEAM
