const vm=require('node:vm'), assert=require('node:assert/strict'),fs=require('fs');
const js=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0];
const ui={};const c={document:{querySelector:k=>ui[k]??={}},setTimeout:f=>f()};
vm.runInNewContext(js,c);
async function read(fault=''){
 let bank=0,reads=0;
 const buf=Buffer.alloc(2640);
 buf.writeUInt16BE(104,770);
 const ex=buf.subarray(880);
 ex[12]=1;ex[13]=255;ex[591]=127;ex.writeUInt16LE(789,918);ex[1239]=20;ex[1319]=1;
 const svc={getCharacteristic:async id=>{
  const i=Number(id.slice(6,8))-30;
  if(i===6)return {writeValue:async cmd=>{
   assert.deepEqual([...cmd],[6,3,bank+1,0,0,0,0,0,0,0,0,9]);bank++;
  }};
  return {readValue:async()=>{
   const p=Buffer.alloc(154);
   p.write('MAP6');p[4]=3;p[5]=bank*6+i;
   buf.copy(p,6,bank*880+i*148,bank*880+i*148+(i===5?140:148));
   p[153]=i===5?9:p[153];
   if(++reads===18&&fault)p[fault]++;
   return new DataView(p.buffer,p.byteOffset,154);
  }};
 }};
 return c.readAll(svc);
}
(async()=>{
 for(const f of [4,5,153])await assert.rejects(read(f));
 const a=await read(),s=a.settings;
 assert.equal(a[385],104);assert.equal(s.macroBytes[511],127);
 assert.equal(s.tapDance[31][4],789);assert.equal(s.override[31][9],20);assert.equal(s.combo[7][4],256);
 assert.match(c.reportSettings(JSON.parse(JSON.stringify(s)),s),/7 \/ 7/);
 assert.match(c.reportSettings({...s,macroBytes:[]},s),/マクロ/);
 assert.throws(()=>c.reportSettings({...s,uid:'other'},s));
 console.log('18 pages, boundaries, generation, token, UID and settings checks passed');
})();
const rows=JSON.parse(fs.readFileSync('../../config/261109_robaish.vil')).layout;
const vals=rows.flat(2).map(v=>c.decode(v)??0);
assert.match(c.compare(rows,vals),/一致 376　差分 0　未変換 0　未定義\(-1\) 64/);
assert.equal(c.decode('KC_F13'),104);
assert.equal(c.decode('TD(29)'),0x571d);
assert.equal(c.decode('LT1(KC_SPACE)'),0x412c);
assert.equal(c.decode('USER08'),0x7e08);
const full=rows.map(l=>l.map(r=>r.map(()=>1)));
const keys=Array(440).fill(1);
assert.match(c.compare(full,keys),/一致 440/);
keys[385]=104;
assert.match(c.compare(full,keys),/L7 行0 列0.*0068/);
full[0][0][0]='UNKNOWN';
assert.match(c.compare(full,keys),/未変換 1/);
assert.throws(()=>c.compare([],keys));
console.log('comparison tests passed');
const sample={format:'mapper-layout-1',name:'moNa2',layout:rows.map(l=>l.map(r=>r.map(()=>1)))};
assert.equal(c.checkSnapshot(sample,'moNa2'),sample.layout);
assert.throws(()=>c.checkSnapshot(sample,'roBaish'));
sample.layout[0][0][0]=-1;
assert.throws(()=>c.checkSnapshot(sample,'moNa2'));
