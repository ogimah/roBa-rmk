// SPDX-License-Identifier: GPL-3.0-or-later
import {snapshot,readDevice} from './ble'
import {useState} from 'react'
import {recreateKeyboardKeycodes} from '../shared/keycodes/keycodes'
import {isVilFile,hasValidKeycodes} from '../shared/vil-file'
import {vialGuiToVil,vilToVialGuiJson,extractUidFromJson} from '../shared/vil-compat'
import {jsonToMacroActions,serializeAllMacros,macroKeycodesFit} from '../shared/macro'
import {downloadText} from './file-io'
import definition from './definition.json'
let original:string,baseline:any
function canonical(x:any):any{
 if(Array.isArray(x))return x.map(canonical)
 if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]))
 return x
}
const eq=(a:any,b:any)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b))
function convert(raw:string){
 const data=JSON.parse(raw)
 const {layout,macro,tap_dance}=data
 if(extractUidFromJson(raw)!=='0xEA4C379DB209BCB9'||data.vial_protocol!==6||layout?.length!==8||
 !layout.every((l:any)=>l.length===5&&l.every((r:any)=>r.length===11)))throw Error('roBaish / moNa2 の8層 .vil を選んでください')
 recreateKeyboardKeycodes({vialProtocol:6,layers:8,macroCount:macro.length,tapDanceCount:tap_dance.length,customKeycodes:definition.customKeycodes,midi:'',supportedFeatures:new Set(['caps_word','persistent_default_layer'])})
 if(!Array.isArray(macro)||macro.length>32||tap_dance.length>32||data.combo.length>8||data.key_override.length>32)throw Error('共用ファームの設定上限を確認してください')
 const actions=macro.map((a:any)=>jsonToMacroActions(JSON.stringify(a)))
 if(actions.some((a:any)=>!a||!macroKeycodesFit(a,6)))throw Error('未対応のマクロがあります')
 const buffer=serializeAllMacros(actions,6)
 if(buffer.length>512)throw Error('マクロ容量を超えています')
 const v={...vialGuiToVil(data,raw,buffer),definition,version:2,macroJson:macro,vialProtocol:6,viaProtocol:9,featureFlags:1}
 if(!isVilFile(v)||!hasValidKeycodes(v))throw Error('キーコードを確認してください')
 const round=JSON.parse(vilToVialGuiJson(v,{rows:5,cols:11,layers:8,encoderCount:1,vialProtocol:6,viaProtocol:9,macroActions:macro}))
 for(const k of ['layout','encoder_layout','tap_dance','combo','key_override','settings']){
  if(!eq(data[k],round[k]))throw Error(k+' の再出力が一致しないため中止しました')
 }
 return v
}
export function Start({open}:any){
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 function start(raw:string){
  const v=convert(raw)
  original=raw;baseline=JSON.parse(raw);open(v)
 }
 return <main style={{maxWidth:640,margin:'10vh auto',padding:32,lineHeight:1.8}}>
 <p style={{letterSpacing:3,fontWeight:700}}>MAPPER　07b　/　BLE + FILE</p>
 <h1 style={{fontSize:32,margin:'16px 0'}}>キー配列を編集</h1>
 <p>roBaish・moNa2 用。06cファームで右手側の最上段両端を同時に2秒押して離し、60秒以内に選択してください。</p>
 <button disabled={busy} style={{padding:16,background:'#133b36',color:'white',borderRadius:12,marginTop:16}} onClick={async()=>{
  setBusy(true)
  try{start(await readDevice(setError))}
  catch(e){setError(String(e));setBusy(false)}
 }}>キーボードから読む</button>
 <label style={{display:'block',margin:'24px 0',padding:20,background:'#006958',color:'white',borderRadius:14,cursor:'pointer'}}>06c JSON または .vil を開く
 <input style={{display:'none'}} disabled={busy} type="file" onChange={async e=>{
  const f=e.target.files?.[0];e.target.value='';if(!f)return
  try{
   if(f.size>4194304)throw Error('ファイルが大きすぎます')
   const raw=await f.text(),data=JSON.parse(raw)
   start(data.format==='mapper-settings-1'?snapshot(data):raw)
  }catch(err){setError(err instanceof SyntaxError?'JSON形式を確認してください':String(err))}
 }}/></label>
 <p role="alert" style={{color:'#c04f37'}}>{error}</p>
 <p>Pipette v0.6.4 を使った非公式の試験版です。配列編集とコピー保存のみが対象です。ファイルは端末内で処理し、実機には書き込みません。</p>
 <a href="./source.zip" download style={{display:'inline-block',marginTop:16,textDecoration:'underline'}}>変更版ソース・ライセンス</a></main>
}
export async function saveVil(json:string,deviceName?:string){
 const out=JSON.parse(json)
 if(!baseline||extractUidFromJson(json)!==extractUidFromJson(original))throw Error('UIDを確認してください')
 for(const k of ['encoder_layout','tap_dance','combo','key_override','alt_repeat_key','settings','macro','layout_options']){
  if(!eq(out[k],baseline[k]))throw Error('配列以外に差分があります。保存中止 '+k)
 }
 // Replace the top-level layout array only. Preserve UID digits, unknown fields and macros byte-for-byte.
 const matches=[...original.matchAll(/"layout"\s*:\s*\[/g)]
 if(matches.length!==1)throw Error('layoutが特定できません')
 const start=matches[0].index!+matches[0][0].length-1
 let end=start,depth=0,str=false
 for(;end<original.length;end++){
  const ch=original[end]
  if(str&&ch==='\\'){end++;continue}
  if(ch==='"')str=!str
  if(!str&&ch==='[')depth++
  if(!str&&ch===']'&&--depth===0)break
 }
 const text=original.slice(0,start)+JSON.stringify(out.layout)+original.slice(end+1)
 if(!eq(JSON.parse(text),{...baseline,layout:out.layout}))throw Error('保存前の照合に失敗しました')
 const a=JSON.parse(original).layout.flat(2),b=out.layout.flat(2)
 if(a.some((v:any,i:number)=>v===-1&&b[i]!==v))throw Error('未定義枠に変更があります')
 const checked=convert(text)
 if(!eq(checked.keymap,vialGuiToVil(out,json,[]).keymap))throw Error('再読込で配列が変化しました')
 const name='Mapper07b-'+Date.now()+'.vil'
 const file=new File([text],name,{type:'application/octet-stream'})
 if(navigator.canShare?.({files:[file]})){
  try{await navigator.share({files:[file]})}
  catch(e){if(e instanceof Error&&e.name==='AbortError')return {success:false,error:'cancelled'};downloadText(text,name,'application/octet-stream')}
 }
 else downloadText(text,name,'application/octet-stream')
 return {success:true,filePath:name}
}
export function Bar({keyboard}:any){
 const [message,note]=useState('')
 return <div style={{display:'flex',alignItems:'center',gap:14,padding:'6px 14px',background:'#133b36',color:'white',fontSize:13}}>
 <b>Mapper 07b</b><span>配列のみ・実機書込なし</span>
 <button style={{marginLeft:'auto',background:'#e6fff6',color:'#13473b',borderRadius:7,padding:'6px 12px'}} onClick={async()=>{
 try{const r=await saveVil(keyboard.serializeVialGui());note(r.success?'保存操作を完了':'キャンセル')}catch(e){note(String(e))}
 }}>コピーを保存</button><span role="status">{message}</span></div>
}
