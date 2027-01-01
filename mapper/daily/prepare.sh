#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Usage: sh prepare.sh /path/to/upstream /path/to/fork NEW_DIRECTORY
set -eu
here=$(CDPATH='' cd "$(dirname "$0")" && pwd)
up=7dddc745c249e75f8391c585210def92c38bce6c
web=1dad399afe9b613b59b8f95f7c8393ef0010d384
mkdir "$3"
git -C "$1" archive "$up" src vite.tauri.config.ts LICENSE LICENSES | tar -xf - -C "$3"
git -C "$2" archive "$web" src/web/storage.ts src/web/file-io.ts | tar -xf - -C "$3"
cp "$here"/package*.json "$here"/README.md "$here"/START.txt "$here"/verify.py "$3"/
cp "$here"/tablet.css "$here"/mapper-main.ts "$3"/src/renderer/
cp "$here"/ja.json "$3"/src/renderer/i18n/locales/mapper-ja.json
cp "$here"/ble.js "$here"/mapper.tsx "$here"/install.ts "$3"/src/web/
cp "$here"/../../vial.json "$3"/src/web/definition.json
cd "$3"
patch -p1 < "$here/renderer.patch"
