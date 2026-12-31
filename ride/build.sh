#!/bin/sh
# Builds the game and sound engines into one WebAssembly file. Needs Rust with the wasm32-unknown-unknown target.
# It exports everything Sound of Now's engine does, so it takes that file's name and its audio code works unchanged.
set -e
cd "$(dirname "$0")/core"
export PATH="$HOME/.cargo/bin:$PATH"
# Where this folder and Rust's packages are on this computer stays out of the file. The separator is needed because a folder's name may have a space in it.
CARGO_ENCODED_RUSTFLAGS=$(printf -- '--remap-path-prefix=%s=home\037--remap-path-prefix=%s=.' "$HOME" "$(cd ../.. && pwd)")
export CARGO_ENCODED_RUSTFLAGS
cargo build --release --lib --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/ride_core.wasm ../web/public/now.wasm
cp ../../now/web/public/world.bin.gz ../../now/web/public/sources.html ../web/public/
ls -l ../web/public/now.wasm | awk '{print "now.wasm", $5, "bytes"}'
