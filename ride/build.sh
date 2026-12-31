#!/bin/sh
# Builds the game and sound engines into one WebAssembly file. Needs Rust with the wasm32-unknown-unknown target.
# It exports everything Sound of Now's engine does, so it takes that file's name and its audio code works unchanged.
set -e
cd "$(dirname "$0")/core"
export PATH="$HOME/.cargo/bin:$PATH"
cargo build --release --lib --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/ride_core.wasm ../web/public/now.wasm
cp ../../now/web/public/world.bin.gz ../../now/web/public/sources.html ../web/public/
ls -l ../web/public/now.wasm | awk '{print "now.wasm", $5, "bytes"}'
