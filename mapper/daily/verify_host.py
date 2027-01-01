"""Run verify.py with native RMK replay. Same two arguments as verify.py."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

here = Path(__file__).resolve().parent
root = here.parents[1]
with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    shutil.copytree(root/'vendor/rmk', work/'vendor/rmk')
    for name in ('rmk-types','rmk-macro'):
        (work/'vendor'/name).symlink_to(root/'vendor'/name,target_is_directory=True)
    host = work/'vendor/rmk/src/host'
    shutil.copyfile(here/'replay.rs', host/'via/replay.rs')
    with (host/'via/mod.rs').open('a') as f:
        f.write('\npub mod replay;\n')
    with (host/'mod.rs').open('a') as f:
        f.write('\npub use via::replay;\n')
    project = work/'tests/gesture-host'
    (project/'src').mkdir(parents=True)
    for name in ('Cargo.toml', 'Cargo.lock'):
        shutil.copyfile(root/'tests/gesture-host'/name, project/name)
    (project/'src/main.rs').write_text('fn main(){rmk::host::replay::run()}')
    target = Path(os.getenv('CARGO_TARGET_DIR', work/'target')).resolve()
    arch = 'x86_64-unknown-linux-gnu'
    subprocess.run(['cargo','build','--locked','--offline','--target',arch,
                    '--manifest-path',project/'Cargo.toml','--target-dir',target],
                   env=dict(os.environ, KEYBOARD_TOML_PATH=str(root/'keyboard.toml')), check=True)
    subprocess.run([sys.executable,'-u',here/'verify.py',*sys.argv[1:]],check=True,
                   env=dict(os.environ,MAPPER_HOST=str(target/arch/'debug/roba-gesture-host-tests')))
