// SPDX-License-Identifier: GPL-3.0-or-later
import {snapshot,readDevice,applyBatch} from './ble'
import {useState,useEffect} from 'react'
import {recreateKeyboardKeycodes} from '../shared/keycodes/keycodes'
import {isVilFile,hasValidKeycodes} from '../shared/vil-file'
import {vialGuiToVil,vilToVialGuiJson,extractUidFromJson,stringifyWithBigIntUid} from '../shared/vil-compat'
import {jsonToMacroActions,serializeAllMacros,macroKeycodesFit} from '../shared/macro'
import {downloadText} from './file-io'
import definition from './definition.json'
let source:any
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
// Store only checksums and two reversible test values in this tab.
const draftKey='mapper.daily.draft'
function readDraft(){try{return JSON.parse(sessionStorage.getItem(draftKey)||'null')}catch{return null}}
const auditKey=(id:string)=>'mapper.daily:'+id
async function fingerprint(raw:string){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))
 return Array.from(new Uint8Array(bytes)).join('.')
}
function audit(device:any){
 try{return JSON.parse(sessionStorage.getItem(auditKey(device.id))||'null')}catch{return null}
}
async function compareSaved(device:any){
 const record=audit(device)
 if(!record)return ''
 try{
  const hash=await fingerprint(device.raw)
  if(hash===record.expected)return '前回保存と全8項目一致'

  return '前回保存と不一致。差分で保存済みファイルと比較'
 }catch{return '照合できません'}
}
async function remember(device:any){
 try{
  const record=audit(device)||{}
  record.expected=await fingerprint(device.raw)
  if(record.before===record.expected){delete record.before;delete record.values}
  sessionStorage.setItem(auditKey(device.id),JSON.stringify(record))
  return true
 }catch{return false}
}
export function Start({open}:any){
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 function start(raw:string,device?:any,name?:string){
  const v=convert(raw)
  source=device
  v.definition={...definition,name:device?.name||name||definition.name}
  original=raw;baseline=JSON.parse(raw);open(v)
 }
 return <main className="landing"><section>
 <p className="eyebrow">roBaish　/　moNa2</p>
 <h1>Mapper</h1>
 <p>右手側の最上段、両端のキーを同時に2秒押して離します。60秒以内に自分のキーボードを選択してください。</p>
 <button disabled={busy} onClick={async()=>{
  setBusy(true)
  try{const d=await readDevice(setError);d.result=await compareSaved(d);start(d.raw,d)}
  catch(e){setError(String(e));setBusy(false)}
 }}>キーボードから読む</button>
 <label>ファイルを開く　.vil / 06c JSON
 <input style={{display:'none'}} disabled={busy} type="file" onChange={async e=>{
  const f=e.target.files?.[0];e.target.value='';if(!f)return
  try{
   if(f.size>4194304)throw Error('ファイルが大きすぎます')
   const raw=await f.text(),data=JSON.parse(raw)
   if(data.format==='mapper-settings-1')start(snapshot(data),null,typeof data.name==='string'?data.name:undefined);else start(raw)
  }catch(err){setError(err instanceof SyntaxError?'JSON形式を確認してください':String(err))}
 }}/></label>
 <p role="alert" style={{color:'#c04f37'}}>{error}</p>
 <aside>Bluefy · 08ファーム対応<br/>本体保存の前にもう一度解除してください。ファイルだけを開いた場合はコピー保存できます。<br/>Pipette v0.6.4 ベースの非公式版</aside>
 <a href="./source.zip" download style={{display:'inline-block',marginTop:16,textDecoration:'underline'}}>変更版ソース・ライセンス</a></section></main>
}
const sections:Record<string,string>={layout:'配列',encoder_layout:'回転',tap_dance:'Tap Dance',combo:'Combo',key_override:'Override',settings:'本体設定',macro:'マクロ',layout_options:'レイアウト'}
function changes(out:any){
 return Object.keys(sections).filter(k=>!eq(out[k],baseline[k]))
}
// Only replace changed values. Preserve large integers and extensions in the input.
function replaceField(raw:string,k:string,value:any){
 const matches=[...raw.matchAll(new RegExp('"'+k+'"\\s*:\\s*','g'))]
 if(matches.length!==1)throw Error(k+' の位置を特定できません')
 const start=matches[0].index!+matches[0][0].length
 let end=start,depth=0,str=false
 for(;end<raw.length;end++){
  const ch=raw[end]
  if(str&&ch==='\\'){end++;continue}
  if(ch==='"')str=!str
  if(str)continue
  if(!depth&&',}'.includes(ch))break
  if('[{'.includes(ch))depth++
  if(']}'.includes(ch))depth--
 }
 return raw.slice(0,start)+JSON.stringify(value)+raw.slice(end)
}
function checkedOutput(json:string,file=false){
 const out=JSON.parse(json)
 if(!baseline||extractUidFromJson(json)!==extractUidFromJson(original))throw Error('UIDを確認してください')
 if(!eq(out.alt_repeat_key,baseline.alt_repeat_key))throw Error('Alt Repeat は未対応です')
 const diff=changes(out)
 if(!file&&diff.some(k=>k!=='layout'))throw Error('追加設定は「コピーを保存」で保存してください')
 const a=baseline.layout.flat(2),b=out.layout.flat(2)
 if(a.some((v:any,i:number)=>(v===-1||b[i]===-1)&&b[i]!==v))throw Error('未定義枠に変更があります')
 let text=original
 const expected={...baseline}
 for(const k of diff){
  if(Array.isArray(baseline[k])&&baseline[k].length!==out[k]?.length)throw Error(k+' の枠数が変化しました')
  text=replaceField(text,k,out[k])
  expected[k]=out[k]
 }
 if(!eq(JSON.parse(text),expected))throw Error('保存前の照合に失敗しました')
 convert(text)
 return text
}
export async function saveVil(json:string,deviceName?:string){
 const text=checkedOutput(json,true)
 const name='Mapper-'+Date.now()+'.vil'
 const file=new File([text],name,{type:'application/octet-stream'})
 if(navigator.canShare?.({files:[file]})){
  try{await navigator.share({files:[file]})}
  catch(e){if(e instanceof Error&&e.name==='AbortError')return {success:false,error:'cancelled'};downloadText(text,name,'application/octet-stream')}
 }
 else downloadText(text,name,'application/octet-stream')
 return {success:true,filePath:name}
}
const timingNames:Record<string,string>={'2':'Combo 判定時間','6':'One Shot','7':'タップ判定時間','18':'タップ間隔','19':'Caps Lock 間隔','22':'Permissive Hold','23':'Hold on Other Key','25':'Quick Tap','26':'Unilateral Tap','27':'Prior Idle'}
function Diff({out,close}:any){
 const [reference,setReference]=useState({data:baseline,name:'読込時・本体保存後の値'})
 const [error,setError]=useState('')
 const [reveal,show]=useState(false)
 const rows:any[]=[]
 function walk(k:string,a:any,b:any,path:string[]=[]){
  if(eq(a,b))return
  if(k==='macro'&&path.length===1){rows.push([k,'M'+path[0],a,b]);return}
  if(a&&b&&typeof a==='object'&&typeof b==='object'){
   for(const id of new Set([...Object.keys(a),...Object.keys(b)]))walk(k,a[id],b[id],[...path,id])
   return
  }
  const [i,j,c]=path
  const label:Record<string,string>={
   layout:'L'+i+' 行'+(+j+1)+' 列'+(+c+1),
   encoder_layout:'L'+i+(c==='0'?' 反時計回り':' 時計回り'),
   tap_dance:'TD'+i+' '+['単打','長押し','二打','タップホールド','判定時間'][+j],
   combo:'#'+i+(j==='4'?' 出力':' 入力'+(+j+1)),
   key_override:'#'+i+' '+j,settings:timingNames[i]||i,layout_options:'オプション'
  }
  rows.push([k,label[k],a,b])
 }
 for(const k of Object.keys(sections))walk(k,reference.data[k],out[k])
 function fmt(k:string,x:any){
  if(x===undefined)return '項目なし'
  if(k==='macro'&&!reveal)return '非表示'
  if(x==='KC_TRNS')return '▽'
  return typeof x==='string'?x:JSON.stringify(x)
 }
 async function compare(f:File){
  try{
   if(f.size>4194304)throw Error('ファイルが大きすぎます')
   const text=await f.text(),data=JSON.parse(text)
   const raw=data.format==='mapper-settings-1'?snapshot(data):text
   convert(raw)
   setReference({data:JSON.parse(raw),name:f.name});setError('');show(false)
  }catch{setError('比較できません。共用 .vil または06c JSONを確認してください')}
 }
 return <div className="audit" role="dialog" aria-modal="true" aria-label="差分の詳細">
 <section><header><b>差分　{rows.length} 件</b><button onClick={close}>閉じる</button></header>
 <div className="audit-actions"><label>ファイルと比較<input type="file" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void compare(f)}}/></label>
 <button onClick={()=>{setReference({data:baseline,name:'読込時・本体保存後の値'});setError('');show(false)}}>比較元をリセット</button>
 {rows.some(r=>r[0]==='macro')&&<button onClick={()=>show(!reveal)}>{reveal?'マクロを隠す':'マクロを表示'}</button>}</div>
 <p>{error||('比較元　'+reference.name+'　／　表示のみ・本体変更なし')}</p>
 <div className="audit-scroll"><table><thead><tr><th>設定</th><th>位置・項目</th><th>比較元</th><th>現在の編集内容</th></tr></thead>
 <tbody>{rows.map(([k,id,a,b],n)=><tr key={n}><td>{sections[k]}</td><td>{id}</td><td>{fmt(k,a)}</td><td>{fmt(k,b)}</td></tr>)}</tbody></table>
 {!rows.length&&<p>全8項目一致</p>}</div></section></div>
}
export function Bar({keyboard}:any){
 const [busy,lock]=useState(false)
 const [details,display]=useState<any>(null)
 const [message,note]=useState(source?.result||'')
 function report(out:any){
  return changes(out).map(k=>{
   if(k==='layout_options')return sections[k]+' '+baseline[k]+'→'+out[k]
   const a=k==='layout'?baseline.layout.flat(2):baseline[k]
   const b=k==='layout'?out.layout.flat(2):out[k]
   const ids=Object.keys(b).filter(i=>!eq(a[i],b[i]))
   if(k==='layout')return '配列 '+ids.length+'キー'
   return sections[k]+' ['+ids.slice(0,8).join(',')+(ids.length>8?'…':'')+']'
  }).join('・')||'変更なし'
 }
 async function restoreFile(f:File){
  lock(true)
  try{
   if(f.size>4194304)throw Error('ファイルが大きすぎます')
   const text=await f.text(),parsed=JSON.parse(text)
   const raw=parsed.format==='mapper-settings-1'?snapshot(parsed):text
   const data=JSON.parse(raw)
   const current=JSON.parse(checkedOutput(keyboard.serializeVialGui(),true))
   if(extractUidFromJson(raw)!==extractUidFromJson(original)||data.vial_protocol!==6)throw Error('UID・形式が違います')
   const target={...baseline}
   for(const k of Object.keys(sections))target[k]=data[k]
   const kept:string[]=[]
   if(source){
    if(target.layout_options===-1){target.layout_options=baseline.layout_options;kept.push('未指定レイアウト')}
    if(target.key_override?.length===0&&baseline.key_override.length){target.key_override=baseline.key_override;kept.push('空のOverride一覧')}
    let holes=0
    target.layout=target.layout.map((layer:any,l:number)=>layer.map((row:any,r:number)=>row.map((x:any,c:number)=>{
     if(x!==-1)return x
     holes++;return baseline.layout[l][r][c]
    })))
    if(holes)kept.push('未定義'+holes+'枠')
   }
   const checked=checkedOutput(stringifyWithBigIntUid(target,BigInt(extractUidFromJson(original))),true)
   const v=convert(checked)
   if(!confirm('現在の編集内容を置き換えますか？\n'+report(current)+' → '+report(target)+(kept.length?'\n読み込み時の値を維持：'+kept.join('・'):'')+'\n本体への書き込みはありません。'))return
   v.definition={...definition,name:source?.name||definition.name}
   keyboard.loadPipetteFile(v)
   note('復元プレビュー・本体未保存')
  }catch(e){note(String(e))}finally{lock(false)}
 }
 const [dirty,mark]=useState(false)
 const [draft,showDraft]=useState(readDraft)
 const [auto,toggle]=useState(false)
 const draftId=source?.id||'file'
 useEffect(()=>{
  function check(){
   try{
    const json=keyboard.serializeVialGui()
    const changed=changes(JSON.parse(json)).length>0
    mark(changed)
    if(auto&&changed){
     const raw=checkedOutput(json,true)
     if(raw!==readDraft()?.raw){
      const entry={id:draftId,raw,at:new Date().toLocaleTimeString('ja-JP')}
      sessionStorage.setItem(draftKey,JSON.stringify(entry))
      showDraft(entry)
     }
    }
   }catch{if(auto){toggle(false);note('下書き保存不可。コピーを保存してください')}}
  }
  const timer=setTimeout(check,350)
  function guard(e:BeforeUnloadEvent){if(dirty||busy){e.preventDefault();e.returnValue=''}}
  window.addEventListener('beforeunload',guard)
  document.addEventListener('visibilitychange',check)
  return ()=>{clearTimeout(timer);window.removeEventListener('beforeunload',guard);document.removeEventListener('visibilitychange',check)}
 },[keyboard,dirty,auto,busy])
 function toggleDraft(){
  if(auto){toggle(false);return}
  if(confirm('このタブにマクロを含む下書きを一時保存します。以前の下書きは次の変更で上書きされます。'))toggle(true)
 }
 return <div className="daily">
 {busy&&<div style={{position:'fixed',inset:0,zIndex:9999,background:'rgba(10,30,35,.25)',display:'grid',placeItems:'center'}}><span style={{padding:18,background:'#133b36',borderRadius:12}}>{message||'処理中'}</span></div>}
 <b>Mapper</b><span>{source?.id?"BLE":"ファイル"}{dirty?" · 編集中":""}</span> {source?.id&&source.data.session.writable?<button disabled={busy} style={{background:'#fff',color:'#163d38',padding:6,borderRadius:6}} onClick={async()=>{
  lock(true)
  try{
   const json=keyboard.serializeVialGui()
   const saved=await applyBatch(source,original,JSON.parse(checkedOutput(json,true)),note,report(JSON.parse(json)))
   if(saved){source=saved;original=saved.raw;baseline=JSON.parse(original);mark(false);note('本体保存・440枠と追加設定確認済み'+(await remember(saved)?'':'（再照合記録なし）'))}
   else note('キャンセル')
  }catch(e){note(String(e))}finally{lock(false)}
 }}>再解除後に保存</button>:<span>本体書込なし</span>}
 <button disabled={busy} onClick={()=>{try{display(JSON.parse(keyboard.serializeVialGui()))}catch(e){note(String(e))}}}>差分</button>
 {details&&<Diff out={details} close={()=>display(null)}/>}
 <label style={{cursor:'pointer'}}>復元<input type="file" hidden disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void restoreFile(f)}}/></label>
 <details className="draft"><summary>下書き{auto?' ●':''}</summary><div>
 <button disabled={busy} onClick={toggleDraft}>{auto?'自動保存を停止':'自動保存を開始'}</button>
 {draft&&<><button disabled={busy||draft.id!==draftId} onClick={()=>void restoreFile(new File([draft.raw],'draft.vil'))}>下書きを復元 {draft.at}</button>
 <button disabled={busy} onClick={()=>{if(confirm('このタブの下書きを削除しますか？')){sessionStorage.removeItem(draftKey);showDraft(null);toggle(false)}}}>下書きを削除</button></>}
 </div></details>
 <button disabled={busy} style={{marginLeft:'auto',background:'#e6fff6',color:'#13473b',borderRadius:7,padding:'6px 12px'}} onClick={async()=>{
 try{const r=await saveVil(keyboard.serializeVialGui());note(r.success?'保存操作を完了':'キャンセル')}catch(e){note(String(e))}
 }}>コピーを保存</button><span role="status">{message}</span></div>
}
