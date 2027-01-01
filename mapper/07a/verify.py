"""Run against the local 07a preview. Supply the URL and the repository's 261109_robaish.vil fixture."""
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
    b.close()
