# Mapper 07a · Pipette v0.6.4 Web 起動検証

非公式のファイル専用試験。roBaish / moNa2 共用定義と一致する 8×5×11 の Vial protocol 6 の .vil を読み、上部の「コピーを保存」でキー配列だけを別ファイルに反映する。接続や本体書込は行わない。06cのJSONは対象外。他の編集機能・同期・常駐・分析・ツールバー内の保存は今回の検証範囲外。既存のファイルとUF2は保存しておくこと。

変更箇所はブラウザ用エントリ、ローカル設定とファイル処理、専用の開始画面、初期倍率、コピー出力。公式のApp、編集画面、Undo/Redo、キーコード変換を使用。入力時にUIDと構成・主要項目の再変換を確認するため、未対応形式や表記の正規化だけでも拒否する場合がある。保存時は元のlayout以外のテキストを保持する。Vial UIDは個体を識別しない。

## 出典とライセンス

- [Pipette Desktop v0.6.4](https://github.com/darakuneko/pipette-desktop/tree/7dddc745c249e75f8391c585210def92c38bce6c) のReact/TypeScriptを使用。
- [Pipette Web派生版](https://github.com/Tymon3310/pipette-desktop/tree/1dad399afe9b613b59b8f95f7c8393ef0010d384) の src/web/file-io.ts と storage.ts を使用。WebHID、Keychron、DFUは取り込まない。
- 変更版Webアプリは GPL-3.0-or-later。原著作権と各ファイルのSPDX表示を維持する。対応するソースはプレビューと同じ場所の source.zip から取得できる。Webアプリの変更でRMKファームのライセンスは変更しない。

## 再現

パッチから組み立てる場合はこのフォルダで sh prepare.sh 公式のgitディレクトリ 派生版のgitディレクトリ 新規出力先 を実行する。両方の固定コミットが必要。source.zip の場合は展開するだけでよい。

出力先で Node 24 と npm を使用する。

```sh
npm ci --ignore-scripts
node_modules/.bin/vite build --config vite.tauri.config.ts
cp out-tauri/renderer/tauri.html out-tauri/renderer/index.html
```

out-tauri/renderer に source.zip も置き、同一オリジンで配信する。検証時は Playwright Python と /usr/bin/chromium を使って次を実行。

```sh
python3 verify.py http://127.0.0.1:3000/07a/ /path/to/roBa-rmk/config/261109_robaish.vil
```
