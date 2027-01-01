// SPDX-License-Identifier: GPL-3.0-or-later
import {serialize,deserialize,recreateKeyboardKeycodes} from '../shared/keycodes/keycodes'
import {stringifyWithBigIntUid} from '../shared/vil-compat'
import {deserializeAllMacros,macroActionsToJson,jsonToMacroActions,serializeAllMacros} from '../shared/macro'
import definition from './definition.json'
// Mapper 06c snapshot reader with 07d write capability detection.
const uuid=n=>('f96d78'+n+'-9383-4bea-820a-bd742a1215bc').toUpperCase();
const hex=n=>n.toString(16).padStart(4,'0').toUpperCase();
async function readAll(svc,show){
 const bytes=new Uint8Array(2640);
 let generation,token;
 const parts=[];
 for(let i=0;i<6;i++)parts.push(await svc.getCharacteristic(uuid(30+i)));
 for(let b=0;b<3;b++){
  if(b){
   const selector=await svc.getCharacteristic(uuid(36));
   const cmd=Uint8Array.of(6,generation,b,0,...token);
   if(selector.writeValueWithResponse)await selector.writeValueWithResponse(cmd);
   else await selector.writeValue(cmd);
  }
  for(let i=0;i<6;i++){
   let d;
   for(let attempt=0;attempt<10;attempt++){
    d=await parts[i].readValue();
    if(d.byteLength!==154)throw Error('受信 '+d.byteLength+' / 154 バイト');
    if(!d.getUint8(4))throw Error('ロック中。再解除してください');
    if(d.getUint32(0)!==0x4d415036)throw Error('06cファームを確認してください');
    generation??=d.getUint8(4);
    if(generation!==d.getUint8(4))throw Error('解除状態が変わりました');
    if(d.getUint8(5)===b*6+i)break;
    if(!b||i||attempt===9)throw Error('再解除して最初から読み直してください');
    await new Promise(done=>setTimeout(done,100));
   }
   if(i===5){
    const t=Array.from({length:8},(_,k)=>d.getUint8(146+k));
    if(token&&String(t)!==String(token))throw Error('接続が変わりました');
    token=t;
   }
   for(let j=0;j<(i===5?140:148);j++)bytes[b*880+i*148+j]=d.getUint8(6+j);
  }
  show('受信 '+(b+1)+' / 3');
 }
 const view=new DataView(bytes.buffer);
 const data=Array.from({length:440},(_,i)=>view.getUint16(i*2));
 data.settings=decodeExtra(new DataView(bytes.buffer,880));
 data.session={generation,token,writable:bytes[894]===8};
 return data;
}
function decodeExtra(d){
 const octets=(pos,n)=>Array.from({length:n},(_,i)=>d.getUint8(pos+i));
 const words=(pos,n)=>Array.from({length:n},(_,i)=>d.getUint16(pos+2*i,true));
 const rows=(pos,n,f)=>Array.from({length:n},(_,i)=>f(pos+i*10));
 if(d.getUint8(12)!==1||d.getUint8(13)!==255)throw Error('エンコーダー構成が異なります');
 return {
  uid:octets(0,8).map(x=>hex(x).slice(-2)).join(''),
  layoutOptions:d.getUint32(8,true),
  encoder:Array.from({length:8},(_,i)=>words(16+4*i,2)),
  timing:words(48,10),macroBytes:octets(80,512),
  tapDance:rows(600,32,p=>words(p,5)),
  override:rows(920,32,p=>octets(p,10)),
  combo:rows(1240,8,p=>words(p,5))
 };
}
const timingIds=[2,7,6,18,19,22,23,25,26,27];
function validate(file){
 if(file?.format!=='mapper-settings-1')throw Error('06cのJSONを選択してください');

 const s=file.settings,valid=(x,max=65535)=>Number.isInteger(x)&&x>=0&&x<=max;
 const vec=(v,len,max)=>Array.isArray(v)&&v.length===len&&v.every(x=>valid(x,max));
 const mat=(v,n,len,max)=>Array.isArray(v)&&v.length===n&&v.every(r=>vec(r,len,max));
 if(!s||!(/^[\dA-F]{16}$/i.test(s.uid))||!valid(s.layoutOptions,4294967295)||!mat(s.encoder,8,2)||!vec(s.timing,10)||!vec(s.macroBytes,512,255)||!mat(s.tapDance,32,5)||!mat(s.override,32,10,255)||!mat(s.combo,8,5))throw Error('追加設定の形式が違います');
 return s;
}
export function snapshot(file){
 const s=validate(file)
 if(s.uid.toUpperCase()!=='B9BC09B29D374CEA')throw Error('共用ファームのUIDと異なります')
 const rows=(a,n)=>Array.isArray(a)&&a.length===n
 if(!rows(file.layout,8)||!file.layout.every(l=>rows(l,5)&&l.every(r=>rows(r,11)&&r.every(k=>Number.isInteger(k)&&k>=0&&k<=65535))))throw Error('配列の形式が違います')
 recreateKeyboardKeycodes({vialProtocol:6,layers:8,macroCount:32,tapDanceCount:32,customKeycodes:definition.customKeycodes,midi:'',supportedFeatures:new Set(['caps_word','persistent_default_layer'])})
 const key=k=>{
  const v=serialize(k)
  if((typeof v==='number'?v:deserialize(v))!==k)throw Error('変換できないキー '+hex(k))
  return v
 }
 const macro=deserializeAllMacros(s.macroBytes,6,32).map(m=>JSON.parse(macroActionsToJson(m)))
 const bytes=serializeAllMacros(macro.map(m=>jsonToMacroActions(JSON.stringify(m))),6)
 if(macro.length!==32||bytes.some((x,i)=>s.macroBytes[i]!==x))throw Error('マクロの再変換が一致しません')
 return stringifyWithBigIntUid({
  version:1,vial_protocol:6,via_protocol:9,macro,alt_repeat_key:[],
  layout:file.layout.map(l=>l.map(r=>r.map(key))),
  encoder_layout:s.encoder.map(r=>[r.map(key)]),layout_options:s.layoutOptions,
  settings:Object.fromEntries(timingIds.map((id,i)=>[id,s.timing[i]])),
  tap_dance:s.tapDance.map(r=>[...r.slice(0,4).map(key),r[4]]),
  combo:s.combo.map(r=>r.map(key)),
  key_override:s.override.map(r=>({
   trigger:key(r[0]+256*r[1]),replacement:key(r[2]+256*r[3]),layers:r[4]+256*r[5],
   trigger_mods:r[6],negative_mod_mask:r[7],suppressed_mods:r[8],options:r[9]
  }))
 },0xEA4C379DB209BCB9n)
}
export async function readDevice(show){
 if(!navigator.bluetooth?.requestDevice)throw Error('Bluefyで開いてください')
 show('検索中')
 const d=await navigator.bluetooth.requestDevice({filters:[{services:['battery_service']}],optionalServices:[uuid(20)]})
 show('接続中 '+(d.name||''))
 const server=d.gatt.connected?d.gatt:await d.gatt.connect()
 const svc=await server.getPrimaryService(uuid(20))
 const data=await readAll(svc,show)
 return {raw:asFile(data),name:d.name,id:d.id,data,svc}
}
function asFile(data){
 const layout=Array.from({length:8},(_,l)=>Array.from({length:5},(_,r)=>data.slice(l*55+r*11,l*55+r*11+11)))
 return snapshot({format:'mapper-settings-1',layout,settings:data.settings})
}
const basic=n=>n===1||(n>=4&&n<=115)
export async function applyBatch(device,raw,out,show){
 const original=JSON.parse(raw)
 const keys=out.layout.flat(2),before=original.layout.flat(2)
 const changes=keys.flatMap((k,i)=>k===before[i]?[]:[i])
 if(!changes.length||changes.length>8||keys.length!==440)throw Error('変更は1〜8キーにしてください')
 const expected=device.data.slice()
 const rows=changes.map(i=>{
  const old=device.data[i],next=typeof keys[i]==='number'?keys[i]:deserialize(keys[i])
  if(!basic(old)||!basic(next)||serialize(next)!==keys[i])throw Error('通常キーまたは▽のみ対応')
  expected[i]=next
  return 'L'+Math.floor(i/55)+' 行'+(1+Math.floor(i%55/11))+' 列'+(1+i%11)+'  '+before[i]+' → '+keys[i]
 })
 const fresh=await readDevice(show)
 if(!device.id||device.id!==fresh.id||!fresh.data.session.writable||fresh.raw!==raw)
  throw Error('接続先または設定が違います。最初から読み直してください')
 const {generation,token}=fresh.data.session
 if(!confirm([fresh.name+' に'+changes.length+'キー保存しますか？',...rows].join('\n')))return
 const selector=await fresh.svc.getCharacteristic(uuid(36))
 const first=await fresh.svc.getCharacteristic(uuid(30))
 const send=c=>selector.writeValueWithResponse?selector.writeValueWithResponse(c):selector.writeValue(c)
 async function wait(test){
  for(let n=0;n<15;n++){
   await new Promise(done=>setTimeout(done,100))
   if(test(await first.readValue()))return
  }
  throw Error('応答なし')
 }
 for(const i of changes){
  for(const fields of [[9,generation,i>>8,i&255],[10,generation,device.data[i],expected[i]]]){
   const packet=Uint8Array.of(...fields,...token)
   await send(packet)
   await wait(d=>packet.every((x,k)=>d.getUint8(k)===x))
  }
 }
 show('本体保存・再照合中')
 try{
  await send(Uint8Array.of(11,generation,changes.length,0,...token))
  await wait(d=>d.getUint32(0)===0x4d415036&&d.getUint8(5)===0)
  const check=await readAll(fresh.svc,show)
  if(check.session.generation!==generation||String(check.session.token)!==String(token)||
     check.some((k,j)=>k!==expected[j])||JSON.stringify(check.settings)!==JSON.stringify(device.data.settings))
   throw Error()
  return {...fresh,count:changes.length,raw:asFile(check),data:check}
 }catch{throw Error('保存結果不明。再送せず再読込してください')}
}
