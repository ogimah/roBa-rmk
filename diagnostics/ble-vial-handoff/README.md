# Windows BLE / Desktop Vial 0.7.5：独立レビュー用引継ぎ

2026-12-06。調査文書のみ。main・公開Release・ファームソースは変更しない。
このブランチのファームソース基準は個人版e51404f11589f19d75b05e349ba4fd68b1a84c37。

## 目的
以前使用できていたWindows 11＋正規Desktop Vial 0.7.5のBLE編集を、既存機能を維持したまま回復する。
ファーム改変後に認識されなくなったという利用者の報告を出発点にする。
既存調査を独立検証し、次の最小の切り分けを提案してほしい。まずコード変更・依存更新・ビルド・公開をしない。

## 確認済みの現象
| 接続 | 結果 |
|---|---|
| 会社Windows11、USB＋正規Vial0.7.5 | 使用可能 |
| 同PC、BLE＋正規Vial0.7.5 | 接続候補に出ない |
| 同PC、BLE＋Web Vial/Pipette | 使用可能 |
| 同PC、BLE＋限定バイパス診断Vial | 起動時とRefresh時にキーマップ表示まで成功 |

正規VialはPython3.6.8/Qt5.9.3。診断ログはWindowsビルド26100系。
利用者は初期GT時期には正規VialをBLEで使用できていたと報告している。
ただし、その時点の正確なUF2・Vial実行ファイル・設定・Windows更新状態を一式として記録した証拠はない。
この記憶を誤りと断定せず、現在の不具合の原因が判明済みとも扱わない。

### 実機のGATTとWindows HID列挙は別
利用者がChrome bluetooth-internalsで実機Device Information180A/Serial2A25を読取り済み。
実機名roBaish、シリアルはVial magic付きの正常な値。BN保存名はUSBではRMK roBaishとして表示。
一方、実際のVial診断ログでVID4C4B/PID4643/UsageFF60:0061のHID文字列はmanufacturer/product/serialすべて空。
GATTの存在・値は正常でも、WindowsがVialに渡すHID文字列とは区別する。

### 診断版Vial
branch diagnose/vial075-ble、commit a385501cd40446d628a1c4fac290157216ebdace
https://github.com/ogimah/roBa-rmk/actions/runs/46120341629
artifact15253058789、Vial-0.7.5-BLE-Probe-win.zip
VID4C4B/PID4643/UsageFF60:0061で空serialの機器だけ、列挙情報のコピーにsynthetic serialを付ける。
実機・Windows・ファームを書き換えない。以降は通常Vial通信。
実機ログはPROBE_ADMIT→OPEN_START→OPEN_OK、UID16882930253541522617を2回確認したという引継ぎあり。
このログ原本は本ブランチに未収録。再提出を初手で要求しない。
診断版表示のsynthetic serialと、Chromeで実際に読んだGATT serialを混同しない。

### 実施済みの再ペアリング
別実機moNa2でWindows登録削除→再ペアリングしても正規Vialは改善しなかった。
roBaishで同じ削除試験を初手で繰り返さない。BatteryTrayの機器登録にも影響し得る。

## バージョンと履歴
- 初期GT：fc155034d164ad9fd0f617f9ea9874778af06084、旧feat/gesture-vial-live履歴。
- RMK0.8.2：23c0960962ada901780b3c8d36be21a91c3f1bbc、trouble-host0.6/bt-hci0.8/embassy-nrf0.10。
- 0.9移行：0ef16f0a5373081fd01b7b326541114d72ea8239（2026-11-15）。
- 個人現行指定版：e51404f11589f19d75b05e349ba4fd68b1a84c37、feat/device-name-vial。
- 固定RMK0.9：986017d901c7609a9a79167686524f014effa68a、trouble-host0.8/bt-hci0.10/embassy-nrf0.11/SDC-MPSL0.4。
- 公開moNa2-RMK-gesture v0.3.0は今回の変更対象外。

新旧リポジトリ全体のcompareにはGT/ST/DD/Override等の大量の差が入る。固定RMK revision同士と個人改変を分ける。

## ソース比較で確認した差
旧BLE構成：Battery→Keyboard HID→Vial HID→Mouse/Media/System HID→Device Information。
現行：Battery→左Battery→統合通常HID→Vial HID→Device Information。
ホスト上でServerを構築した監査ではVial入出力handle40/44→61/65、serial handleは両方71。
これは実機の全GATT dump一致を確認したものではない。
通常レポートIDも旧Mouse1/Media2/System3から、新Keyboard1/Mouse2/Media3/System4へ変更。
Vialレポートmap・32byte構造・Device Information定義・シリアル生成方式は実質同じ。
Service Changed/Database Hash特性によるキャッシュ更新経路は調査対象新旧Serverで見つからなかった。
ただしWindowsの列挙に現行サービス位置の痕跡があり、再ペアリングも改善なしなのでキャッシュだけと断定しない。

## 独自entry監査（本ブランチ添付）
entry-audit.md と upstream-comparison.json を参照。
固定本家0.9から取得した11ファイルのうち10ファイルはvendorとバイト一致。
差があったble/mod.rsはBN保存名の読込みとproduct_name選択のみ。
独自src/central.rsは本家と同様にUsbTransport/BleTransport双方へwith_host_serviceを設定。
host_serviceをrun_allから外したこと、旧左右管理join3を外したことは本家0.9の設計と一致。
左右管理はBleTransport内部。左matrix4x6/offset0,0はkeyboard.tomlと一致。
初期化漏れを支持する差分は見つからなかったが、これはファーム全体が無欠陥という証明ではない。
新しいmacro展開の実行・この監査のための再ビルドは行っていない。

## GUI・ライブラリ調査
- Vial0.7.5固定ソース：e42622c352b69eff523a467718db487ab9c9cbf2。
  util.pyは通常検出でserial内のvial:f64c2b3cを要求。sideload/VIA定義の別経路もある。
- Vial同梱HIDAPI f6d0073fcddbdda24549199445e844971d3c9cefはWindows HidD_Get*Stringを使用し、BLE用devnode補完なし。
- HIDAPI #282はBLEで文字列が空の実例、#757はGATT serialと列挙serialの不一致。
  新しいHIDAPIへ交換するだけでVial magicを取得できるとは限らない。
- Pipette公開コードd95a2ffdb63f23feca77f6137d2250fcce43d9daはUsageFF60:61で列挙、空serialでもVial候補とする。
  これは利用者のインストール済み版の同定ではなく、公開実装の確認。
- Web Vialもserialのみに依存しない問い合わせ経路を持つ。
「現行Vialが入口で除外する」は確認済み。しかし「ファーム変更後にそうなった理由」の解明とは別。

## 類例検索結果（2026-12-06確認）
RMK本家・Vial・HIDAPI・関連RMK利用例の公開Issue/PRを検索。
0.9への更新で正規VialのBLE検出が壊れるという一致した報告・修正は見つからなかった。
網羅的な全fork/Discord/非公開報告の調査ではない。
- https://github.com/rmk-rs/rmk/issues/182 ：0.4.4時代のBLE Vial通信不安定。
- https://github.com/rmk-rs/rmk/pull/965 ：Android対策のHID統合。今回の検出不良の指摘は確認できず。
- https://github.com/libusb/hidapi/issues/282
- https://github.com/libusb/hidapi/issues/757
- https://github.com/rmk-rs/rmk/pull/1272 ：シリアル安定化。今回の直接修正という記載なし。
本家0.9を主犯と確定する根拠はない。一方、報告がないだけで否定もしない。

## Windows更新の確認範囲
Microsoft公式更新履歴・KB本文・24H2既知問題を確認。
2026-11-15〜28公開分で今回に合うBLE HID/serial/Vial不具合の記載は発見せず。
26100系24H2の直近累積更新は11/10 KB5132061、25H2/26H2は11/19 KB5132057、26H1はKB5132265。
公開日と実機インストール日は別。会社PCの実際の更新・BTドライバー履歴は未確認。Windows無罪確定とはしない。
https://learn.microsoft.com/en-us/windows/release-health/windows11-release-information

## 実機の制約
会社PC：Windows11、BLE・通常USB使用可、ブートローダードライブは社内セキュリティで拒否。
自宅PC：Windows8.1、従来からBLE不可、通常USB・ブートローダードライブは使用可。
試験書込みは家、BLE確認は会社となり、その場で復旧できない。社内制限の回避を提案しない。
そのため根拠の薄い試作UF2を何度も試させるコストが高い。

## 確保済みのUF2（本ブランチにバイナリは追加しない）
旧版 https://github.com/ogimah/roBa-rmk/actions/runs/42487925622
- central artifact13620825148、952832bytes、SHA256 56e2bfa16a2abbca2c470f55e8b3f7ca526064fef74f588c4104139f082d8d36
- peripheral artifact13619454776、585728bytes、SHA256 cbd0b32246a177cc4eef3896048a016ef4f18edb0b94ea89a1753d7cdc566f1d
現行指定版 https://github.com/ogimah/roBa-rmk/actions/runs/45044684246
- central artifact14763630187、977408bytes、SHA256 2679e30cfaa5e65dc3f45644baa32a52435ced6af906ba8fe84dfac7d9b76de6
- peripheral artifact14762904731、591872bytes、SHA256 c4e39da70c048710e4b0e45487c9634703d5442af81ce8f8bbc80b711e881e17
4本とも実ダウンロード・UF2全ブロック/family/連番/ハッシュ確認済み。archive:falseでUF2本体が配信される。
上記SHAは実際のUF2本体。以前ZIP digestかもしれないと留保したが、取得後に本体との一致を確認。
現在実機のUF2が現行指定版とバイト一致していることまでは確認していない。

## 書込み試験の扱い
新旧ともstorage領域0xA0000–0xC0000。旧版はBUILD_HASH不一致で消去するため設定・bond消失リスクあり。
.vilにbond/BN独立保存名は含まれない。splitメッセージ番号にも差があるので左右混在しない。
centralのみ・左OFFの試験はソース上可能だが実機未確認。
初期GT版の再確認試験は利用者との協議で優先しない方針。最初からやり直しを要求しない。

## 検討したが未実施の仮説試験
0.9 BLEスタックを維持し通常HIDだけ旧分割・旧IDに戻す案。
その後必要なら左Batteryを末尾に移し、HID分割とサービス順序を分離して検討。
ソース上は可能だが、実装・build・実機試験は未実施。改善する根拠は未確定。
失敗してもBLEスタック原因の確定にはならない。Androidの既知制限を再導入し得る。
この案に固執せず独立して評価してほしい。

## 依頼する回答
1. 証拠から確定すること／未確定を整理。
2. 見落とした独自変更・本家互換性の問題があればファイル/行/commitで指摘。
3. 各仮説の根拠と反証。単なる可能性列挙ではなく優先順位。
4. 実機なしで追加できる有効な確認と、その限界。
5. 最少の次の試験を一つ提案。何を固定・変更し、結果が何を意味するか。必要なら実機負担/設定消失/復旧も提示。

main・公開Release・正常UF2を変更しない。ソースを直す前に調査結果を報告。
コミットが必要な場合はauthor/committerとも ogimah <ogimah@users.invalid>。本名や私用メールを使わない。
