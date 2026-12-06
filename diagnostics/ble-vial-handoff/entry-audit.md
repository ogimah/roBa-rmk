# 0.9移行時の独自エントリー監査

対象: 0ef16f0移行差分、現行e51404f、固定本家986017d。

結論: 調べた範囲で、BLE/Vial初期化の欠落や機器識別情報の誤った上書きは見つからない。ファーム全体の無欠陥やWindows上の同一挙動を証明する結果ではない。

照合結果:
- 本家のentry.rs/orchestrator.rs、chip/ble.rs、chip/comm.rsとvendorがバイト一致。
- BLE Server、Device Information、nRF serial、Vial BLE transport、Battery Service、HID descriptorがバイト一致。
- BLE mod.rsの差分はsaved_name読み取りとproduct_name選択のみ。保存名はGAP/広告へ使い、serial/VID/PID/メーカー/アドレス設定のコードは本家と同じ。
- 独自entryは本家transport_setupと同じUsbTransport/BleTransportを生成し、両方へ同一host_serviceを接続。
- 左側領域4x6/offset0,0はkeyboard.tomlと一致。
- 本家split BleTransportが左右session/scanを内包するので、移行で旧join3の左右管理を外したのは正しい。
- host_serviceをrun_allから外したのも本家0.9と一致。各transportがセッションを駆動するため欠落ではない。
- 独自run_allはmatrix/storage/keyboard/USB/BLE/WPM/watchdog/ADC/battery/トラボを駆動。GT monitorとトラボwrapperは意図した追加。今回の設定にdisplay/auto_mouse_layerはなく、それらのタスク欠落はない。
- USB用保存名DeviceConfigとBLE用rmk_configは別であり、USBの名前置換がBLEのserialを上書きしない。

範囲と限界:
コード読解と固定本家ソースの一致比較。新しいビルド・macro展開実行・Windows実機検証は行っていない。タスク配線が正しくてもWindowsでの列挙結果は未検証。
本家0.9への通信初期化の移植ミスという仮説を支持する差分は確認できなかった。根拠のない修正はしない。
