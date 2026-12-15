"""Optional offline end-to-end checks with Python Playwright and local Chrome."""
from pathlib import Path
import sys
from threading import Thread

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
GAME = (ROOT / "dist/index.html").as_uri()
sys.path.insert(0, str(ROOT / "play"))
import start_game


def click(page, action):
    page.locator(f'[data-a="{action}"]').first.click()


def mobile_screen(browser):
    for width, height in [(320, 640), (390, 844)]:
        page = browser.new_page(viewport={"width": width, "height": height}, has_touch=True, is_mobile=True)
        page.context.set_offline(True)
        page.goto(GAME)
        page.wait_for_selector(".gear")
        assert page.locator("[data-a=setup]").count() == 1
        assert page.evaluate("""() => {
            const map = $('.islandYear').getBoundingClientRect();
            return $$('.tophud nav button').every(btn=>{
                const r=btn.getBoundingClientRect();
                return r.top>=map.top && r.left>=0 && r.right<=map.right;
            });
        }""")
        click(page, "setup")
        click(page, "tab:0")
        assert page.locator("#aliSecret").is_visible()
        click(page, "fullscreen")
        page.wait_for_selector("html.turn", state="attached", timeout=4000)
        assert page.locator("[data-a=fullscreen]").inner_text().strip() == "退出全屏"
        click(page, "close")
        click(page, "begin")
        page.wait_for_selector(".cinema")
        click(page, "teachExit")
        click(page, "setup")
        click(page, "fullscreen")
        page.wait_for_function("!screenActive() && !document.documentElement.classList.contains('turn')")
        page.close()
    print("PASS portrait toolbar, settings and fullscreen round trip", flush=True)


def tower_time(browser):
    # Browser-local time is eight hours ahead of these UTC timestamps.
    tab = browser.new_page(timezone_id="Asia/Singapore", reduced_motion="reduce")
    tab.context.set_offline(True)
    tab.clock.set_fixed_time("2026-12-14T07:15:30Z")
    tab.goto(GAME)
    tab.wait_for_selector("#towerClock")

    def angles():
        return tab.evaluate("""['hourHand','minuteHand','secondHand'].map(id =>
            parseFloat(document.getElementById(id).getAttribute('transform').slice(7)))""")

    assert angles() == [97.75, 93, 180]
    assert tab.evaluate("!islandFrame && !!clockTimer")
    tab.clock.set_fixed_time("2026-12-14T16:00:00Z")
    tab.wait_for_function("$('#towerClock').getAttribute('aria-label').endsWith('00:00:00')", timeout=4000)
    assert angles() == [0, 0, 0]
    tab.close()
    print("PASS local clock, midnight rollover and reduced motion", flush=True)


def local_preview(browser):
    # Browsers allow drawing local file images, but only same-origin HTTP permits
    # reading those pixels back. Use the local launcher's actual asset routes.
    with start_game.ThreadingHTTPServer(("127.0.0.1", 0), start_game.Handler) as server:
        server.authority = f"127.0.0.1:{server.server_port}"
        Thread(target=server.serve_forever, daemon=True).start()
        page = browser.new_page()
        failed = []
        page.on("response", lambda r: failed.append(r.url) if r.status >= 400 else None)
        try:
            page.goto("http://" + server.authority + "/")
            page.wait_for_function("localBridge && radio && radio.currentTime > 0")
            island_life(page)
            animated_houses(page)
            click(page, "sample")
            page.wait_for_function("audioObj && audioObj.currentTime > 0")
            assert not failed, failed
        finally:
            page.close()
            server.shutdown()
    print("PASS loopback launcher and external audio", flush=True)


def island_life(page):
    # Draw known instants on a separate canvas, independent of display refresh rate.
    assert page.evaluate("""async () => {
        const actors=islandActors();
        await Promise.all(Object.values(actors.art).map(a=>a.decode()));
        const canvas=document.createElement('canvas');
        canvas.width=1672; canvas.height=941;
        const c=canvas.getContext('2d',{willReadFrequently:true});
        function visible(draw,t,x,y,w,h) {
            c.clearRect(0,0,1672,941);
            draw(c,t);
            return c.getImageData(x,y,w,h).data.filter((v,i)=>i%4===3 && v>60).length;
        }
        const fish=(c,t)=>islandFish(c,actors,t),walk=(c,t)=>islandWalk(c,actors,t,walkerPoses(actors,t));
        return visible(drawBreakers,1,0,855,350,86)>3000 &&
            visible(drawBreakers,2,1420,855,245,86)>2500 &&
            visible(walk,0,785,235,75,90)>200 &&
            visible(walk,3,785,235,75,90)===0 &&
            visible(walk,2,1160,565,125,200)>300 &&
            visible(fish,3.1,1410,766,240,150)>500 &&
            visible(fish,8,0,0,1672,941)===0;
    }""")
    print("PASS animated surf, walkers and intermittent jumping fish", flush=True)


def animated_houses(page):
    # Isolate the houses so a passing walker, lamp beam or clock cannot mask a
    # missing animation. Compare pixels even when the silhouette stays the same.
    result = page.evaluate("""async () => {
        const canvas=document.createElement('canvas');
        canvas.width=1672; canvas.height=941;
        const c=canvas.getContext('2d',{willReadFrequently:true});
        const actors=islandActors(),houses=islandHouses(c,actors);
        await Promise.all(Object.values(actors.art).map(a=>a.decode()));
        const regions=[
            [180,100,190,155], [595,150,122,115], [945,102,164,153],
            [1320,108,115,155], [1340,328,191,150], [955,393,130,76],
            [531,356,201,105], [283,417,65,60], [208,600,119,98],
            [562,604,184,95], [942,628,65,64], [1312,532,191,91]
        ];
        function render(t,visitors=walkerPoses(actors,t)){
            c.clearRect(0,0,canvas.width,canvas.height);
            houses(t,visitors);
            return regions.map(r=>new Uint32Array(c.getImageData(...r).data.buffer));
        }
        function changed(first,next){
            return first.reduce((total,p,i)=>total+(p!==next[i]),0)>50;
        }
        const frames=[0,1.6,3.2,5.7,7.4,9.1].map(t=>render(t));
        const animated=regions.map((_,i)=>frames.some(f=>changed(frames[0][i],f[i])));
        const responds=[[6,2,936,527],[8,4,426,425],[11,3,1132,745]].map(([unit,row,x,y])=>{
            const visitors=walkerPoses(actors,.35),visitor=visitors.find(a=>a.row===row);
            visitor.x=visitor.y=0;
            const far=render(.35,visitors);
            visitor.x=x; visitor.y=y;
            return changed(far[unit-1],render(.35,visitors)[unit-1]);
        });
        return {animated,responds};
    }""")
    assert result["animated"] == [i not in (1, 3) for i in range(1, 13)], result
    assert all(result["responds"]), result
    print("PASS ten animated buildings and three walker interactions", flush=True)


def map_music(page):
    assert not page.locator("#radioSwitch, .musicBox, [data-a=nextSong], [data-a=toggleSong]").count()
    assert page.evaluate("!!radio && islandSongs.length === 4")
    page.wait_for_function("!radio.paused && radio.currentTime > 0")
    # Observe actual end-of-track events, including wraparound, without any manual controls.
    for i in range(4):
        page.wait_for_function(f"songIndex === {i} && !radio.paused && radio.currentTime > 0")
        assert page.evaluate("radio.getAttribute('src') === islandSongs[songIndex]")
        page.evaluate("radio.currentTime = radio.duration - .15")
    page.wait_for_function("songIndex === 0 && !radio.paused && radio.currentTime > 0")
    click(page, "sample")
    assert page.evaluate("mapReading && radio.paused")
    page.wait_for_function("!mapReading && !radio.paused")
    click(page, "album")
    assert page.evaluate("pop.open && radio.paused")
    click(page, "close")
    assert page.evaluate("!radio.paused")
    click(page, "sound")
    assert page.evaluate("radio.paused")
    click(page, "sound")
    assert page.evaluate("!radio.paused")
    print("PASS autoplay, four offline songs, loop and speech priority", flush=True)


def restricted_playback(browser):
    page = browser.new_page()
    page.context.set_offline(True)
    page.goto(GAME)
    page.wait_for_selector("#atlas")
    assert page.evaluate("radio && radio.paused && !document.querySelector('.musicBox')")
    page.mouse.click(12, 350)
    page.wait_for_function("!radio.paused && radio.currentTime > 0")
    click(page, "sound")
    page.reload()
    page.wait_for_selector("#atlas")
    page.keyboard.press("ArrowRight")
    assert page.evaluate("!data.sound && !radio")
    click(page, "sound")
    page.wait_for_function("radio && !radio.paused && radio.currentTime > 0")
    page.close()
    print("PASS blocked autoplay retry and persisted mute", flush=True)


def playback(page):
    # Observe actual media playback without replacing the audio or its events.
    page.evaluate("""() => {
        window.clips = [];
        window.beats = [];
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function() {
            if (lecture) {
                clips.push([lecture.phase, Object.keys(speechFiles).find(x => speechFiles[x] === this.getAttribute('src'))]);
                if (!lecture.phase) this.addEventListener('timeupdate', () => {
                    if (lecture && lecture.beat !== beats.at(-1)) beats.push(lecture.beat);
                });
            }
            return play.call(this);
        };
    }""")
    click(page, "begin")
    assert page.evaluate("radio.paused")
    page.wait_for_function("lecture && lecture.phase === 1", timeout=35000)
    assert not page.locator("[data-a=teachMove]").count()
    page.wait_for_function("lecture && lecture.phase === 3", timeout=85000)
    assert page.evaluate("""beats.join(',') === '0,1,2' &&
        clips.length === 1 + 2 * lecture.rows.length && clips[0][1] === lecture.part.note &&
        [1,2].every(phase => clips.filter(c => c[0] === phase).map(c => c[1]).join('|')
            === lecture.rows.map(r => r[0]).join('|'))""")
    click(page, "teachMove")
    click(page, "review")
    click(page, "teachExit")
    click(page, "map")
    assert page.evaluate("!pop.open && !lecture && !audioObj && !radio.paused && scene === 'map'")


def map_and_review(page, already_taught):
    assert page.locator(".spot").count() == 12
    assert page.title() == "云朵英语岛 · Cloud Island"
    assert page.locator(".logo").get_attribute("alt") == "云朵英语岛"
    page.wait_for_function("$('#towerClock').getAttribute('aria-label').endsWith(new Date().toTimeString().slice(0,8))")
    # Click the painted buildings directly, including both sides of the river.
    for i in [*range(1, 12), 0]:
        rect = page.locator(".spot .label").nth(i).bounding_box()
        page.mouse.click(rect["x"] + rect["width"] / 2, rect["y"] - rect["height"])
        assert page.evaluate("sel") == i
    click(page, "sound")
    click(page, "begin")
    if already_taught:
        # The earlier full playback unlocked this exercise. It should resume here.
        assert page.evaluate("!lecture && scene === 'school' && yearProgress().taught === 1")
        click(page, "review")
    assert page.evaluate("!islandFrame && !clockTimer && lecture.phase === 0")
    click(page, "teachMove")
    click(page, "script")
    page.keyboard.press("Escape")
    assert page.evaluate("!!lecture && pop.open && $('.scriptPage').hidden")
    page.evaluate("while(lecture) act('teachMove')")
    click(page, "left:1")
    click(page, "right:2")
    assert page.evaluate("board.picked.length === 0")
    click(page, "right:1")
    click(page, "review")
    click(page, "teachExit")
    assert page.evaluate("board.picked.length === 1")
    for i in (0, 2, 3):
        click(page, f"left:{i}")
        click(page, f"right:{i}")
    click(page, "schoolNext")
    click(page, "pick:" + str(page.evaluate("board.options.indexOf(board.model)")))
    click(page, "schoolNext")
    click(page, "self")
    click(page, "schoolNext")
    click(page, "teachExit")
    click(page, "select:11")
    click(page, "begin")
    click(page, "teachExit")
    page.reload()
    page.wait_for_selector("[data-a=begin]")
    assert page.evaluate("sel === 11 && data.year['1-1'].pos === 3")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True,
                                     args=["--autoplay-policy=document-user-activation-required"])
        restricted_playback(browser)
        browser.close()
        browser = pw.chromium.launch(channel="chrome", headless=True,
                                     args=["--autoplay-policy=no-user-gesture-required"])
        mobile_screen(browser)
        tower_time(browser)
        local_preview(browser)
        for w, h in [(1366, 768), (1920, 1080)]:
            errors = []
            tab = browser.new_page(viewport={"width": w, "height": h}, reduced_motion="no-preference")
            tab.on("pageerror", lambda err: errors.append(str(err)))
            tab.context.set_offline(True)
            tab.goto(GAME)
            tab.wait_for_selector("[data-a=begin]")
            if w == 1366:
                map_music(tab)
                playback(tab)
            map_and_review(tab, already_taught=w == 1366)
            assert not errors, errors
            tab.close()
            print(f"PASS offline classroom at {w}x{h}", flush=True)
        browser.close()
