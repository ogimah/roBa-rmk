const vm=require('node:vm'), assert=require('node:assert/strict'),fs=require('fs');
const js=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0];
(async()=>{
for(const fault of ['normal','locked','stale','header','short','cancel','prior']){
 const el={'#keys':{cells:[],append(x){this.cells.push(x.textContent)},replaceChildren(){}},'#log':{},'#go':{}};
 let b=Buffer.alloc(114);b.write(fault==='header'?'FAIL':'MAP2');
 for(let i=0;i<55;i++)b.writeUInt16BE(i+256,4+i*2);
 let count=0;
 const gatt={connected:fault==='prior',connect:async()=>{assert.equal(fault==='prior',false);return gatt},getPrimaryService:async id=>{
  assert.equal(id,'F96D7820-9383-4BEA-820A-BD742A1215BC');
  return {getCharacteristic:async uuid=>{
    const i=count++;assert.equal(uuid,id.replace('7820','78'+(30+i)));
    const p=Buffer.concat([Buffer.from([fault==='locked'?0:fault==='stale'&&i===3?2:1]),b.subarray(19*i,19*(i+1))]);
    return {readValue:async()=>new DataView(p.buffer,p.byteOffset,fault==='short'?19:20)}
  }}
 }};
 const bluetooth={requestDevice:async o=>{assert.equal(o.filters[0].services[0],'battery_service');if(fault==='cancel')throw Error('cancel');return {gatt}}};
 vm.runInNewContext(js,{navigator:{bluetooth},document:{querySelector:k=>el[k],createElement:()=>({})}});
 await el['#go'].onclick();
 const ok=['normal','prior'].includes(fault);
 assert.equal(el['#go'].disabled,false);
 assert.equal(el['#keys'].cells.length,ok?55:0,el['#log'].textContent);
 if(ok)for(let i=0;i<55;i++)assert.equal(el['#keys'].cells[i],(256+i).toString(16).padStart(4,'0').toUpperCase());
 else assert.match(el['#log'].textContent,/ロック中|途中で|一致しません|長が異なります|cancel/);
}
console.log('7 checks passed')
})();
