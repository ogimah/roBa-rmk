# Mapper daily · roBaish / moNa2

操作は START.txt 参照。実機書込は08同士のみ。BLE接続時に取得した状態と、再解除後の全2640バイトが異なる場合は中止。変更語だけを昇順で送り、位置と値の応答を確認後に件数を指定して確定。ファーム側も現在値と変更内容を検査し、RMKの既存設定APIを通して順次保存する。読戻しはRAM上の値であり、電源断時の一括性は保証しない。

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
python3 verify.py http://127.0.0.1:3000/daily/ /path/to/roBa-rmk/config/261109_robaish.vil
```

## Pipette v0.6.4 との互換範囲

- 配列440枠、回転8組、TD32、Combo8、Override32、設定10、マクロ32（512バイト）、レイアウト値を対象にする。TDは単打、長押し、二打、タップホールドと時間を保持。マクロ変更だけではBLE名の適用操作は実行しない。
- RMKの変換で往復できないキー、対象外レイヤー、EEPROM消去キーの新規割当、TD内部に表現できないアクション、レイヤー限定Comboの変更などは拒否。独自形式のすべてを再現できるわけではない。
- 復元は編集中の内容を置換する。BLE使用時は.vilの未定義枠・レイアウト-1・空のOverride一覧は接続時の値を維持。未知のトップレベル項目と64ビットUIDはコピー元のまま保持。マクロを含むバックアップは公開しない。
- デスクトップ依存の同期、Hub、常駐、自動更新、打鍵分析は未統合。ブラウザはPipetteファイルモードを使用し、BLEの物理解除は保存直前にも必要。実機保存には上段の専用ボタンを使う。
- verify.py は疑似BLEと実際のWeb画面を使用する。追加設定の一括試験は編集済みの.vilを復元して行い、各タブの全タッチ操作や実機上でのフラッシュ永続性は検証しない。


「差分」は読込時（本体保存後はその保存時）の設定を比較元にする。再接続前の保存値は要約しか保存しないので、再接続後に以前の差分の内訳を見るには「ファイルと比較」から保存済みの .vil または06c JSONを選ぶ。比較は表示専用。マクロ内容は明示的に表示するまで隠す。

## 日常利用向け変更
08ファームを継続利用。試験ボタンと誤解を招くファイルモード・ロック表示を外し、主要操作を日本語化。Pipetteの一部の英語表示は残る。下書きはオプトインのsessionStorage。前回の照合用には機器別に正規化済み設定のSHA-256を保持する。既存タブ内で同一オリジンから再接続するときのみ使用する。

### ブラウザの保存コマンドをRMKで再生する（開発リポジトリ内）

Linux x86_64、上記のブラウザ試験環境、Rust、gesture-host のロック済み依存キャッシュを使用。リポジトリ直下で実行する。

```sh
python3 mapper/daily/verify_host.py http://127.0.0.1:3000/daily/ config/261109_robaish.vil
```

合成設定の8項目をまとめて変更し、元に戻す。各方向で画面から送られた12バイト列を一時ビルドしたRMKの Stage と commit_mapper に渡し、capture の全2640バイトを照合する。重複、件数不一致、範囲外レイヤー、古い状態からの更新も拒否されることを確認する。無線区間とフラッシュへの永続化は対象外。実機への接続・書き込みは行わない。
