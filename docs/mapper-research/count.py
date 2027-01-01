from pathlib import Path
import sys
p,w=map(Path,sys.argv[1:])
def files(d,f):
 return {x.relative_to(d):x.read_bytes() for x in (d/'src'/f).rglob('*') if x.suffix in ['.ts','.tsx'] and '__tests__' not in x.parts and not x.name.endswith(('.test.ts','.test.tsx','.d.ts','.spec.ts','.spec.tsx'))}
for f in ['renderer','renderer/components/editors','renderer/components/keyboard','renderer/components/keycodes','shared','tauri-shim','web']:
 a,b=files(p,f),files(w,f);same=[k for k in a if b.get(k)==a[k]]
 print(f,len(a),len(b),len(same),len(a.keys()-b.keys()),len(b.keys()-a.keys()),'Tauri',sum(b'@tauri-apps' in v for v in a.values()))
