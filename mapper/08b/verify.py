"""Run against the local 08 preview. Supply the URL and the repository's 261109_robaish.vil fixture."""
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

url, fixture = sys.argv[1:]
with TemporaryDirectory() as temp, sync_playwright() as w:
    b=w.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(viewport={'width':1024,'height':768},has_touch=True,is_mobile=True)
    p.set_default_timeout(6500)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    def load(path):
        p.goto(url)
        p.locator('input[type=file]').first.set_input_files(str(path))
    def save(name):
        target=Path(temp)/name
        with p.expect_download() as dl:
            p.get_by_text('コピーを保存',exact=True).tap()
        dl.value.save_as(target)
        return target
    orig=json.loads(Path(fixture).read_text())
    for mode in ['uid','key']:
        data=json.loads(Path(fixture).read_text())
        if mode=='uid':data['uid']-=1
        else:data['layout'][0][0][0]='KC_NOT_A_REAL_KEY'
        path=Path(temp)/'bad.vil'
        path.write_text(json.dumps(data))
        load(path)
        expect(p.get_by_role('alert')).not_to_be_empty()
        print('Rejected',mode)
    # Extension data must survive the editor even when the UID exceeds JS safe integers.
    orig['unknown_future_field']={'sentinel':123456789123456789}
    sample=Path(temp)/'input.vil'
    sample.write_text(json.dumps(orig))
    load(sample)
    expect(p.get_by_test_id('editor-content')).to_be_visible()
    p.get_by_text('Layers',exact=True).first.tap()
    for width,height in [(1024,684),(960,660),(1180,740),(1024,768)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(250)
        panel=p.get_by_test_id('keymap-picker-region')
        metrics=panel.evaluate("""e=>{
          const tabs=e.querySelector('[data-testid=tabbed-keycodes-root] .overflow-x-auto')
          const items=e.querySelector('.grid-rows-1 > .overflow-y-auto:not(.invisible)')
          return [e.scrollWidth-e.clientWidth,tabs.scrollWidth-tabs.clientWidth,
                  items.scrollWidth-items.clientWidth,items.clientHeight]
        }""")
        print(width,height,metrics)
        assert metrics[:3]==[0,0,0] and metrics[3]>=90
    p.get_by_text('Basic',exact=True).first.tap()
    print('Initial zoom',p.get_by_test_id('scale-display').first.inner_text())
    assert json.loads(save('base.vil').read_text())==orig
    p.get_by_text('Q',exact=True).first.tap()
    f1=p.get_by_text('F1',exact=True)
    f1.last.tap()
    expect(f1).to_have_count(2)
    p.get_by_test_id('undo-button').tap()
    expect(f1).to_have_count(1)
    p.get_by_test_id('redo-button').tap()
    expect(f1).to_have_count(2)
    result=save('edit.vil')
    orig['layout'][0][0][0]='KC_F1'
    assert json.loads(result.read_text())==orig
    load(result)
    expect(p.get_by_test_id('editor-content')).to_be_visible()
    assert json.loads(save('reload.vil').read_text())==orig
    assert not errors,errors
    print('PASS: Q to F1, Undo/Redo, copy, reopen, 64-bit UID, all other values')
    p.add_init_script("""(()=>{
      const a=new Uint8Array(2640),v=new DataView(a.buffer)
      v.setUint16(0,20);v.setUint16(2,0x5700)
      a.set([185,188,9,178,157,55,76,234],880)
      a.set([1,255],892);a.set([4,0,5,0],896)
      a.set([1,1,4],960);a.set([4,0,5,0,6,0,7,0,200,0],1480)
      a.set([4,0,5,0,255,0,1,2,4,129],1800)
      a.set([4,0,5,0,0,0,0,0,6,0],2120)
      window.commands=[]
      if(sessionStorage.simulated)a.set(JSON.parse(sessionStorage.simulated))
      let bank=0,ack=null; a[894]=9;let edits=[],index;v.setUint16(770,58);v.setUint16(772,1);window.pair=()=>[a[771],a[773]]
      const svc={getCharacteristic(id){
        const i=Number(id.slice(6,8))-30
        return {writeValueWithResponse(c){if(i!==6)throw Error();commands.push([...c])
          if(c[0]===6)bank=c[2]
          else if((c[0]&240)===128&&bank===2){
           if(window.interrupt)throw Error('disconnect')
           index=(c[0]&15)*256+c[1]
           if(index>=1100||index<=edits.at(-1)?.[0]||!c.slice(4).every(x=>x===12))throw Error()
           edits.push([index,c[2],c[3]]);ack=c
          }else if(c[0]===12&&edits.length===c[2]*256+c[3]&&c[1]===1){
           for(const [j,h,k] of edits)v.setUint16(j*2,h*256+k)
           if(window.corrupt)a[900]^=1;
           if(window.simulate)sessionStorage.simulated=JSON.stringify([...a]);edits=[];ack=null;bank=0
          }else throw Error()},
        readValue(){
          const d=new Uint8Array(154),start=bank*880+i*148
          if(ack){d.set(ack);return new DataView(d.buffer)}
          d.set([77,65,80,54,window.mode==='lock'?0:window.mode==='change'&&i===2?2:1,bank*6+i])
          d.set(a.slice(start,start+(i===5?140:148)),6)
          if(i===5)d.fill(12,146)
          return new DataView(d.buffer)
        }}
      }}
      Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:()=>(bank=0,{id:window.other?'other':'test',name:'moNa2',gatt:{connect:()=>({getPrimaryService:()=>svc})}})}})
    })()""")
    for mode in ['lock','change','ok']:
        p.goto(url)
        p.evaluate('m=>window.mode=m',mode)
        p.get_by_text('キーボードから読む').tap()
        if mode!='ok':
            expect(p.get_by_role('alert')).to_contain_text('ロック中' if mode=='lock' else '解除状態')
            assert p.evaluate('commands')==[]
    print(p.locator('body').inner_text()[:150])
    expect(p.get_by_test_id('editor-content')).to_be_visible()
    assert p.evaluate('commands')==[[6,1,i,0]+[12]*8 for i in [1,2]]
    base=json.loads(save('ble.vil').read_text())
    assert base['uid']==orig['uid'] and base['encoder_layout'][0]==[['KC_A','KC_B']]
    assert base['tap_dance'][0]==['KC_A','KC_B','KC_C','KC_D',200]
    assert base['key_override'][0]['options']==129 and base['macro'][0] and base['combo'][0][-1]=='KC_C'
    p.get_by_text('Q',exact=True).first.tap()
    p.get_by_text('F1',exact=True).last.tap()
    base['layout'][0][0][0]='KC_F1'
    expect(p.get_by_text('moNa2',exact=True).first).to_be_visible()
    write=p.get_by_text('再解除後に保存')
    p.evaluate('window.other=true')
    write.tap()
    expect(p.get_by_role('status').first).to_contain_text('機器または元設定')
    assert p.evaluate('commands.every(c=>c[0]===6)')
    p.evaluate('window.other=false')
    p.once('dialog',lambda dialog:dialog.dismiss())
    write.tap()
    expect(p.get_by_role('status').first).to_contain_text('キャンセル')
    assert p.evaluate('commands.every(c=>c[0]===6)')
    p.once('dialog',lambda dialog:dialog.accept())
    write.tap()
    expect(p.get_by_role('status').first).to_contain_text('440枠と追加設定確認済み')
    assert p.evaluate('commands.filter(c=>c[0]!==6).map(c=>c.slice(0,4))')==[[128,0,0,58],[12,1,0,1]]
    print('PASS: name, wrong device, cancellation, CAS and readback')
    edited=save('ble-edit.vil')
    assert json.loads(edited.read_text())==base
    for label,expected in [('L7 2キー試験',[59,60]),('L7 2キーを▽に戻す',[1,1])]:
        p.get_by_text(label,exact=True).tap()
        expect(p.get_by_role('status').first).to_contain_text('未保存')
        assert p.evaluate('pair()')!=expected
        p.once('dialog',lambda dialog:dialog.accept())
        write.tap()
        expect(p.get_by_role('status').first).to_contain_text('440枠と追加設定確認済み')
        assert p.evaluate('pair()')==expected
    print('PASS: L7 pair change and restore')
    load(edited)
    assert json.loads(save('reopen.vil').read_text())==base
    assert not errors,errors
    print('PASS: locked, generation change, 3 banks, BLE edit, copy and reopen')
    def fill(row,n):
        return [row]+[[0]*len(row)]*(n-1)
    layout=[[[0]*11 for _ in range(5)] for _ in range(8)]
    layout[0][0][:2]=[58,0x5700]
    layout[7][0][:2]=[58,1]
    snap=dict(format='mapper-settings-1',name='moNa2',layout=layout,settings=dict(
        uid='B9BC09B29D374CEA',layoutOptions=0,encoder=fill([4,5],8),timing=[0]*10,
        macroBytes=[1,1,4]+[0]*509,tapDance=fill([4,5,6,7,200],32),
        override=fill([4,0,5,0,255,0,1,2,4,129],32),combo=fill([4,5,0,0,6],8)))
    path=Path(temp)/'06c.json'
    path.write_text(json.dumps(snap))
    load(path)
    assert json.loads(save('snapshot.vil').read_text())==base
    assert not errors,errors
    print('PASS: 06c JSON matches edited BLE copy')
    changed=json.loads(edited.read_text())
    changed['layout'][0][0][0]='KC_E'
    changed['encoder_layout'][1][0]=['KC_J','KC_K']
    changed['tap_dance'][0]=['KC_I','KC_B','KC_G','KC_H',210]
    changed['combo'][0][-1]='KC_V'
    changed['key_override'][0]['replacement']='KC_U'
    changed['settings']['7']=222
    changed['macro'][1]=[['tap','KC_P']]
    changed['layout_options']=1
    testfile=Path(temp)/'changes.vil'
    testfile.write_text(json.dumps(changed))
    def restore(path):
        p.once('dialog',lambda dialog:dialog.accept())
        p.locator('input[type=file]').last.set_input_files(str(path))
        expect(p.get_by_role('status').first).to_contain_text('復元プレビュー')
    restore(testfile)
    p.get_by_text('差分',exact=True).tap()
    panel=p.get_by_role('dialog',name='差分の詳細')
    expect(panel).to_be_visible()
    detail=panel.inner_text()
    assert all(k in detail for k in ['配列','回転','Tap Dance','Combo','Override','本体設定','マクロ','レイアウト','KC_J','KC_K','222','非表示'])
    assert 'KC_P' not in detail
    panel.get_by_text('マクロを表示').tap()
    expect(panel).to_contain_text('KC_P')
    panel.locator('input').set_input_files(str(testfile))
    expect(panel).to_contain_text('全8項目一致')
    panel.get_by_text('比較元をリセット').tap()
    expect(panel).to_contain_text('非表示')
    panel.get_by_text('閉じる').tap()
    print('PASS: diff, macro masking, compare and reset')
    saved=save('all.vil')
    assert json.loads(saved.read_text())==changed
    load(saved)
    assert json.loads(save('again.vil').read_text())==changed
    restore(path)
    assert json.loads(save('restored.vil').read_text())==base
    assert not errors,errors
    print('PASS: all 8 sections changed, saved, reloaded and restored')
    p.goto(url)
    p.get_by_text('キーボードから読む').tap()
    expect(write).to_be_visible()
    restore(testfile)
    p.evaluate('window.interrupt=true')
    p.once('dialog',lambda dialog:dialog.accept())
    write.tap()
    expect(p.get_by_role('status').first).to_contain_text('確定前')
    assert p.evaluate('commands.every(c=>c[0]!==12)')
    p.evaluate('window.interrupt=false')
    for data,name in [(changed,'mixed'),(base,'back')]:
        if name=='back':restore(path)
        p.once('dialog',lambda dialog:dialog.accept())
        write.tap()
        expect(p.get_by_role('status').first).to_contain_text('440枠と追加設定確認済み',timeout=15000)
        assert json.loads(save(name+'.vil').read_text())==data
    assert p.evaluate('commands.filter(c=>c[0]===12).length')==2
    print('PASS: all settings committed and restored')
    restore(testfile)
    p.evaluate('window.corrupt=true')
    p.once('dialog',lambda dialog:dialog.accept())
    write.tap()
    expect(p.get_by_role('status').first).to_contain_text('保存結果未確認',timeout=15000)
    assert p.evaluate('commands.filter(c=>c[0]===12).length')==3
    assert not errors,errors
    print('PASS: interruption before commit, corrupted readback, no automatic resend')
    p.goto(url)
    p.get_by_text('キーボードから読む').tap()
    expect(write).to_be_visible()
    p.evaluate("window.simulate=true")
    before=json.loads(save('before.vil').read_text())
    for label,expected in [('追加2項目試験',[1,'KC_F2']),('追加2項目を戻す',[0,'KC_NO'])]:
        p.evaluate("window.simulate=true")
        p.once('dialog',lambda dialog:dialog.accept())
        p.get_by_text(label,exact=True).tap()
        expect(p.get_by_role('status').first).to_contain_text('未保存')
        p.once('dialog',lambda dialog:dialog.accept())
        write.tap()
        expect(p.get_by_role('status').first).to_contain_text('440枠と追加設定確認済み')
        p.reload()
        p.get_by_text('キーボードから読む').tap()
        expect(p.get_by_role('status').first).to_contain_text('前回保存と全8項目一致')
        after=json.loads(save('after.vil').read_text())
        assert [after['settings']['2'],after['encoder_layout'][7][0][0]]==expected
    assert before==after
    assert not errors,errors
    print('PASS: two settings, reload comparison, original restored')
    b.close()
