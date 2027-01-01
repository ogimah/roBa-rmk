"""Check trial protocol and unchanged roBaish/moNa2 development defaults."""
import ast
import re
import subprocess
import tomllib
from pathlib import Path

base = 'cb0a4e44ad1f94de783111fc290b587b58875b2b'
subprocess.run(['git','diff','--exit-code','--quiet',base,'--','keyboard.toml','vial.json','src',
                'Cargo.lock','config','vendor/rmk/src/ble/profile.rs','vendor/rmk/src/storage'],check=True)
config = tomllib.loads(Path('keyboard.toml').read_text())
assert config['host']['unlock_keys'] == [[0,6],[0,10]]
assert config['rmk']['morse_max_num'] == 32 and config['keymap']['layers'] == 8
assert (config['layout']['rows'], config['layout']['cols']) == (5,11)
ble = Path('vendor/rmk/src/ble/mod.rs').read_text()
ad = ast.literal_eval(re.search(r'adv_data: (b".*MAP05-BT")',ble)[1])
assert len(ad) <= 31
for expected in [b'\x01\x06',b'\x03\x0f\x18',b'\x09MAP05-BT']:
    assert ad[1:1+ad[0]] == expected
    ad = ad[1+ad[0]:]
assert not ad
gatt = Path('vendor/rmk/src/ble/ble_server.rs').read_text().split('pub(crate) struct Mapper {')[1].split('}')[0]
for i in range(6):
    assert f'f96d783{i}-9383-4bea-820a-bd742a1215bc", read, permissions(encrypted)' in gatt
    assert f'part{i}: [u8; 154]' in gatt
assert gatt.count("write, permissions(encrypted)") == 1
assert 'b"MAP5"' in Path('vendor/rmk/src/host/via/mod.rs').read_text()
print('Base, unlock, TD capacity, layout, advertising and 6 read-only encrypted characteristics OK')
