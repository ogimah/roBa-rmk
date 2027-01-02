"""Generate a standalone, untracked 08 build tree from a private Vial file."""
import argparse
import json
import shutil
from pathlib import Path
from import_vial_defaults import render

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('backup', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
out = args.output.resolve()
if out.is_relative_to(root):
    parser.error('Use a new directory outside the repository')
source = json.loads(args.backup.read_text(encoding='utf-8-sig'))
if len(source['key_override']) != 32 or len(source['combo']) != 8:
    parser.error('Expected 32 overrides and 8 combos')
text = render(source, (root/'keyboard.toml').read_text(), personal=True)
out.mkdir(mode=0o700)
for name in ['.cargo','src','vendor']:
    shutil.copytree(root/name, out/name)
for name in ['Cargo.toml','Cargo.lock','build.rs','memory.x','vial.json','rust-toolchain.toml']:
    shutil.copyfile(root/name, out/name)
(out/'keyboard.toml').write_text(text)
# Only this private build uses Vial's 0x87 flags, rather than RMK native
# latched forks. Apply before loading flash; never overwrite saved entries.
p = out/'vendor/rmk-macro/src/codegen/behavior.rs'
s = p.read_text()
marker = '            ..Default::default()\n        };\n    }\n}'
if s.count(marker) != 1:
    raise ValueError('Unexpected RMK generator revision')
p.write_text(s.replace(marker, '''            ..Default::default()
        };
        for fork in behavior_config.fork.forks.iter_mut() {
            fork.options = ::rmk::types::fork::ForkOptions::qmk_default();
        }
    }
}'''))
