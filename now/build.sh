#!/bin/sh
# Builds the engine for the browser. Needs Rust with the wasm32-unknown-unknown target.
set -e
cd "$(dirname "$0")/core"
export PATH="$HOME/.cargo/bin:$PATH"
cargo build --release --lib --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/now_core.wasm ../web/public/now.wasm
cargo run --release --bin render -- fields > target/fields.js && mv target/fields.js ../web/src/fields.js
ls -la ../web/public/now.wasm | awk '{print "now.wasm", $5, "bytes"}'
