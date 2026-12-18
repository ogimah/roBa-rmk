# Windows 8.1 Legacy Pairing 対応試験版

基準: c11f7231c310f6ca5fdf4825792a51c683c951cd（利用者指定）。
ブランチ: feat/win81-legacy-gesture50。

## 変更
- vendor/rmk/Cargo.tomlでtrouble-host 0.8のlegacy-pairingを有効化。依存版・Cargo.lockは変更しない。
- .cargo/config.tomlのDEFMT_LOGをoffへ。接続成功したec96052の容量対策と同じ。設定領域は移動しない。
- Legacy featureでBondInformationの保存形式に項目が増えるため、ProfileInfoに旧形式互換の保存処理を追加。
  SCボンド（追加項目の初期値ediv=0/rand=0/keylen=16）は旧形式とバイト一致。
  追加項目のあるボンドは先頭255の拡張形式で保存・復元。旧形式を読み込む際は追加項目をSC初期値で補う。
  設定初期化・ボンド削除は追加しない。生の2行移植では旧ボンドのdecodeが失敗することをテストで再現した。
- ファイル名をroBa_RMK_GT_Win81-*へ。試験ブランチのZIPバイナリはマージしない。

## 維持するもの
閾値50（厳密には累積>50）、再発火150ms、GT1–3/ST/DD/Override/TD/マクロ/Combo。
Stock/COROPIT選択、BN機器名、CPI・軸変換、USB/Vial/Pipette処理、split通信、アドレス/IRK設定。
旧試験版のトラボ反転やマッパー接続不良の原因は未確定であり、本変更で解消したとは宣言しない。
Windows11の正規Vial BLE検出問題も別件。

## 検証と限界
ホストで旧SCボンドのdecode・同一bytes再encode、新Legacy項目のroundtrip、切断データ拒否をテスト。
実際のストレージ処理でSC/Legacyボンドとキーマップ・トラボ選択等がビルドhash変更・再起動を越えて保持されるテスト。
既存ライブラリ302テスト、設定保持18テスト、ジェスチャホスト24テストを実施。
左右UF2生成とHEX一致・全UF2ブロック・0xA0000未満を検証する。
実機Windows8.1/Windows11/iPadでの接続・再接続・機能維持は別途確認が必要。

## 使用時
まず現行.vilとTrackball選択、BN名を保存する。名前やTrackball選択は端末ごとに確認する。
最初の試験は成功例と同じく右Centralのみ書換え。左右通信プロトコルは変更していない。
左Peripheralも生成するが、最初から左右同時書換えは不要。
初期化を試験手順に含めない。再接続できない場合は状態を記録してから必要な操作を判断する。
新たなLegacyボンドを保存後、非対応の旧FWへの戻しはそのボンド形式を解釈できないため事前相談する。
今回のバージョン化形式はec96052試験版の無印拡張ボンドを移行する目的ではなく、基準c11からの移行用。

## セキュリティ
SCを無効化せず、相手に応じてLegacyも許可する。BT4限定にはしていない。
Legacyを許可する分のセキュリティ上の差がある。プロファイル別の制限は別課題。

## 容量（ローカル検証）
Centralの排他的終端: 0x8C900。Peripheral: 0x65600。
設定領域開始0xA0000までの余裕: Central 0x13700（79,616 bytes）、Peripheral 0x3AA00（240,128 bytes）。
