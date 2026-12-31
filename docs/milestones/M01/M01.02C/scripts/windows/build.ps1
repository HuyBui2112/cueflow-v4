$ErrorActionPreference = "Stop"
$root = (Resolve-Path "$PSScriptRoot/../../../../../..").Path
$target = "$root/target"
$tmp = "$target/m0102c"
New-Item -ItemType Directory -Force "$tmp/icons" | Out-Null
Copy-Item "$root/apps/desktop/src-tauri/icons/icon.ico" "$tmp/icons/"
foreach ($file in "src", "Cargo.toml", "build.rs", "tauri.conf.json") {
    Copy-Item "$PSScriptRoot/$file" $tmp -Recurse -Force
}
cargo build --offline --manifest-path "$tmp/Cargo.toml" --target-dir $target
if ($LASTEXITCODE) { throw "Build failed" }
