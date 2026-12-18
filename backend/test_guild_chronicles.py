"""Teste local das crônicas, mural e seleção dos clipes. Sem chamadas externas."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CLIPS = ["ti5s_G6lywg", "oQKQj-zBdjI", "LiBMaLRwTzE"]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, folder, width, motion, query=""):
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT / folder))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
        page = browser.new_page(viewport={"width": width, "height": 900}, has_touch=True,
                                service_workers="block", reduced_motion=motion)
        errors, external = [], []

        def route(request):
            if request.request.url.startswith(base):
                return request.continue_()
            external.append(request.request.url)
            request.fulfill(status=200, content_type="text/html", body="<p>Teste offline</p>")

        page.route("**/*", route)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.set_default_timeout(12000)
        find = page.locator

        def go(path):
            page.goto(base + query + "#" + path)
            find("#" + path.split("/")[0]).wait_for()
            page.wait_for_function("document.body.dataset.guildRoom !== undefined")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), path

        go("inicio")
        assert find(".header").bounding_box()["height"] <= (51 if width <= 840 else 57)
        if width <= 840:
            find("#menu").tap()
            assert find("#nav").is_visible()
            find("#menu").tap()
        else:
            assert find("#nav a").first.bounding_box()["height"] >= 44
        for selector, photo in [(".hall .scene-zoom", "taverna-oficial.webp"),
                                (".forest-hall .scene-zoom", "taverna.webp")]:
            find(selector).tap()
            assert find("#viewer-body img").get_attribute("src").endswith(photo)
            find("#close-viewer").tap()
        go("historia/cobra")
        assert find("#cobra-title").evaluate("el => el === document.activeElement")
        find("#cobra .tale-art").tap()
        assert "guilda-drift" in find("#viewer-body img").get_attribute("src")
        page.keyboard.press("Escape")
        go("taverna/missoes")
        assert find(".footer").bounding_box()["height"] <= 62
        assert find(".quest-link").count() == 6
        prompt = find("#quest-prompt")
        previous = prompt.inner_text()
        find("#quest-roll").tap()
        chosen = prompt.inner_text()
        assert previous != chosen
        find('.quest-link[href="#historia/lobo"]').tap()
        find("#wolf-turn").wait_for()
        assert "beholder" in find("#wolf-story").inner_text()
        find("#wolf-turn").tap()
        assert "sete anos" in find("#wolf-story").inner_text()
        current = find("#lobo img:visible")
        assert current.evaluate("el=>getComputedStyle(el).animationName") == (
            "none" if motion == "reduce" else "time-gate"
        )
        find("#lobo .tale-art").tap()
        assert "guilda-praca" in find("#viewer-body img").get_attribute("src")
        find("#close-viewer").tap()
        find("#lobo .castle-link").tap()
        find("#ponte-title").wait_for()
        assert "E o mago caiu." in find("#ponte").inner_text()
        find("#ponte .tale-art").tap()
        assert "guilda-ponte" in find("#viewer-body img").get_attribute("src")
        find("#close-viewer").tap()
        find("#ponte .castle-link").tap()
        find("#wolf-turn").tap()
        assert "floresta" in find("#lobo img:visible").get_attribute("src")
        go("taverna/missoes")
        page.reload()
        find(".quest-link.sealed").first.wait_for()
        assert prompt.inner_text() == chosen
        assert find(".quest-link.sealed").count() == 2
        assert not find(".iceberg").count()
        assert not find("#add-entry").is_visible()
        assert find(".lore-spread a").count() == 4
        assert find(".guild-lore a").count() == 7
        find('.guild-lore a[href="#historia/festa"]').tap()
        find("#festa-title").wait_for()
        for clue in ("Só anões", "desconto", "em segredo"):
            assert clue in find("#festa").inner_text()
        find("#festa .tale-art").tap()
        assert "guilda-festa" in find("#viewer-body img").get_attribute("src")
        find("#close-viewer").tap()
        for tale, words in [("ixalan", "mais 20"), ("natal", "Nicolau e Krampus eram a mesma pessoa"), ("cidade", "esconder em uma casa")]:
            go("historia")
            find(".tale-index").select_option(tale)
            page.wait_for_function("key => document.activeElement.id === key+'-title'", arg=tale)
            article = find("#" + tale)
            assert words in article.inner_text()
            assert article.bounding_box()["y"] >= find(".header").bounding_box()["height"] - 1
            if tale == "natal":
                assert "mil anos" in article.inner_text() and "se dispersariam" in article.inner_text()
                article.locator(".tale-art").tap()
                assert "guilda-krampus" in find("#viewer-body img").get_attribute("src")
                find("#close-viewer").tap()
                find("#natal-turn").tap()
                assert "Moyses" in article.inner_text() and "novo Noel" in article.inner_text()
            if tale == "cidade":
                assert "o lich explodiu" in article.inner_text() and "Atingiu a casa" in article.inner_text()
            article.locator(".tale-art").tap()
            assert "guilda-" + tale in find("#viewer-body img").get_attribute("src")
            find("#close-viewer").tap()
            if tale == "natal":
                find("#natal-turn").tap()
                assert "guilda-krampus" in article.locator("img:visible").get_attribute("src")
        go("taverna")
        find("#workshop summary").tap()
        assert find("#add-entry").is_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        go("jogos/fortnite")
        assert not external and not find("#clip-screen iframe").count()
        find("#game-fortnite ~ [data-clips]").tap()
        assert find("#clip-list button").count() == len(CLIPS)
        for index, clip in enumerate(CLIPS):
            find("#clip-list button").nth(index).tap()
            url = find("#clip-screen iframe").get_attribute("src")
            assert url.startswith("https://www.youtube-nocookie.com/embed/" + clip + "?")
            assert find("#clip-source").get_attribute("href") == "https://www.youtube.com/watch?v=" + clip
        find("#clip-close").tap()
        find("#clip-screen iframe").wait_for(state="detached")
        assert not errors, errors
        page.close()
        server.shutdown()
        print("PASS", folder, query, width, motion, flush=True)


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        check(browser, "site", 390, "reduce")
        check(browser, "site", 1440, "no-preference", "?acervo=local")
        check(browser, "public", 360, "no-preference")
        browser.close()
