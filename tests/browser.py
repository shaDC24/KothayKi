import sys,threading,tempfile,sqlite3
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server
import zxingcpp
from PIL import Image
import io
from playwright.sync_api import sync_playwright, expect
server.Handler.log_message=lambda *args:None
with tempfile.TemporaryDirectory() as root,sync_playwright() as p:
    web=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
    web.db=root+'/test.sqlite3'
    with sqlite3.connect(web.db) as db: server.init(db)
    web.base=f'http://127.0.0.1:{web.server_port}/'
    threading.Thread(target=web.serve_forever,daemon=True).start()
    browser=p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,chromium_sandbox=True,args=['--disable-background-networking'])
    errors=[]
    def tab(url,w=1280):
        a=browser.new_page(viewport={'width':w,'height':1040})
        a.set_default_timeout(3000)
        a.on('pageerror', lambda e: errors.append(str(e)))
        a.on('console',lambda msg: print('browser error:',msg.text[:160]) if msg.type=='error' else None)
        a.goto(url);return a
    g=tab(web.base+'#104')
    print('initial',g.locator('#title').text_content(),errors)
    g.wait_for_selector('#adminLink')
    assert g.locator('#origin').input_value()=='104'
    g.screenshot(path=root+'/kk-screen.png',full_page=True)
    for text,ans in [('সার্টিফিকেট কোথায়','মূল সার্টিফিকেট'),('amar id card hariye geche','হারানো'),('fees','সেমিস্টার'),('trancript','ট্রান্সক্রিপ্ট'),('I need to return books','বই ফেরত'),('১০৪','রেজিস্ট্রার'),('certificate kivabe tulbo','মূল সার্টিফিকেট')]:
        g.fill('#query',text);g.press('#query','Enter')
        title=g.inner_text('#title')
        print(text,title,g.inner_text('#message'))
        assert ans in title
    g.click('#next')
    g.select_option('#origin','103')
    assert 'বকেয়া' in g.inner_text('[aria-current=step]')
    g.click('#next')
    assert 'লাইব্রেরি' in g.inner_text('[aria-current=step]')
    g.click('#reset')
    g.check('#custom input');assert g.locator('.step').count()==3
    g.click('#next');assert 'বকেয়া' in g.inner_text('[aria-current=step]')
    g.locator('.step').last.click();assert g.is_visible('#back')
    g.click('#back');g.click('#next');g.click('#next')
    assert g.inner_text('#count')=='সম্পন্ন'
    g.click('#reset')
    a=tab(web.base+'admin.html',390)
    a.wait_for_selector("#history:not(:empty)")
    a.click('#example')
    expect(a.locator("#a")).to_have_value("104")
    assert a.locator('#a').bounding_box()['width']>200
    a.screenshot(path=root+'/kk-admin.png',full_page=True)
    assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
    a.check('#confirmed');a.click('#publish');a.wait_for_selector('#history article')
    g.evaluate('refresh()');assert g.is_visible('#notice')
    print(g.inner_text('#notice'))
    bu=tab(web.base+'buet.html')
    assert bu.inner_text('#room')=='কক্ষ ৩০৯'
    assert bu.locator('#items input').count()==2
    bu.locator('#items input').first.check()
    bu.select_option('#program','pg')
    assert bu.inner_text('#room')=='কক্ষ ৩০৬' and bu.locator('#items input:checked').count()==0
    for term,expected in [('UG transcript kothay','৩০৯'),('pg provisional certificate','৩০৬'),('UG original certificate','৩১০'),('গ্রেড শিট','৩০৮'),('স্নাতকোত্তর ট্রান্সক্রিপ্ট','৩০৬'),('grade recheck','পরীক্ষা নিয়ন্ত্রকের অফিস')]:
        bu.fill('#query',term);bu.press('#query','Enter')
        assert expected in bu.inner_text('#room'),term
    assert not bu.is_visible('#packing') and not bu.is_visible('#biis')
    bu.fill('#query','আইডি কার্ড');bu.press('#query','Enter')
    assert not bu.is_visible('#results')
    bu.click('button[value=certificate]')
    bu.select_option('#stage','before')
    assert '১৪' in bu.inner_text('#instructions') and 'মূল জাতীয়' in bu.inner_text('#items')
    bu.select_option('#stage','after')
    assert '৩,৫০০' in bu.inner_text('#instructions')
    bu.click('button[value=transcript]')
    assert bu.locator('#references a').count()==3
    print('BUET services passed')
    assert '১০৫' in g.locator('.step').last.inner_text() and g.locator('#origin').input_value()=='104'
    a.fill('#docs','ফটো ও আইডি');a.click('#edit .primary');expect(a.locator("#status")).to_contain_text("সংরক্ষিত")
    g.reload();g.wait_for_selector('#notice');assert 'ফটো ও আইডি' in g.inner_text('#docs')
    a.on('dialog',lambda d:d.accept());a.click('#history button');a.wait_for_selector('#history article',state='detached')
    g.evaluate('refresh()');assert not g.is_visible('#notice')
    # Exercise text extraction on a real PDF with a searchable text layer.
    pdf=browser.new_page();pdf.set_content('<p>Registrar moved from 104 to 105, 2027-01-02 through 2027-01-12.</p>')
    a.set_input_files('#file',{'name':'notice.pdf','mimeType':'application/pdf','buffer':pdf.pdf()})
    expect(a.locator("#start")).to_have_value("2027-01-02")
    assert a.input_value('#end')=='2027-01-12'
    q=tab(web.base+'qr.html',375);q.wait_for_selector('#codes img')
    for idx,room in enumerate(['gate','101','102','103','104','105']):
        shot=q.locator('img').nth(idx).screenshot()
        code=zxingcpp.read_barcode(Image.open(io.BytesIO(shot)))
        assert code and code.text==web.base+'#'+room
    print('6/6 QR codes decoded')
    for page in [g,a,q,bu]:
        for w in [360,390,768,1024]:
            page.set_viewport_size({'width':w,'height':900})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(page.url,w)
    f=tab(Path('index.html').resolve().as_uri(),375)
    f.click('#move');assert '১০৫' in f.inner_text('#notice')
    f.screenshot(path=root+'/kk-narrow.png',full_page=True)
    live=tab(web.base);live.wait_for_selector('#qrLink')
    assert live.request.get(web.base+'campus.sqlite3').status==404
    assert live.request.post(web.base+'api/approve').status==403
    assert not errors,errors
    print('browser flow passed')
    browser.close();web.shutdown()
