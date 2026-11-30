"""Headless smoke test: serves dist/, plays the start of the first room, screenshots it and checks the app installs.

Run with `npm run shot` (builds first). Screenshots go to shots/ (git-ignored).
Uses Playwright with the system Chrome. Viewport 393 x 744 at scale 2.75: Steve's Android phone with Chrome's
address bar showing. Everything down to the spell bar must fit without scrolling.
"""
import http.server, os, socketserver, sys, threading
from functools import partial
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(__file__), '..')
DIST, SHOTS = os.path.join(ROOT, 'dist'), os.path.join(ROOT, 'shots')
os.makedirs(SHOTS, exist_ok=True)

handler = partial(http.server.SimpleHTTPRequestHandler, directory=DIST)
handler.log_message = lambda *a: None
srv = socketserver.TCPServer(('127.0.0.1', 0), handler)  # any free port
PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

ok = True
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'))
    page = browser.new_page(viewport={'width': 393, 'height': 744}, device_scale_factor=2.75)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{PORT}/#autotest')
    page.wait_for_timeout(600)
    page.screenshot(path=f'{SHOTS}/home.png')
    page.click('#stats'); page.wait_for_timeout(200); page.screenshot(path=f'{SHOTS}/stats.png'); page.click('#back')
    page.click('#settings'); page.wait_for_timeout(200); page.screenshot(path=f'{SHOTS}/settings.png'); page.click('#done'); page.wait_for_timeout(300)
    page.click('#start')
    for _ in range(12):  # heal whoever is lowest, like a player would
        page.wait_for_timeout(500)
        low = page.evaluate("(() => { const c = __combat(); let b = -1, p = 1; c.party.forEach((m, i) => { const r = m.hp / m.def.maxHp; if (m.hp > 0 && r < p) { p = r; b = i; } }); return p < 0.7 ? b : -1; })()")
        if low >= 0:  # target them, then cast Lesser Mend
            page.dispatch_event(f'.fr[data-i="{low}"]', 'pointerdown')
            page.dispatch_event('.sp[data-k="lesserHeal"]', 'pointerdown')
    page.screenshot(path=f'{SHOTS}/room1.png')
    bottom = page.evaluate("document.querySelector('#spells').getBoundingClientRect().bottom")
    fits = bottom <= 744
    print(f'spell bar bottom: {bottom:.0f}px of 744 ({"fits" if fits else "DOES NOT FIT"})')
    state = page.evaluate("(() => { const c = __combat(); return { time: +c.time.toFixed(1), mana: Math.round(c.mana), outcome: c.outcome, healing: Math.round(c.stats.healing) }; })()")
    print('room 1 after ~6s:', state)
    # Pause button, then auto-pause when the page is hidden, then reload: the run must come back paused.
    page.click('#pauseBtn'); page.wait_for_timeout(300)
    t0 = page.evaluate('__combat().time'); page.wait_for_timeout(800)
    assert page.evaluate('__combat().time') == t0, 'pause did not freeze the fight'
    page.screenshot(path=f'{SHOTS}/paused.png')
    page.click('#go'); page.wait_for_timeout(500)
    page.evaluate("Object.defineProperty(document, 'hidden', {value: true, configurable: true}); document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_timeout(200)
    assert page.locator('#ov').is_visible(), 'hiding the page did not pause'
    t1 = page.evaluate('__combat().time')
    page.reload(); page.wait_for_timeout(700)
    t2 = page.evaluate('__combat().time')
    assert abs(t2 - t1) < 0.01 and page.locator('#ov h2').inner_text() == 'Welcome back', 'run was not restored'
    print(f'pause: frozen at {t0:.1f}s; hidden -> paused; reload -> restored at {t2:.1f}s')
    page.click('#go'); page.wait_for_timeout(300)
    # Finish Room 1 quickly to see the clear screen with XP, then wipe Room 2 for the wipe screen.
    page.evaluate("__set(c => c.enemies.forEach(e => { if (!e.dead) e.hp = 1; }))")
    page.wait_for_timeout(1500)
    page.screenshot(path=f'{SHOTS}/cleared.png')
    page.click('#go'); page.wait_for_timeout(800)
    # Give up from the pause menu (its button sits at the top, away from the spell bar) for the run-over screen.
    page.click('#pauseBtn'); page.wait_for_timeout(300)
    page.screenshot(path=f'{SHOTS}/paused2.png')
    page.click('#alt'); page.wait_for_timeout(1000)
    page.screenshot(path=f'{SHOTS}/wiped.png', full_page=True)
    print('profile:', page.evaluate('__profile()'))
    page.wait_for_timeout(600)  # end-of-fight screens ignore taps for half a second
    page.click('#alt'); page.wait_for_timeout(300)
    assert page.locator('#start').is_visible(), 'Home button did not go home'
    cdp = page.context.new_cdp_session(page)
    install = [e['errorId'] for e in cdp.send('Page.getInstallabilityErrors')['installabilityErrors'] if e['errorId'] != 'in-incognito']
    print('installability problems:', install or 'none')
    print('page errors:', errors or 'none')
    ok = not errors and not install and fits
    browser.close()
srv.shutdown()
sys.exit(0 if ok else 1)
