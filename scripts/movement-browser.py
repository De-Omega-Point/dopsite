"""Run from repository root with Python Playwright and Chromium."""
import threading, shutil
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

with sync_playwright() as pw, ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/de-movement/'
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    ctx=browser.new_context(viewport={'width':390,'height':844},timezone_id='Australia/Adelaide')
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    p=ctx.new_page()
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto(base)
    p.wait_for_selector('a[href="community.html"]')
    p.wait_for_function('navigator.serviceWorker.controller !== null')
    print('PASS hero and worker activation')
    p.goto(base+'training.html')
    assert p.is_hidden('#member-workspace') and p.is_visible('#member-entry')
    p.goto(base+'intake.html?preview=1')
    assert p.is_hidden('#submit-intake') and p.is_visible('#questions')
    p.goto(base+'intake.html')
    assert 'invitation' in p.inner_text('#intro') and p.is_hidden('#submit-intake')
    print('PASS signed-out entry, preview and invitation prompt')
    server.shutdown()
    server.server_close()
    ctx.set_offline(True)
    for path in ['yoga-mastery/?review=1','yoga-mastery/index.html?review=1','yoga-mastery?review=1']:
        p.goto(base+path)
        assert p.url.endswith('?review=1') and p.input_value('#ready')=='rest' and p.is_disabled('#start')
        print('PASS offline',path)
    p.goto(base+'yoga-mastery/')
    p.select_option('#ready','ok')
    frames=[]
    for step in p.locator('#steps button').all():
        step.click()
        frames.append(p.inner_html('#drawing svg'))
    assert len(set(frames))==3
    clock=p.inner_text('#clock')
    p.click('#start')
    p.wait_for_timeout(1250)
    p.click('#start')
    assert p.inner_text('#clock')!=clock
    p.click('#done')
    p.reload()
    assert p.inner_text('#count')=='1 / 20 done'
    assert not errors,errors
    print('PASS SVG steps, countdown/pause and weekly progress after offline reload')
    browser.close()
