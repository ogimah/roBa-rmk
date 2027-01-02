# Mapper 08 · 個人用ビルド

このブランチには個人用の新しい配列ファイル・生成物を追加しません。ルートの既存UF2とZIPは過去の試験版です。個人用ファームはローカルで作成します。

1. 08と同じRust 1.96.0、ARMビルドツール、Python 3.11以降を使います。
2. リポジトリの外に新しい出力先を指定します。元の keyboard.toml は変更しません。

```sh
python3 scripts/prepare_personal.py /path/to/private.vil ../private-fw
cd ../private-fw
cargo build --locked --release --bin central --bin peripheral
```

初期値のみを設定し、既存の保存内容を強制的に上書きしません。マクロを含むため生成ディレクトリ・配布ファイルは非公開で管理してください。対象は8層各55枠、標準トラックボール、Quick Tap 0、連続したコンボと左Ctrlの標準Vial Overrideを使う構成です。任意のVial機種や設定を変換する汎用ツールではありません。設定の編集には[現行Web版の手順](mapper/daily/START.txt)を参照してください。

以下は過去の開発記録です。

# Mapper 07a · [公式Pipette画面のWeb検証と再現手順](mapper/07a/README.md)

ファイル専用。06eと既存ファームは維持。実機への反映は未接続。

# Mapper 06e | Override照合

[06e](mapper/06e/index.html) は06cのJSONと.vilを端末内で比較。Pipette Desktop の src-tauri/crates/pipette-keyboard-data/src/vil_compat.rs の7項目をRMKの10バイトに変換。欠落・範囲外・未知コードは未照合。差分は.vil → 06c の順で16進表示。テストは cd mapper/06e の後 node test.cjs。

# Mapper 06d | 保存済みファイルの閲覧と照合

[06d](mapper/06d/index.html) で06cのJSONを開き、任意で同機種の.vilを比較。通信・本体書込なし。Vial UIDは64ビット整数として照合し、個体識別はしません。差分の方向は.vilから06c。マクロはASCII文字列、基本キーのtap/down/up、数値delayをバイト列に変換。Overrideは10バイト配列だけを比較。未対応の表現と欠落項目は未照合。復旧用の.vilはそのまま保管してください。テストは cd mapper/06d に続けて node test.cjs。

# Mapper 06c | 追加設定の取得と再照合

[06c ZIP](https://raw.githubusercontent.com/ogimah/roBa-rmk/mapper-06/Mapper-06c.zip) ・ [手順](mapper/START.txt) ・ [ページ](mapper/06c/index.html)

05の試験書込を取り除き、12バイトのコマンドは取得範囲の切替のみに使用。解除時の440枠と追加設定を3組×6ページで取得。各組の最後の8バイトは解除セッションの照合用。06cのJSONはPipetteの.vilとは別形式で、復旧用途は未対応。マクロの生データを含むため取扱注意。

追加設定はレイアウトオプション、エンコーダー（反時計・時計）、本体設定（Combo、Morse、OneShot、Tap、CapsLock、PermissiveHold、HoldOnOtherPress、QuickTap、UnilateralTap、PriorIdle順）、マクロ512バイト、TD32枠、Override32枠、Combo8枠。Vial変換に含まれないRMK固有の条件は対象外。試験は cd mapper/06c に続いて node test.cjs。以下は過去版。

# Mapper 06b | 配列ファイルの保存と比較

[06b](mapper/06b/index.html) は05ファーム用。440件をJSONで保存し、同じ名前の機器で照合します。UIDは未照合。06aの保存領域と本体設定は変更しません。

# Mapper 06a | 05ファームのまま配列比較

[読取専用ページ](mapper/06/index.html) をHTTPSで配信。機器ごとにブラウザ内にキー割当だけを保存し、次回読取と比較。または同じ機種の.vilを選択。UIDは照合せず、未定義と未変換は別集計。マクロなどの定義は対象外。設定復旧用には元の.vilを保管。テストは `cd mapper/06 && node test.cjs`。以下は使用する05ファームの説明。

# Mapper 05 · roBaish / moNa2

[全機能の開発計画と合格条件](mapper/ROADMAP.md)

[試験版05 ZIPをダウンロード](https://raw.githubusercontent.com/ogimah/roBa-rmk/mapper-05/Mapper-05.zip) ｜ [書き込み・復旧手順](mapper/START.txt)

実機未検証。04から右側のみ更新。moNa2で先に.vilを保存。L7左上の透明キーとF13の間だけ書き換えます。手順と復旧方法は上記リンクを参照。

- 左は `Mapper05/Mapper05-peripheral.uf2`、右は `Mapper05/Mapper05-central.uf2` を使用します。
- 右最上段の両端を同時に2秒押し、60秒以内にBluefyで検索します。自機の表示名は MAP05-BT または登録名です。
- 設定用の読み取りには暗号化された既存のBLE接続を使います。検索用の広告は新規接続を受け付けません。端末側の検出可否は実機で確認が必要です。
- Webページは `mapper/index.html` をHTTPSで配信します。模擬テストは `cd mapper && node test.cjs` で実行できます。
- ビルドは元の設定で `cargo build --release --locked --bins` を使用します。ベースと試験版のELFを別々に保存し、`python3 mapper/package.py ベースELFのフォルダ 試験版ELFのフォルダ --objcopy llvm-objcopy` で検証・梱包します。

以下は開発元の説明です。

---

# roBa-rmk

## USB／Bluetooth名変更・トラボ共通ファーム試験版

Vial・Pipetteのマクロ欄とBNキーでUSB／Bluetooth名をまとめて変更できます。[書き込みと名前変更の手順](docs/ble-name.md)を参照してください。
純正／COROPITの選択とGT・ST・DD・Override・ホイール対策を維持しています。


[roBa](https://github.com/kumamuk-git/roBa)キーボードの[RMK](https://rmk.rs)ファームウェアです。

> [!WARNING]
> - この実装は非公式です。自己責任で使用してください。このファームウェアを使用することによるハードウェアの損傷等について、作者は責任を負いません。

## 対応状況

- [x] 基本的なキー入力
- [x] BLE対応
- [x] Vial対応
- [x] ロータリーエンコーダー対応
- [x] トラックボール対応
  - [x] スクロールレイヤー
  - [ ] オートマウスレイヤー
- [x] バッテリー
  - [x] バッテリー稼働
  - [x] バッテリー充電
  - [x] バッテリー残量の取得
    - [x] Central
    - [ ] Peripheral
- [ ] LED
  - [ ] 接続インジケーター
  - [ ] バッテリー残量インジケーター
  - [ ] 充電状態インジケーター

## ビルド済みファイルのダウンロード

[Releases](https://github.com/kot149/roBa-rmk/releases) からダウンロードできます。

## キーマップ変更手順

[VIal](https://get.vial.today) に対応しています。以下のいずれかを使用してキーマップを変更してください。
- [Vial(Web版)](https://vial.rocks)
- [Vial(デスクトップ版)](https://get.vial.today/download/)
- [Pipette](https://github.com/darakuneko/pipette-desktop/)
- [VIA custom UI for Vial](https://sekigon-gonnoc.github.io/via-custom-ui-for-vial/)

## トラックボール設定

[`src\pointingproccontroller.rs`](src\pointingproccontroller.rs) で設定可能です。

デフォルトでは以下のように設定されています。

- レイヤー0: カーソル移動
- レイヤー1: 上下左右矢印キー
- レイヤー2: 低速モード
- レイヤー6: スクロールモード

## ビルド手順

### GitHub Actionsによるビルド

GitHub Actionsでビルドできます。ワークフローファイルは[こちら](.github/workflows/build.yml)

### ローカルビルド手順

1. リポジトリをクローンする
   ```shell
   git clone https://github.com/kot149/roBa-rmk.git
   cd roBa-rmk
   ```
2. [Rustup](https://www.rust-lang.org/ja/tools/install)をインストールする
3. Windowsの場合、[LLVMをインストール](https://rust-lang.github.io/rust-bindgen/requirements.html#windows)し、環境変数`LIBCLANG_PATH`を`(LLVMのインストール先)\bin`に設定する
4. nrf52840用のビルドターゲットを追加する
   ```shell
   rustup target add thumbv7em-none-eabihf
   ```
5. rmkit, flip-link, cargo-makeをインストールする
   ```shell
   cargo install rmkit flip-link cargo-make
   ```
6. uf2ファイルをコンパイルする
   ```shell
   cargo make uf2
   ```
7. uf2ファイルをフラッシュする
   ※Windows・macOSでのみ動作します。

   central(右手側)
   ```shell
   cargo make flash-central
   ```
   peripheral(左手側)
   ```shell
   cargo make flash-peripheral
   ```

#### トラブルシューティング

##### WindowsでClangライブラリが見つからないエラー

エラー内容:
```
Unable to find libclang: "couldn't find any valid shared libraries matching: ['clang.dll', 'libclang.dll'], set the `LIBCLANG_PATH` environment variable to a path where one of these files can be found (invalid: [])"
```

解決方法:
[LLVMをインストール](https://rust-lang.github.io/rust-bindgen/requirements.html#windows)し、環境変数`LIBCLANG_PATH`を`(LLVMのインストール先)\bin`に設定してください。

##### Rustcのスタックオーバーフロー

エラー内容:
```
thread 'rustc' (xxxxx) has overflowed its stack
```

解決方法:
環境変数`RUST_MIN_STACK`を18388608に設定してください。

```powershell
$env:RUST_MIN_STACK = "18388608"
```
または
```bash
export RUST_MIN_STACK=18388608
```
