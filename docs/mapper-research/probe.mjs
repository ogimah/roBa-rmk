import{registerHooks}from'node:module'
import fs from'node:fs'
import{isDeepStrictEqual as eq}from'node:util'
registerHooks({resolve(s,c,n){if(s.startsWith('.')&&!s.endsWith('.ts')&&fs.existsSync(new URL(s+'.ts',c.parentURL)))return n(s+'.ts',c);if(s.endsWith('.json'))return {...n(s,c),importAttributes:{type:'json'}};return n(s,c)}})
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const root=pathToFileURL(resolve(process.argv[2],'src/shared')).href+'/'
const k=await import(root+'keycodes/keycodes.ts')
const v=await import(root+'vil-compat.ts')
k.recreateKeyboardKeycodes({vialProtocol:6,layers:8,macroCount:32,tapDanceCount:32,customKeycodes:JSON.parse(fs.readFileSync('vial.json')).customKeycodes,midi:'',supportedFeatures:new Set()})
const raw=fs.readFileSync('config/261109_robaish.vil','utf8')
const input=JSON.parse(raw)
const a=v.vialGuiToVil(input,raw,[])
const output=v.vilToVialGuiJson(a,{rows:5,cols:11,layers:8,encoderCount:1,vialProtocol:6,viaProtocol:9,macroActions:input.macro})
const b=JSON.parse(output)
console.log(process.argv[2],v.extractUidFromJson(raw)===v.extractUidFromJson(output),Object.keys(input).filter(n=>!eq(b[n],input[n])),eq(a,v.vialGuiToVil(b,output,[])))
const m=await import(root+'macro.ts')
const acts=input.macro.map(entry=>m.jsonToMacroActions(JSON.stringify(entry)))
const buf=m.serializeAllMacros(acts,6)
const restored=m.deserializeAllMacros(buf,6,32).map(group=>JSON.parse(m.macroActionsToJson(group)))
console.log('macro',buf.length,eq(input.macro,restored),eq(buf,m.serializeAllMacros(restored.map(e=>m.jsonToMacroActions(JSON.stringify(e))),6)))
const test=structuredClone(input)
test.key_override=Array.from({length:32},(_,i)=>({trigger:'KC_A',replacement:'KC_B',layers:65535,trigger_mods:1,negative_mod_mask:2,suppressed_mods:4,options:i%2?129:1}))
const round=JSON.parse(v.vilToVialGuiJson(v.vialGuiToVil(test,raw,buf),{rows:5,cols:11,layers:8,encoderCount:1,vialProtocol:6,viaProtocol:9,macroActions:input.macro}))
console.log('synthetic overrides',eq(round.key_override,test.key_override))
