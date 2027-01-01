extern crate std;
use self::std::io::Read;
use super::VialService;
use crate::config::{BehaviorConfig, PositionalConfig, RmkConfig};
use crate::keymap::{KeyMap, KeymapData};
use embassy_futures::block_on;
use rmk_types::action::{EncoderAction, KeyAction};
#[path = "../../ble/mapper_stage.rs"]
mod stage;

fn check(service: &VialService, expected: &[u8; 2640]) {
    let mut got = [0; 2640];
    service.capture(&mut got);
    for i in 0..2640 {
        assert_eq!(got[i], expected[i], "snapshot byte {i}");
    }
}
pub fn run() {
    let mut bytes = std::vec::Vec::new();
    std::io::stdin().read_to_end(&mut bytes).unwrap();
    let mut data = KeymapData::new_with_encoder(
        [[[KeyAction::No; 11]; 5]; 8],
        core::array::from_fn::<_, 8, _>(|_| [EncoderAction::default()]),
    );
    let mut behavior = BehaviorConfig::default();
    for _ in 0..32 {
        assert!(behavior.morse.morses.push(Default::default()).is_ok());
        assert!(behavior.fork.forks.push(Default::default()).is_ok());
    }
    let positional = PositionalConfig::<5, 11>::default();
    let keymap = block_on(KeyMap::new(&mut data, &mut behavior, &positional));
    let config = RmkConfig::default();
    let mut service = VialService::new(&keymap, &config);
    service.vial_config.vial_keyboard_id = &[185, 188, 9, 178, 157, 55, 76, 234];
    let mut initial = [0; 2640];
    service.capture(&mut initial);
    let old: [u8; 2640] = bytes[..2640].try_into().unwrap();
    let expected: [u8; 2640] = bytes[2640..5280].try_into().unwrap();
    assert!(block_on(service.commit_mapper(&initial, &old)));
    check(&service, &old);
    let mut staged = old;
    let mut stage = stage::Stage::default();
    let mut done = false;
    assert_eq!(bytes[5280..].len() % 12, 0);
    for frame in bytes[5280..].chunks_exact(12) {
        let cmd: &[u8; 12] = frame.try_into().unwrap();
        if cmd[0] == 6 {
            continue;
        }
        assert!(!done);
        if cmd[0] == 12 {
            assert!(stage.complete(cmd));
            let mut wrong = *cmd;
            wrong[3] ^= 1;
            assert!(!stage.complete(&wrong));
            done = true;
        } else {
            assert!(stage.push(&mut staged, cmd));
            assert!(!stage.push(&mut staged, cmd));
        }
    }
    assert!(done && staged == expected && staged != old);
    let mut bad = staged;
    bad[878..880].copy_from_slice(&0x4800u16.to_be_bytes());
    assert!(!block_on(service.commit_mapper(&old, &bad)));
    check(&service, &old);
    assert!(block_on(service.commit_mapper(&old, &staged)));
    check(&service, &expected);
    assert!(!block_on(service.commit_mapper(&old, &old)));
    check(&service, &expected);
}
