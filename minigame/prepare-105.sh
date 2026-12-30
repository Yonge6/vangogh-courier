#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
revision=c1d3e2818bcf9ef046e2998a02a3ca4b6c32dadb
if ! git cat-file -e "$revision^{commit}"; then
    echo "Missing H5 v124. Use a full clone or fetch the main branch history." >&2
    exit 1
fi
source_dir=$(mktemp -d "$PWD/.build-source-XXXXXXXX")
trap 'rm -rf "$source_dir"' EXIT
git -C .. archive "$revision" -- index.html game3d.js paintings.js shops.js vendor assets | tar -x -C "$source_dir"
export WECHAT_MINIGAME_H5_SOURCE="$source_dir"
export WECHAT_MINIGAME_OUTPUT="${WECHAT_MINIGAME_OUTPUT:-$PWD/.build-105}"
export WECHAT_MINIGAME_NAME="${WECHAT_MINIGAME_NAME:-星涡信使梵高之旅}"
node build.mjs
