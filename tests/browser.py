"""Run with Playwright Chromium. Private assets, if any, are used only on explicit request."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def check(browser, base, east, mobile, dest):
    viewport = dict(width=412, height=892) if mobile else dict(width=1440, height=900)
    page = browser.new_page(viewport=viewport, is_mobile=mobile, has_touch=mobile)
    issues = []
    page.on("pageerror", lambda ex: issues.append(str(ex)))
    page.on("console", lambda m: issues.append(m.text) if m.type=="error" else None)
    page.on("requestfailed", lambda r: issues.append(r.failure))
    page.on("response",lambda r: issues.append(r.url) if r.status>=400 else None)
    page.on("request", lambda r: issues.append("External dependency "+r.url)
            if r.url.startswith("http") and not r.url.startswith(base) else None)
    page.goto(base+("?campus=east" if east else ""),wait_until="domcontentloaded")
    try:
        page.wait_for_selector("#loading-overlay.done",state="attached",timeout=28000)
    except Exception:
        print(issues)
        raise
    page.wait_for_timeout(650)
    buttons = page.locator("button[data-view]")
    n = buttons.count()
    assert n == (16 if east else 8), n
    assert not page.evaluate("document.documentElement.scrollWidth > innerWidth")
    assert page.evaluate("!!document.querySelector('canvas').getContext('webgl2')")
    def click(el):
        el.scroll_into_view_if_needed()
        el.tap() if mobile else el.click()
    previous = page.locator("#hud-pos").inner_text()
    for i in range(n):
        btn = buttons.nth(i)
        view = btn.get_attribute("data-view")
        click(btn)
        page.wait_for_function("v=>document.querySelector('button[data-view].active')?.dataset.view===v",arg=view)
        page.wait_for_timeout(1560)
        pos = page.locator("#hud-pos").inner_text()
        assert pos != previous, (view,pos)
        previous = pos
        if dest:
            dest.mkdir(exist_ok=True,parents=True)
            page.screenshot(path=str(dest/(view+".png")))
    def panel():
        if mobile and page.locator('#controls-toggle').get_attribute('aria-expanded')!='true':
            click(page.locator('#controls-toggle'))
            page.wait_for_timeout(330)
    panel()
    for tod in ("morning","noon","dusk","golden"):
        click(page.locator(f'button[data-time="{tod}"]'))
        assert page.locator("button[data-time].active").get_attribute("data-time")==tod
    click(page.locator('button[data-mode="walk"]'))
    page.wait_for_timeout(570)
    if not mobile:
        initial = page.locator("#hud-pos").inner_text()
        page.keyboard.down("w")
        page.wait_for_timeout(680)
        page.keyboard.up("w")
        page.wait_for_timeout(400)
        moved = page.locator("#hud-pos").inner_text()
        page.keyboard.press("Space")
        page.wait_for_timeout(520)
        assert moved!=initial and page.locator("#hud-pos").inner_text()==moved
    else:
        click(page.locator("#btn-jump"))
    panel()
    click(page.locator('button[data-mode="orbit"]'))
    assert not issues,issues
    print("PASS", n, "views", viewport, flush=True)
    page.close()


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--east",action="store_true")
    ap.add_argument("--mobile",action="store_true")
    ap.add_argument("--screens",type=Path)
    args=ap.parse_args()
    with ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT/"web_explorer"))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=p.chromium.executable_path,headless=True,
                                          args=["--enable-webgl","--ignore-gpu-blocklist"])
                try:
                    check(browser,f"http://127.0.0.1:{server.server_port}/",args.east,args.mobile,args.screens)
                finally:
                    browser.close()
        finally:
            server.shutdown()


if __name__=="__main__":
    main()
