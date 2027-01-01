const vm=require('node:vm'), assert=require('node:assert/strict'),fs=require('fs');
const js=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0];
(async()=>{
for(const fault of ['normal','locked','stale','header','short','cancel','prior','order']){
 class E {
  constructor(){this.children=[];this.style={}}
  append(x){this.children.push(x)}
  replaceChildren(){this.children=[]}
  setAttribute(k,v){this[k]=v}
 }
 const el=Object.fromEntries(['keys','log','go','tabs','extra','detail','compare','report','save','file','download'].map(k=>['#'+k,new E()]));
 let count=0;
 const gatt={connected:fault==='prior',connect:async()=>{assert.equal(fault==='prior',false);return gatt},getPrimaryService:async id=>{
  assert.equal(id,'F96D7820-9383-4BEA-820A-BD742A1215BC');
  return {getCharacteristic:async uuid=>{
    const i=count++;assert.equal(uuid,id.replace('7820','78'+(30+i)));
    const p=Buffer.alloc(154);p.write(fault==='header'?'FAIL':'MAP5');
    p[4]=fault==='locked'?0:fault==='stale'&&i===3?2:1;
    p[5]=fault==='order'?5:i;
    for(let j=0;j<74;j++)p.writeUInt16BE(256+i*74+j,6+j*2);
    return {readValue:async()=>new DataView(p.buffer,p.byteOffset,fault==='short'?20:154)}
  }}
 }};
 const bluetooth={requestDevice:async o=>{assert.equal(o.filters[0].services[0],'battery_service');if(fault==='cancel')throw Error('cancel');return {gatt}}};
 vm.runInNewContext(js,{navigator:{bluetooth},document:{querySelector:k=>el[k],createElement:()=>new E()}});
 await el['#go'].onclick();
 const ok=['normal','prior'].includes(fault);
 assert.equal(el['#go'].disabled,false);
 assert.equal(el['#tabs'].children.length,ok?8:0,el['#log'].textContent);
 if(ok){
  assert.match(el['#log'].textContent,/440 \/ 440/);
  el['#tabs'].children.forEach((tab,l)=>{
   tab.onclick();
   const keys=el['#keys'].children,extra=el['#extra'].children;
   assert.equal(keys.length,43);assert.equal(extra.length,12);
   const seen=new Set();
   for(const key of [...keys,...extra]){
    key.onclick();
    const [,r,c,h]=el['#detail'].textContent.match(/行 (\d+)　列 (\d+).*0x(\w+)/);
    const i=r*11+Number(c);seen.add(i);
    assert.equal(parseInt(h,16),256+l*55+i);
   }
   assert.equal(seen.size,55);
  });
 }else assert.match(el['#log'].textContent,/ロック中|途中で|不一致|20 \/ 154|cancel/);
}
})();
const c={document:{querySelector:()=>({})}};
vm.runInNewContext(js,c);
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
assert.doesNotMatch(js,/writeValue/);
console.log('comparison tests passed');
const sample={format:'mapper-layout-1',name:'moNa2',layout:rows.map(l=>l.map(r=>r.map(()=>1)))};
assert.equal(c.checkSnapshot(sample,'moNa2'),sample.layout);
assert.throws(()=>c.checkSnapshot(sample,'roBaish'));
sample.layout[0][0][0]=-1;
assert.throws(()=>c.checkSnapshot(sample,'moNa2'));
