"""Ações opcionais do marcador, no Chromium local."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def check(page, url, sonic):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog",lambda d:d.accept())
    page.set_default_timeout(15000)
    page.goto(url,wait_until="domcontentloaded")
    loc = page.locator
    def click(s):
        loc(s).first.click()
    def more(k):
        click('[data-fs=more]')
        click(f'[data-fs="{k}"]')
    def step(k):
        click(f'[data-mt="{k}"]')
        if loc(".mt-panel[open]").count():
            assert loc(".mt-body").evaluate("n=>n.scrollWidth<=n.clientWidth+1"), k
    def snap(k):
        if os.getenv("MT_PREVIEW"):
            page.screenshot(path=f"/tmp/mt-{sonic}-{page.viewport_size['width']}-{k}.jpg")
    def life(values):
        expect(loc(".fs-life")).to_have_text(list(map(str,values)))
    try:
        if sonic: click(".fs-start")
        life([40]*4)
        more('tools')
        snap('actions')
        step('attack')
        loc('[name=kind]').first.select_option("drain")
        click('[data-mt=amount][data-i="3"]')
        snap('drain')
        click("[data-form=hit] .mt-gold")
        life([49,37,37,37])
        click('[data-fs=undo]')
        life([40]*4)
        start=loc('.fs-name').first
        start.drag_to(loc('.fs-seat').nth(2))
        expect(loc('[name=cmd]')).to_have_value("0")
        loc('[name=link]').check()
        click('[data-mt=amount][data-i="5"]')
        click('[data-form=hit] .mt-gold')
        life([45,40,35,40])
        expect(loc('[data-seat="2"] [data-value=dano-0]')).to_have_text("5")
        page.evaluate("document.dispatchEvent(new CustomEvent('commander-split',{detail:{seat:0,on:true}}))")
        click(".fs-name")
        click('[data-ex=tax2][data-sd="2"]')
        expect(loc('[data-sv=tax2]')).to_have_text("2")
        expect(loc('[data-sv=tax]')).to_have_text("0")
        click(".fs-sheet-close")
        click("[data-fs=undo]")
        click(".fs-name")
        expect(loc('[data-sv=tax2]')).to_have_text("0")
        click(".fs-sheet-close")
        more("tools")
        step("turns")
        step("random")
        expect(loc(".mt-draw")).not_to_have_text("Jogador 1")
        step("turn")
        click(".mt-pass")
        expect(loc(".mt-active")).to_have_attribute("data-i","1")
        page.evaluate("document.dispatchEvent(new CustomEvent('commander-swap',{detail:{a:1,b:3}}))")
        expect(loc(".mt-active")).to_have_attribute("data-i","3")
        snap("turn")
        click(".fs-name")
        click("[data-fs-player]")
        step("counters")
        click('[data-key="Azul"][data-i="1"]')
        expect(loc(".mt-mana output").nth(1)).to_have_text("1")
        loc("[name=custom]").fill("Escudo")
        click("[data-form=custom] button")
        expect(loc(".mt-panel")).to_contain_text("Escudo")
        step("player")
        step("decks")
        loc("[name=deck]").fill("Elfos")
        click("[data-form=deck] button")
        expect(loc(".mt-load")).to_contain_text("Elfos")
        step("player")
        step("journey")
        step("blessing")
        click('[data-key=ring][data-i="1"]')
        step("close")
        more("tools")
        step("world")
        click('[data-key=night]')
        expect(loc(".fs-table")).to_have_attribute("data-sky","night")
        step("close")
        more("log")
        step("result")
        expect(loc(".mt-stat").first).to_contain_text("Dano causado 5")
        loc("[name=winner]").select_option("0")
        step("archive")
        expect(loc(".mt-msg")).to_contain_text("salvo")
        assert loc(".mt-chart").evaluate("n=>n.getBoundingClientRect().bottom<=n.nextElementSibling.getBoundingClientRect().top")
        snap("summary")
        with page.expect_download() as image:
            step("image")
        assert image.value.path().stat().st_size > 10000
        step("close")
        page.reload(wait_until="domcontentloaded")
        if sonic:click(".fs-start")
        life([45,40,35,40])
        expect(loc(".mt-active")).to_have_attribute("data-i","3")
        more("reset")
        click('[data-mt=life][data-i="25"]')
        click("[data-form=reset] .mt-gold")
        life([25]*4)
        expect(loc(".mt-active")).to_have_count(0)
        more("log")
        step("past")
        step("saved")
        expect(loc(".mt-win")).to_contain_text("Jogador 1")
        assert not errors,errors
    except Exception:
        snap("error")
        print("errors",errors,flush=True)
        raise

def check_touch(page, url, sonic):
    page.goto(url.split("?")[0], wait_until="domcontentloaded")
    page.locator("#player-count").select_option("8")
    page.locator(".fs-start").tap()
    page.evaluate("tableTools.show('turns', 0)")
    page.locator("[data-mt=turn]").first.tap()
    origin = page.locator(".fs-name").first
    expect(page.locator(".mt-pass")).to_be_visible()
    assert origin.locator(".fs-name-text").evaluate("e => e.clientWidth >= 50")
    client = page.context.new_cdp_session(page)

    def center(node):
        rect = node.bounding_box()
        return rect["x"] + rect["width"]/2, rect["y"] + rect["height"]/2

    x, y = center(origin)
    a, b = center(page.locator(".fs-seat").last)
    for i in range(6):
        point = dict(x=x+(a-x)*i/5, y=y+(b-y)*i/5, id=0)
        client.send("Input.dispatchTouchEvent", dict(type="touchMove" if i else "touchStart", touchPoints=[point]))
    client.send("Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[]))
    expect(page.locator("[name=target]:checked")).to_have_value("7")
    page.locator(".mt-apply button").tap()
    expect(page.locator(".fs-life")).to_have_text(["40"]*7 + ["39"])
    expect(page.locator(".mt-panel")).to_be_hidden()


if __name__=="__main__":
    root=Path(__file__).resolve().parents[1]
    sonic=(root/"public/commander.js").exists()
    base=root/"public" if sonic else root
    with sync_playwright() as p, ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(base))) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        url=f"http://127.0.0.1:{http.server_port}/"+("#taverna/commander" if sonic else "mesa/?jogar=1")
        browser=p.chromium.launch()
        for w,h in [(320,568),(390,844),(1440,900)]:
            page=browser.new_page(viewport={"width":w,"height":h},has_touch=w<600)
            check(page,url,sonic)
            page.close()
            print(w,"OK",flush=True)

        phone = browser.new_page(viewport={"width":320,"height":568},has_touch=True,is_mobile=True)
        check_touch(phone, url, sonic)
        phone.close()
        print("Arraste por toque com oito lugares OK", flush=True)
