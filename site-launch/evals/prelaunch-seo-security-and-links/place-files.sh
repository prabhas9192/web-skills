#!/usr/bin/env bash
set -euo pipefail
DEST="${1:-.}"
cp -R files/. "$DEST/"
