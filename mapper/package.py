"""Build a verified trial / unmodified pair from release ELFs. Run at repo root."""
from pathlib import Path
import argparse, hashlib, struct, subprocess, sys, tempfile, zipfile

def pack(elf, prefix, obj):
    for side in ('central', 'peripheral'):
        dest = prefix.parent / (prefix.name + '-' + side)
        for fmt, suffix in [('ihex','.hex'), ('binary','.bin')]:
            subprocess.run([obj, '-O', fmt, elf/side, dest.with_suffix(suffix)], check=True)
        buf = dest.with_suffix('.bin').read_bytes()
        sp, reset = struct.unpack_from('<II', buf)
        assert 0x20020000 <= sp <= 0x20040000 and reset & 1 and 0x27000 <= reset < 0x27000+len(buf)
        assert (b'MAP06-BT' in buf) == (prefix.name == 'Mapper06c' and side == 'central')
        buf += b'\xff' * (-len(buf) % 256)
        data = b''.join(struct.pack('<8I256s220xI',0x0a324655,0x9e5d5157,0x2000,0x27000+i,256,
                    i//256,len(buf)//256,0xada52840,buf[i:i+256],0x0ab16f30)
                    for i in range(0,len(buf),256))
        dest.with_suffix('.uf2').write_bytes(data)
    subprocess.run([sys.executable,'scripts/verify_uf2.py',prefix],check=True)

if __name__ == '__main__':
    p=argparse.ArgumentParser()
    p.add_argument('baseline',type=Path)
    p.add_argument('trial',type=Path)
    p.add_argument('--objcopy',default='llvm-objcopy')
    a=p.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp)
        for name,elf in [('baseline',a.baseline),('Mapper06c',a.trial)]:
            (root/name).mkdir()
            pack(elf,root/name/name,a.objcopy)
        with zipfile.ZipFile('Mapper-06c.zip','w',zipfile.ZIP_DEFLATED) as z:
            hashes=[]
            for image in sorted(root.glob('*/*.uf2')):
                name=image.relative_to(root).as_posix()
                hashes.append(hashlib.sha256(image.read_bytes()).hexdigest()+'  '+name)
                z.write(image,name)
            z.writestr('SHA256SUMS','\n'.join(hashes)+'\n')
            for item in ['mapper/START.txt','mapper/06c/index.html','LICENSE-MIT.txt','LICENSE-APACHE.txt']:
                z.write(item,Path(item).name)
