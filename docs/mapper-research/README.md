# Mapper 07 技術選定メモ

## 推奨

公式Pipette v0.6.4のReact画面・設定モデル・ファイル変換を基準に、Tymon3310版のWeb起動、ファイル入出力、ブラウザ保存を選択移植する。キーボード接続にはMapper専用の実装を設ける。まずこの組合せで小規模な互換性試験を行う。移植本体は未着手。

[現行計画](../../mapper/ROADMAP.md)は達成機能と合格条件を定めたもので、07のコード流用元は未指定。06までは既存RMKを拡張し、Web側はMapper固有のHTMLとJSで作成した。03〜06eと既存の復旧手順を残す。moNa2で06eは配列440、回転8、TD32、Combo8、本体設定10、レイアウト1、マクロ32、Override32が.vilと一致。ファイルの読取照合実績であり、全設定の書戻しやroBaishの実機試験は別途必要。

## 比較

初期はiPad上で配列を表示・編集・ファイル保存できるまで、長期はPipette全機能が対象。工数とCodex利用量は改修範囲からの相対評価で、消費率の実測ではない。

|方式|初期工数|再利用できるもの|長期保守・互換性|利用量の見込み|
|---|---|---|---|---|
|現行Mapperを独自拡張|1機能なら小|06c通信、06e照合、専用画面|全エディタ・履歴・入出力と仕様変更を独自追従。機種固有対応は容易|全体で最大級|
|Vial Webを改造|中〜大|Vial GUI、Vial設定とHIDの送受信箇所|CPython、PyQt、Emscriptenのビルドと非同期BLE接続が必要。Pipette固有の.pipette、分析、Hub等は別開発|大|
|公式0.6.4単体のWeb移植|中〜大|画面、キーコード、ファイル形式、テスト|互換基準が明瞭。Tauriのファイル・保存・起動・OS機能を自前で代替|中〜大|
|Web派生版を丸ごと採用|最小候補|既存Webビルド、画面、ブラウザ保存、転送切替|0.6.3表記。Keychron固有処理、公式差分、未実装APIを継続監査。WebHIDはiPadで使えない|初期小、追従は中〜大|
|公式基準＋Web選択移植＋Mapper|小〜中|公式の編集機能とWeb固有処理、実証済みBLE|境界の型調整が必要。公式変更を追う対象と独自改修を限定できる|初期中、長期は最小候補|

この順序は全機能互換と長期保守を優先したもの。Web派生版の無改造起動だけなら、丸ごと利用が短い。公式の最新版を0.6.4と同一視せず、以降の機能差は別途棚卸しする。

## 根拠

- [公式 v0.6.4](https://github.com/darakuneko/pipette-desktop/tree/7dddc745c249e75f8391c585210def92c38bce6c) の src/renderer と src/shared を基準とする。[書込処理](https://github.com/darakuneko/pipette-desktop/blob/7dddc745c249e75f8391c585210def92c38bce6c/src/renderer/hooks/useKeyboardSetters.ts) は window.vialAPI を呼び、isDummy 分岐もある。src/shared/vil-file.ts の hasValidKeycodes、src/shared/vil-macros.ts などは派生版と差がある。renderer内の調査対象591ファイルに @tauri-apps 直接参照は0件。間接依存やOS前提の操作は残る。
- [派生版 vial-keychron](https://github.com/Tymon3310/pipette-desktop/tree/1dad399afe9b613b59b8f95f7c8393ef0010d384) は [src/web](https://github.com/Tymon3310/pipette-desktop/tree/1dad399afe9b613b59b8f95f7c8393ef0010d384/src/web) と vite.web.config.ts を持つ。index.tsx、file-io.ts、storage.ts、必要なVialAPI実装を候補とする。WebHID/WebUSB、DFU、ドングル処理は取り込まない。Web版のvial-api.tsには分析で空配列を返す処理、Hub・パック等の未実装処理がある。成功を返すだけの実装も合格扱いしない。esnext出力、WebHID警告、タッチ操作、ファイル保存をiPad向けに確認する。
- [Vial Web](https://github.com/vial-kb/vial-web/tree/3749f8dabc6d186f9b17cb75eed64e6bf0e23e16/src) は index.html の navigator.hid、sendReport、oninputreport と build.sh のCPython・PyQt依存を確認。Vial GUIと別依存の配置が必要。代替GUIの参考に留める。

### 同一ファイルの実測

各リポジトリのsrc以下でテスト・型宣言を除いた.tsと.tsxを同じパスでバイト比較。分母は公式版。編集画面等はrendererの内数。機能実装率、開発削減率、動作保証を示す数値ではない。

|範囲|同一 / 公式|率|
|---|---:|---:|
|renderer|479 / 591|81.0%|
|components/editors|63 / 103|61.2%|
|components/keyboard|9 / 18|50.0%|
|components/keycodes|23 / 31|74.2%|
|shared|70 / 92|76.1%|

### 動作確認と再現

ソースは上記固定コミットをそれぞれ別ディレクトリに用意。調査用ブランチのルートからNode 24.22.3とPython 3で実行。候補のアプリ本体のビルドやiPadでの動作は未検証。

```sh
python3 docs/mapper-research/count.py /path/to/official /path/to/web
node docs/mapper-research/probe.mjs /path/to/official
node docs/mapper-research/probe.mjs /path/to/web
```

両方の実際のTypeScriptを読込み、config/261109_robaish.vilで試験。UID一致、JSON項目差分なし、再読込後の内部表現一致。マクロは別途32枠を116バイトに符号化し、復号後の操作列と再符号化後のバイト列が一致。元ファイルはOverrideが空のため、有効・無効混在の32件を別途合成して往復一致。ユーザーのiPad内ファイルや未知の拡張項目の保持はこの試験の対象外。

## BLEの組込み方

[06c](../../mapper/06c/index.html) は暗号化接続と物理解除の後、154バイト×6ページ×3組から有効2640バイトを読み取る。12バイトの書込は取得範囲の選択専用。05の保存試験はL7左上の▽とF13に限定。公式のHidTransportは最大32バイトの要求と32バイトの応答を想定する。派生版のsetTransportの引数だけを差し替えてもコマンドの意味が異なる。

1. 初期はVialAPIの設定単位で接続。06cを一度読み、配列・定義・容量・設定をメモリ上の編集用データへ変換。機種定義は対応するvial.jsonと照合し、UIDだけで個体を断定しない。06eを比較用に維持する。UIがデータを要求するたびにBLEへ再接続しない。
2. ファイル編集と実機反映を分離。失敗や未実装を成功扱いせず、未対応値の消失を防ぐ。編集前後の差分、明示保存、期限・世代・対象・旧値照合、切断後の再取得、再起動後の復元確認が必要。複数設定の途中失敗も試験する。
3. 実機書込にはRMK側の追加実装が必要。設定単位の差分方式と、許可したVialコマンドを転送する方式を模擬通信で比較。BLEの往復回数、転送量、失敗時の復旧、フラッシュへの書込回数で決める。WebHID全機能を無制限に転送しない。
4. Matrix Testerなど即時情報は06cの静的な取得範囲外。アプリ横断の分析、常駐、MCP、Drive同期・Hubの認証と既存データへのアクセスは別検証。追加アプリ・中継が必要な場合も全機能目標に残す。

## 選定後の最小試験

公式0.6.4の画面にWeb起動とローカルファイル機能だけを接続。模擬データで8層表示、1キー変更、Undo/Redo、保存・再読込、変更外の全項目一致、未対応値の検出を自動確認。ブラウザ依存で移植範囲が広がる場合は逆に派生版を起点に公式変換処理を載せる。両案の差分規模・ビルド・未実装呼出を比較してから本実装。利用枠の節約には同一の固定データと差分テストを使い、実機試験はまとめる。

両Pipetteのpackage.jsonはGPL-3.0-or-later。個別ソースのSPDXと依存ライセンスを確認し、Webアプリの配布では対応ソース、変更表示、ライセンス等の条件に従う。既存のMIT/Apache-2.0ファームとは成果物を分ける。調査ブランチには候補の実装本体を同梱していない。
