# 個人用ジェスチャ閾値50試験版

基準コミット: e51404f11589f19d75b05e349ba4fd68b1a84c37。
変更: GT1〜GT3共通の蓄積閾値を30から50へ。判定は従来どおり abs(累積X)+abs(累積Y)>50。
再発火間隔150ms、方向判定、CPI800、GT/ST/DD/Override、BN、Stock/COROPIT選択は変更しない。
動作コードの差分はsrc/gesture.rsの定数1行。テストの入力値・期待境界と成果物名は調整。
Cargo.toml/Cargo.lock/keyboard.toml/vial.json/vendor/通信処理は基準と同一。
Vial調査ブランチと公開Releaseは変更しない。

出力: roBa_RMK_GT_Gesture50-central.uf2、roBa_RMK_GT_Gesture50-peripheral.uf2。
純正/COROPITは従来のTrackball選択式。初回の方向誤判定が減るかと必要な操作量を実機で評価する。
ビルド・ホストテスト成功は実機の誤発火改善の証明ではない。
書込み前に現在の.vil、トラボ選択、BN設定名を保存しておく。
本版は0.8へのダウングレードではなく、同じ0.9個人版の閾値だけの調整。
