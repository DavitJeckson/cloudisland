"""Optional offline end-to-end checks with Python Playwright and local Chrome."""
from pathlib import Path
import sys
import io
import wave
from unittest.mock import Mock, patch
from threading import Thread

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
GAME = (ROOT / "dist/index.html").as_uri()
sys.path.insert(0, str(ROOT / "play"))
import start_game


def click(page, action):
    page.wait_for_function("!board.rewarding && !board.practising")
    page.locator(f'[data-a="{action}"]').first.click()


def resize_game(page, width, height):
    page.set_viewport_size(dict(width=width, height=height))
    # Resizing the browser can return before the page receives its resize event.
    page.wait_for_function("""([w,h]) => {
        const r=document.querySelector('#app').getBoundingClientRect();
        return Math.abs(r.width-w)<1 && Math.abs(r.height-(w<=h?w*9/16:h))<1;
    }""", arg=[width,height])


def toggle_map_sound(page):
    assert not page.locator(".tophud [data-a=sound]").count()
    before = page.evaluate("data.sound")
    click(page, "setup")
    page.locator('input[name="sound"]').click()
    click(page, "save")
    assert page.evaluate("data.sound") != before


def mobile_screen(browser):
    for width, height in [(320, 640), (390, 844), (768, 1024)]:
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
        assert page.locator(".spot:visible").count()==12
        assert page.evaluate("""() => {
            const r=$('.islandYear').getBoundingClientRect(), hint=$('.wideHint').getBoundingClientRect();
            return Math.abs(r.width-innerWidth)<1 && Math.abs(r.height-r.width*9/16)<1 &&
                   Math.abs(r.top+r.bottom-innerHeight)<1 && hint.top>r.bottom &&
                   hint.height>=44 && hint.bottom<=innerHeight && $('.dock').getBoundingClientRect().bottom<=r.bottom;
        }""")
        click(page,"select:8")
        assert page.evaluate("data.unit===0 && data.unitLock")
        page.evaluate("data.unitLock=false;map()")
        click(page,"select:8")
        assert page.evaluate("data.unit===8")
        click(page,"select:0")
        click(page,"begin")
        page.wait_for_selector(".cinema")
        assert page.evaluate("""() => {
            const r=pop.getBoundingClientRect();
            return Math.abs(r.width-innerWidth)<1 && Math.abs(r.height-r.width*9/16)<1 &&
                   Math.abs(r.top+r.bottom-innerHeight)<1 && $('.cinema .wideHint').getBoundingClientRect().top>r.bottom;
        }""")
        if width==390:
            page.locator(".cinema .wideHint").click()
            page.wait_for_selector("html.turn",state="attached")
            assert page.evaluate("lecture.phase===0 && pop.open")
            page.evaluate("toggleScreen()")
            page.wait_for_selector(".cinema .wideHint")
        click(page,"teachExit")
        click(page, "setup")
        click(page, "tab:0")
        assert not page.locator("#aiSecret").is_visible()
        assert page.locator("#parentGate").is_visible()
        page.locator("#gateAnswer").fill(str(page.evaluate("parentProduct")))
        click(page, "unlock")
        assert page.locator("#aiSecret").is_visible()
        assert page.evaluate("document.querySelector('.savebar').getBoundingClientRect().bottom <= innerHeight")
        assert page.evaluate("pop.scrollWidth===pop.clientWidth")
        click(page,"tab:2")
        page.locator(".consent").scroll_into_view_if_needed()
        assert page.evaluate("$('.consent').getBoundingClientRect().bottom<=$('.savebar').getBoundingClientRect().top")
        click(page, "close")
        click(page, "wideHint")
        page.wait_for_selector(".wideHint",state="hidden")
        page.wait_for_selector("html.turn", state="attached", timeout=4000)
        assert page.locator(".mapScreen").get_attribute("aria-label") == "退出全屏"
        click(page, "setup")
        assert page.locator("[data-a=fullscreen]").inner_text().strip() == "退出全屏"
        click(page, "close")
        click(page, "begin")
        page.wait_for_selector(".cinema")
        click(page, "teachExit")
        click(page, "setup")
        click(page, "fullscreen")
        page.wait_for_function("!screenActive() && !document.documentElement.classList.contains('turn')")
        assert page.locator(".mapScreen").get_attribute("aria-label") == "全屏"
        click(page, "close")
        page.wait_for_selector(".wideHint")
        resize_game(page,height,width)
        page.wait_for_selector(".wideHint",state="hidden")
        assert page.locator(".spot:visible").count()==12
        resize_game(page,width,height)
        page.wait_for_selector(".wideHint")
        assert page.evaluate("Math.abs($('#app').getBoundingClientRect().width-innerWidth)<1")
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


def preset_settings(page):
    with io.BytesIO() as buf:
        with wave.open(buf, "wb") as audio:
            audio.setparams((1, 2, 24000, 0, 'NONE', ''))
            audio.writeframes(bytes(12000))
        wav = buf.getvalue()

    def open_services():
        click(page, "setup")
        click(page, "tab:0")
        page.fill("#gateAnswer", str(page.evaluate("parentProduct")))
        click(page, "unlock")

    open_services()
    key = page.locator("#aiSecret")
    select = page.locator('[name="aiService"]')
    assert select.input_value() == 'cn'
    key.fill('sk-samplealiyun')
    select.select_option('deepseek')
    assert key.input_value() == ''
    assert 'deepseek-flash' in page.locator('.modelList').inner_text()
    key.fill('sk-sampledeepseek')
    # Run a real browser multipart upload through the local relay, mocking only HTTPS.
    calls = []

    def connection(host, timeout):
        client = Mock()

        def post(method, dest, body, headers):
            calls.append((host, dest, headers["Authorization"]))
            response = client.getresponse.return_value
            response.status = 200
            response.read.return_value = {
                '/chat/completions': '{"choices":[{"message":{"content":{"en":"Hello","zh":"你好"}}}]}'.encode(),
                '/v1/tools/asr': b'{"text":"Good morning."}',
                '/v1/tools/tts': wav
            }[dest]
        client.request.side_effect = post
        return client

    with patch.object(start_game, "HTTPSConnection", side_effect=connection):
        click(page, "testPreset")
        page.wait_for_function("document.querySelectorAll('.modelList .fine').length===3", timeout=6500)
        assert sorted(calls) == sorted(('api.deepseek.com', dest, 'Bearer sk-sampledeepseek')
                                       for dest in start_game.DEEPSEEK.values())
        click(page, "save")
        page.wait_for_function("!pop.open")
        assert page.evaluate("aiService==='deepseek' && presetActive() && !JSON.stringify(data).includes(aiKey)")
        click(page, "chat")
        assert not page.locator(".langBtn, .askDock small").count()
        assert page.locator("#listen").is_visible()
        click(page, "returnTeacher")
        open_services()
        assert select.locator("option").count() == 2
        select.select_option("cn")
        assert not key.input_value()
        click(page, "close")
        assert page.evaluate("aiService==='deepseek' && presetActive()")
        page.reload()
        page.wait_for_selector("[data-a=begin]")
        assert page.evaluate("aiService==='deepseek' && aiKey==='sk-sampledeepseek'")
        assert page.evaluate("""async()=>{
            const row=await new Promise(resolve=>{
              const r=db.transaction('credentials').objectStore('credentials').get('deepseek');
              r.onsuccess=()=>resolve(r.result)
            });
            return !row.key.extractable && row.cipher.byteLength>0 && !JSON.stringify(data).includes(aiKey);
        }""")
        open_services()
        assert not key.input_value() and "已记住" in key.get_attribute("placeholder")
        select.select_option("cn")
        key.fill("sk-samplebeijing")
        click(page, "save")
        page.wait_for_function("!pop.open")
        page.reload()
        page.wait_for_selector("[data-a=begin]")
        assert page.evaluate("aiKey==='sk-samplebeijing' && presetSecrets.deepseek==='sk-sampledeepseek'")
        open_services()
        click(page, "clearPreset")
        page.wait_for_function("!presetActive() && !writingKeys")
        page.reload()
        page.wait_for_selector("[data-a=begin]")
        assert page.evaluate("!presetActive() && !presetSecrets.cn && !!presetSecrets.deepseek")
        open_services()
        select.select_option("deepseek")
        click(page, "save")
        page.wait_for_function("!pop.open")
        assert page.evaluate("aiKey==='sk-sampledeepseek'")
        open_services()
        click(page, "clearPreset")
        page.wait_for_function("!presetActive() && !writingKeys")
        click(page, "close")
    # Exercise custom keys without enabling or contacting any network service.
    open_services()
    click(page, "tab:2")
    page.fill('[name="llmUrl"]', 'https://example.invalid/first')
    page.fill('[name="llmKey"]', 'sample-custom-key')
    page.fill('[name="ttsUrl"]', 'https://example.invalid/voice')
    page.fill('[name="ttsKey"]', 'sample-voice-key')
    click(page, "save")
    page.wait_for_function("!pop.open")
    page.reload()
    page.wait_for_selector("[data-a=begin]")
    assert page.evaluate("!presetActive() && keys.llm==='sample-custom-key' && keys.tts==='sample-voice-key'")
    open_services()
    click(page, "tab:2")
    click(page, "forgetCustom:1")
    page.wait_for_function("!writingKeys && !keys.tts")
    page.fill('[name="llmUrl"]', 'https://example.invalid/second')
    click(page, "save")
    page.wait_for_function("!pop.open")
    page.reload()
    page.wait_for_selector("[data-a=begin]")
    assert page.evaluate("!keys.llm && !keys.tts && !presetActive()")
    print("PASS preset probe, persistence, switching, clearing and custom key isolation", flush=True)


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
            preset_settings(page)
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
    assert page.evaluate("!!radio && islandSongs.length === 12")
    page.wait_for_function("!radio.paused && radio.currentTime > 0")
    # Observe actual end-of-track events, including wraparound, without any manual controls.
    played=[]
    assert page.evaluate("radio.volume===.75")
    for _ in range(page.evaluate("islandSongs.length")):
        played.append(page.evaluate("songIndex"))
        assert page.evaluate("""radio.getAttribute('src') === islandSongs[songIndex][
            radio.canPlayType('audio/ogg; codecs="opus"') ? 'file' : 'fallback']""")
        page.evaluate("radio.currentTime = radio.duration - .15")
        page.wait_for_function("i=>songIndex!==i && !radio.paused && radio.currentTime>0",arg=played[-1])
    assert sorted(played)==list(range(12))
    click(page, "sample")
    assert page.evaluate("mapReading && radio.paused")
    page.wait_for_function("!mapReading && !radio.paused")
    click(page, "album")
    assert page.evaluate("pop.open && radio.paused")
    click(page, "close")
    assert page.evaluate("!radio.paused")
    toggle_map_sound(page)
    assert page.evaluate("radio.paused")
    toggle_map_sound(page)
    assert page.evaluate("!radio.paused")
    print("PASS autoplay, twelve offline tracks, loop and speech priority", flush=True)


def restricted_playback(browser):
    page = browser.new_page()
    page.context.set_offline(True)
    page.goto(GAME)
    page.wait_for_selector("#atlas")
    assert page.evaluate("radio && radio.paused && !document.querySelector('.musicBox')")
    page.mouse.click(12, 350)
    page.wait_for_function("!radio.paused && radio.currentTime > 0")
    toggle_map_sound(page)
    page.reload()
    page.wait_for_selector("#atlas")
    page.keyboard.press("ArrowRight")
    assert page.evaluate("!data.sound && !radio")
    toggle_map_sound(page)
    page.wait_for_function("radio && !radio.paused && radio.currentTime > 0")
    page.close()
    print("PASS blocked autoplay retry and persisted mute", flush=True)


def first_lesson_controls(browser):
    page=browser.new_page(viewport=dict(width=844,height=390))
    page.context.set_offline(True)
    page.set_default_timeout(6000)
    page.goto(GAME)
    page.wait_for_selector('#atlas')
    page.evaluate("""() => {
      HTMLMediaElement.prototype.play=()=>Promise.reject(Error('Audio unavailable'));
      act('begin');
    }""")
    page.wait_for_function("lecture && lecture.warned")
    assert page.evaluate("""lecture.phase===0 && lecture.playing && !yearProgress().seen &&
      $$('.performer b').every(b=>b.getBoundingClientRect().bottom<$('.film footer').getBoundingClientRect().top)""")
    click(page,'teachPlay')
    page.evaluate("act('teachSkip');act('teachMove');act('phase:3')")
    assert page.evaluate("lecture.required && !lecture.playing && lecture.phase===0")
    click(page,'teachPlay')
    page.wait_for_function("lecture.phase===1",timeout=35000)
    assert page.evaluate("lecture.index===0 && !yearProgress().seen")
    click(page,'teachPlay')
    page.locator('.film [data-a=chat]').click()
    click(page,'returnTeacher')
    assert page.evaluate("lecture.required && !lecture.playing && lecture.phase===1 && $('#phase3').disabled")
    page.keyboard.press('Escape')
    assert page.evaluate("scene==='map' && !yearProgress().seen")
    page.reload()
    page.wait_for_selector('#atlas')
    click(page,'begin')
    assert page.evaluate("lecture.phase===1 && lecture.required && $('#phase3').disabled")
    page.close()
    print('PASS audio fallback, first-time lock, pause, chat and exit without credit',flush=True)


def playback(page):
    # Observe actual media playback without replacing the audio or its events.
    page.evaluate("""() => {
        window.clips = [];
        window.beats = [];
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function() {
            if (lecture) {
                clips.push([lecture.phase, Object.keys(speechFiles).find(x => {
                    const actor = lecture.phase ? rowRole(lecture,lecture.index) : hosts[sel].role;
                    return actorFiles[actor][x] === this.getAttribute('src');
                })]);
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
    assert not page.locator("[data-a=teachMove],[data-a=teachSkip]").count()
    assert page.is_disabled("#phase2") and page.is_disabled("#phase3")
    page.evaluate("act('teachMove');act('phase:3');act('teachSkip')")
    assert page.evaluate("lecture.phase===1 && lecture.required && !yearProgress().seen")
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


def advance_captions(page,phase,index):
    # Exercise the muted route without waiting for every real-time reading interval.
    page.evaluate("""([phase,index])=>{
      pauseLecture();
      const original=window.setTimeout,sound=data.sound;
      data.sound=false;
      try {
        window.setTimeout=fn=>fn;
        act('teachPlay');
        for(let i=0;i<3+2*lecture.rows.length;i++){
          if(lecture.phase===phase && lecture.index===index)break;
          lectureTimer();
        }
        if(lecture.phase!==phase || lecture.index!==index)throw Error('Missing caption');
      }finally{window.setTimeout=original;data.sound=sound;save()}
    }""",[phase,index])


def finish_silent_intro(page):
    advance_captions(page,3,0)
    click(page,"teachMove")


def map_and_review(page, already_taught):
    page.evaluate("data.unitLock=false;map()")
    assert page.locator(".spot").count() == 12
    assert page.locator('[data-a="wishTree"] .i-star').is_visible()
    assert page.locator('[data-a="festivals"] .i-medal').is_visible()
    assert not page.locator('[data-a="festivals"] .i-star').count()
    assert page.locator(".spot .label strong").all_text_contents() == [str(i) for i in range(1, 13)]
    assert page.title() == "云朵英语岛 · Cloud Island"
    assert page.locator(".logo").get_attribute("alt") == "云朵英语岛"
    page.wait_for_function("$('#towerClock').getAttribute('aria-label').endsWith(new Date().toTimeString().slice(0,8))")
    # Click the painted buildings directly, including both sides of the river.
    for i in [*range(1, 12), 0]:
        rect = page.locator(".spot .label").nth(i).bounding_box()
        page.mouse.click(rect["x"] + rect["width"] / 2, rect["y"] - rect["height"])
        assert page.evaluate("sel") == i
    toggle_map_sound(page)
    click(page, "begin")
    if not already_taught:
        finish_silent_intro(page)
    assert page.evaluate("!lecture && scene === 'school' && yearProgress().seen === 1")
    click(page, "review")
    assert page.evaluate("!islandFrame && !clockTimer && lecture.phase === 0")
    click(page, "teachMove")
    click(page, "script")
    page.keyboard.press("Escape")
    assert page.evaluate("!!lecture && pop.open && $('.scriptPage').hidden")
    click(page, "teachSkip")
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
    click(page, "previewAnswer:0")
    assert page.evaluate("!correct && yearProgress().pos === 1")
    click(page, "pick:" + str(page.evaluate("board.options.indexOf(board.model)")))
    click(page, "schoolNext")
    for i in range(3):
        assert page.locator('[data-a="self"]').is_disabled()
        click(page,"soloRead")
        page.wait_for_function("n=>board.attempts===n",arg=i+1)
    click(page, "self")
    click(page, "schoolNext")
    click(page, "teachExit")
    click(page, "select:11")
    click(page, "begin")
    click(page, "teachExit")
    page.reload()
    page.wait_for_selector("[data-a=begin]")
    assert page.evaluate("sel === 11 && data.year['1-1'].pos === 3")


def unit_challenge(page):
    # A returning pupil starts in the new material. Check a long example,
    # complete a spoken exchange without a microphone, then retry a mixed question.
    click(page, "album")
    page.locator(".lessonNotes summary").last.click()
    page.locator(".lessonNotes[open] .scriptRow").last.click()
    click(page, "close")
    page.evaluate("""() => {
        data.auto=data.sound=false;
        const r=yearProgress();
        Object.assign(r, {stars:2});
        beginSchool(3);
    }""")
    assert page.evaluate("lecture.p === 3 && yearProgress().stars === 2")
    click(page, "teachExit")
    page.evaluate("""() => {
        const u=unitAt();
        const counts=u.parts.map(p=>p.games.length);
        counts[3]-=2;
        Object.assign(yearProgress(), {pos:u.steps.length-2,counts,seen:15});
        beginSchool();
    }""")
    while page.evaluate("!correct"):
        page.wait_for_function("!board.rewarding")
        page.evaluate("for(let i=0;i<3;i++)coachVoice('')")
        click(page, "self")
    click(page, "schoolNext")
    assert page.evaluate("board.game.check && board.turn === 0")
    click(page, "pick:" + str(page.evaluate("board.options.findIndex(x=>x!==board.model)")))
    click(page, "review")
    assert page.evaluate("lecture.part === board.reviewPart")
    click(page, "teachExit")
    assert page.evaluate("board.rounds.length === board.total+1")
    for _ in range(page.evaluate("board.rounds.length")):
        page.wait_for_function("!board.rewarding")
        assert page.evaluate("$('.schoolCard').scrollHeight <= $('.schoolCard').offsetHeight + 2")
        click(page, "pick:" + str(page.evaluate("board.options.indexOf(board.model)")))
    assert page.evaluate("correct && yearProgress().pos===unitAt().steps.length")
    assert "已重练" in page.locator(".schoolWon").inner_text()
    click(page, "schoolNext")
    assert page.evaluate("scene==='schoolResult'")


def burrow_game(browser):
    """Exercise real timed waves, then finish in untimed keyboard mode."""
    for width, height, motion in [(1366,768,"no-preference"),(1920,1080,"no-preference"),(390,844,"reduce")]:
        page=browser.new_page(viewport={"width":width,"height":height},reduced_motion=motion)
        page.context.set_offline(True)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.set_default_timeout(5500)
        page.goto(GAME)
        page.wait_for_selector("[data-a=begin]")
        page.evaluate("""() => {
            data.unitLock=false;data.unit=5;data.auto=false;
            const {p,g}=unitAt().steps.find(s=>s.game.type==='mole');
            yearProgress().seen=15;run={p,g};schoolView();
        }""")
        target=page.evaluate("board.order[0]")
        if motion=="no-preference":
            page.wait_for_function("!burrowButton(board.order[0]).disabled")
            first=page.evaluate("board.lastHole")
            page.wait_for_function("burrowButton(board.order[0]).disabled")
            page.evaluate("act('pick:'+board.order[0])")
            assert page.evaluate("board.hits===0 && !board.picked.length")
            page.wait_for_function("!burrowButton(board.order[0]).disabled")
            assert page.evaluate("board.lastHole")!=first
            click(page,"pick:"+str(target))
            page.evaluate("act('pick:'+board.order[0])")
            assert page.evaluate("board.hits===1 && !board.picked.length")
            click(page,"review")
            assert page.evaluate("!burrowTimer")
            click(page,"teachExit")
            page.wait_for_function("!!burrowTimer && !burrowButton(board.order[0]).disabled")
            click(page,"pick:"+str(target))
            click(page,"chat")
            assert page.evaluate("!burrowTimer")
            click(page,"returnTeacher")
            assert page.evaluate("board.hits===2 && !!burrowTimer")
            click(page,"still")
            assert page.evaluate("board.still && !burrowTimer")
            click(page,"pick:"+str(page.evaluate("board.order[1]")))
            assert page.evaluate("board.hits===2")
        else:
            assert page.evaluate("board.still && !burrowTimer && !$('.burrows button:disabled')")
            click(page,"pick:"+str(target))
            click(page,"pick:"+str(target))
        page.locator(f'[data-a="pick:{target}"]').press("Enter")
        page.wait_for_function("!board.rewarding")
        assert page.evaluate("board.hits===0 && board.picked.length===1 && board.prompt===board.part.words[board.order[1]][0]")
        assert page.locator("#moleMeter b").inner_text()=="0 / 3"
        if motion=="no-preference":
            click(page,"still")
            assert page.evaluate("!!burrowTimer")
        click(page,"map")
        assert page.evaluate("!burrowTimer")
        assert not errors, errors
        page.close()
    print("PASS timed burrows, hidden and repeated hits, pause, resume, keyboard and reduced motion", flush=True)


def learning_support(browser):
    page = browser.new_page(viewport={"width":1366,"height":768})
    page.context.set_offline(True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(GAME)
    page.wait_for_selector("[data-a=begin]")
    page.evaluate("""() => {
      data.auto=false;
      window.loadActivity=(type,unit=0)=>{
        data.unitLock=false;data.unit=unit;
        const {p,g}=unitAt().steps.find(s=>s.game.type===type);
        yearProgress().seen=15;run={p,g};schoolView();
      };
      loadActivity('match');
      act('left:0');act('right:1');act('right:1');
    }""")
    assert page.locator('.tryThis').get_attribute('data-a')=='right:0'
    assert page.evaluate("audioObj.playbackRate<.7 && !board.picked.length")
    page.evaluate("act('right:0')")
    assert not page.locator(".tryThis").count()
    page.evaluate("""() => {
      loadActivity('read');
      const wrong=board.options.findIndex(s=>s!==board.model);
      act('pick:'+wrong);act('pick:'+wrong)
    }""")
    assert page.locator(".tryThis").inner_text()==page.evaluate("board.model")
    click(page,"showClue")
    assert page.locator(".schoolPrompt .wordStart").inner_text()==page.evaluate("board.model[0]+'…'")
    assert page.locator(".hearChoice .wordStart").count()==3
    page.evaluate("loadActivity('trail',2)")
    assert page.evaluate("board.lines.length===2")
    click(page,"schoolHear")
    page.wait_for_selector('.catchLine .listening')
    page.evaluate("act('pick:1');act('pick:1')")
    assert page.locator(".tryThis").get_attribute("data-a")=="pick:0"
    page.evaluate("act('pick:0');act('pick:1')")
    page.wait_for_function("!board.rewarding")
    assert page.evaluate("board.lines.length===3 && board.groupStart===2")
    page.evaluate("loadActivity('build')")
    click(page,"schoolHear")
    page.wait_for_selector(".trainSlots i.listening")
    assert page.locator(".schoolChoices .listening").count()==1
    page.wait_for_selector(".trainSlots i:nth-child(2).listening",timeout=4000)
    click(page,"pick:0")
    assert page.evaluate("board.picked.length===1 && audioObj.getAttribute('src')===courseClip(board.tiles[0])")
    page.evaluate("""() => {
        act('map');const p=unitAt().parts[0];
        yearProgress().counts[0]=p.games.length;
        yearProgress().pos=p.games.length;
        save();act('album')
    }""")
    click(page,"stickers")
    assert page.locator(".sticker").count()==48
    assert page.locator(".collected img").count()==1
    page.reload()
    page.wait_for_selector("[data-a=begin]")
    click(page,"album")
    click(page,"stickers")
    assert page.locator(".collected img").count()==1
    assert not errors, errors
    page.close()
    print("PASS card hints, grouped listening, train cues and sticker reload",flush=True)


def wish_tree(browser):
    page=browser.new_page(viewport={"width":1366,"height":768},reduced_motion="no-preference")
    page.context.set_offline(True)
    page.set_default_timeout(6000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(GAME)
    page.wait_for_selector("#atlas")
    for w,h,n in [(1366,768,0),(1920,1080,14),(844,390,35),(390,844,36)]:
        resize_game(page,w,h)
        page.evaluate("""n=>{
          schoolUnits.forEach((u,i)=>data.year[u.id].stars=Math.min(3,Math.max(0,n-i*3)));
          map()
        }""",n)
        assert page.locator(".gradeLogo").get_attribute("alt")=="一年级"
        page.wait_for_function("document.querySelector('.gradeLogo').naturalWidth > 0")
        assert page.evaluate("$('.gradeLogo').offsetWidth < $('.logo').offsetWidth / 2")
        click(page,"wishTree")
        page.wait_for_function("document.querySelector('.wishPainting img').naturalWidth===1536")
        page.wait_for_function("wishFrame!==0")
        assert page.locator(".wishLamp").count()==36
        assert page.locator(".wishLamp.lit").count()==n
        assert page.locator(".wishPendant .wishLamp").count()==36
        if n==14:
            # The lamp swings without moving its suspension point or stretching the cord.
            sample="""() => {
              const pendant=document.querySelector('.wishPendant');
              const pivot=pendant.getCTM(), lamp=pendant.querySelector('.wishLamp').getCTM();
              return [pivot.e,pivot.f,Math.hypot(lamp.e-pivot.e,lamp.f-pivot.f),lamp.e];
            }"""
            x,y,length,left=page.evaluate(sample)
            page.wait_for_function("left=>Math.abs(document.querySelector('.wishLamp').getCTM().e-left)>.5",arg=left)
            nx,ny,new_length,_=page.evaluate(sample)
            assert (x,y)==(nx,ny) and abs(length-new_length)<.01
        assert page.evaluate("!radio.paused && pop.scrollWidth===pop.clientWidth && pop.scrollHeight===pop.clientHeight")
        if n<36:
            page.evaluate("act('wishWrite')")
            assert not page.locator("#wishText,[data-a=wishWrite]").count()
            page.keyboard.press("Escape")
            page.wait_for_function("!pop.open && !radio.paused && wishFrame===0")
    click(page,"wishWrite")
    assert page.evaluate("wishFrame===0")
    click(page,"wishPick:1")
    assert page.input_value("#wishText")=="一起做蛋糕"
    page.fill("#wishText","一起去海边看星星")
    click(page,"wishSave")
    page.reload()
    page.wait_for_selector("[data-a=wishTree]")
    click(page,"wishTree")
    assert "一起去海边看星星" in page.locator(".wishRibbon").inner_text()
    click(page,"wishParent")
    page.fill("#wishAnswer","0")
    click(page,"wishGrant")
    assert page.evaluate("!data.wish.granted")
    page.fill("#wishAnswer",page.locator("#wishAnswer").get_attribute("data-product"))
    click(page,"wishGrant")
    page.reload()
    page.wait_for_selector("[data-a=wishTree]")
    click(page,"wishTree")
    assert "实现啦" in page.locator(".wishRibbon").inner_text()
    assert not page.locator("[data-a=wishWrite],[data-a=wishParent]").count()
    assert page.evaluate("stars()===36 && !JSON.stringify(data.year).includes('一起去海边看星星')")
    assert not errors,errors
    page.close()
    still=browser.new_page(reduced_motion="reduce")
    still.context.set_offline(True)
    still.goto(GAME)
    click(still,"wishTree")
    still.locator(".wishPainting img").evaluate("image=>image.decode()")
    assert still.evaluate("!motionOK && !wishFrame")
    assert still.locator(".wishPendant[transform]").count()==0
    still.close()
    print("PASS grade badge, wish animation, reduced motion, 36 lights, parent confirmation and persistence",flush=True)


def unit_reporting(browser):
    page=browser.new_page(viewport={"width":1366,"height":768})
    page.context.set_offline(True)
    page.set_default_timeout(6000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(GAME)
    page.wait_for_selector("#atlas")
    def records():
        click(page,"setup")
        click(page,"tab:3")
        assert not page.locator("#unitReports").is_visible()
        page.fill("#gateAnswer",str(page.evaluate("parentProduct")))
        click(page,"unlock")
        assert page.locator(".reportLink").count()==12
    assert page.locator(".spot.locked").count()==11
    click(page,"select:1")
    assert page.evaluate("sel===0 && scene==='map'")
    records()
    page.uncheck("[name=unitLock]")
    click(page,"save")
    click(page,"select:4")
    page.reload()
    page.wait_for_selector("#atlas")
    assert page.evaluate("!data.unitLock && sel===4")
    records()
    page.check("[name=unitLock]")
    click(page,"save")
    assert page.evaluate("data.unitLock && sel===0")
    page.evaluate("""async () => {
        data.auto=data.sound=false;
        yearProgress().seen=1;act('begin');
        act('left:0');act('right:1');act('right:0');
        const ready=async()=>{while(board.rewarding)await new Promise(r=>setTimeout(r,50))};
        for (const i of board.cards)if(i){await ready();act('left:'+i);act('right:'+i)}
        await ready();
        act('schoolNext');
        schoolVoice(['secret spoken sample']);
        schoolVoice(['other result',board.model]);await ready();act('schoolNext');
        act('chat');sendChat('private classroom text');act('returnTeacher');
        for(let i=0;i<3;i++)coachVoice('');
        act('self');act('map');
    }""")
    assert page.evaluate("""() => {
        const s=unitEvidence(0);
        return s.voice.miss===1 && s.voice.alternate===1 && s.voice.self===1 &&
          s.a.chat.typed===1 && s.a.chat.answers===1 && s.total.miss===1 &&
          s.total.first===4 && s.total.firstOK===3 && !JSON.stringify(data).includes('private classroom text');
    }""")
    page.evaluate("""() => {
        window.reportCalls=[];
        window.fetch=async(url,opts)=>{
          reportCalls.push(opts.body);
          return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({
            overview:'配对有过误选，之后完成了练习。',speaking:'建议在安静环境中再试。',practice:[{id:0,how:'看图说一说。'}]
          })}}]})};
        };
        data.llm={enabled:true,url:'https://example.invalid/report',model:'mock'};
        const u=unitAt(),r=yearProgress();
        r.counts=u.parts.map(p=>p.games.length);r.counts[3]--;r.pos=u.steps.length-1;r.seen=15;
        beginSchool();
    }""")
    while page.evaluate("!correct"):
        page.evaluate("act('pick:'+board.options.indexOf(board.model))")
        page.wait_for_function("!board.rewarding")
    page.evaluate("act('schoolNext');act('advanceUnit')")
    page.wait_for_function("!reportJobs.size")
    assert page.evaluate("""sel===1 && reportCalls.length===1 &&
        !/secret spoken|private classroom/.test(reportCalls[0]) && !!unitEvidence(0).a.report && !unitEvidence(1).a.report""")
    page.reload()
    page.wait_for_selector("#atlas")
    assert page.locator(".spot.locked").count()==10
    records()
    click(page,"report:0")
    assert "看图说一说" in page.locator("#reportDetail").inner_text()
    page.evaluate("window.fetch=async()=>({ok:true,json:async()=>({choices:[]})})")
    click(page,"makeReport:0")
    page.wait_for_function("reportErrors.has(0)")
    assert "看图说一说" in page.locator("#reportDetail").inner_text()
    for w,h in [(1366,768),(1920,1080),(390,844)]:
        resize_game(page,w,h)
        assert page.evaluate("$('.parentStudy').scrollWidth <= $('.parentStudy').clientWidth+1")
    click(page,"reports")
    click(page,"report:1")
    assert "暂无样本" in page.locator("#reportDetail").inner_text()
    assert not errors,errors
    page.close()
    print("PASS parent gate, sequential unlock, real attempts, private report request, persistence and recovery",flush=True)


def trial_feedback(browser):
    page=browser.new_page(viewport={"width":1366,"height":768})
    page.context.set_offline(True)
    page.set_default_timeout(5000)
    page.add_init_script("Object.defineProperty(window,'speechSynthesis',{value:undefined})")
    page.goto(GAME)
    page.wait_for_selector("#atlas")
    page.evaluate("data.unitLock=false;map()")
    for w,h in [(390,844),(844,390),(1920,1080),(1366,768)]:
        resize_game(page,w,h)
        box=page.locator("[data-a=sample]").bounding_box()
        scale=page.evaluate("$('#app').getBoundingClientRect().width/$('#app').offsetWidth")
        assert min(box["width"],box["height"])>=44*scale-.01
    page.evaluate("yearProgress().seen=1")
    click(page,"begin")
    click(page,"review")
    assert "我读完了" in page.locator("#reel").inner_text()
    click(page,"phase:1")
    click(page,"teachMove")
    assert page.evaluate("lecture.index===1 && lecture.playing && audioObj && !audioObj.paused")
    click(page,"teachPlay")
    click(page,"teachMove")
    assert page.evaluate("lecture.index===2 && !lecture.playing && !audioObj")
    click(page,"teachExit")
    click(page,"map")
    click(page,"chat")
    click(page,"chooseReply:0")
    for text in ["apple","banana"]:
        page.evaluate("s=>sendChat(s)",text)
        assert page.evaluate("""s=>chatLast[0]==='How are you?' &&
            audioObj.getAttribute('src')===courseClip(s) && !voiceNoticeShown""",text)
        assert page.locator(".quickAnswers > div").count()==2
    assert "香蕉" in page.locator("#teacherBubble").inner_text()
    click(page,"chooseReply:1")
    assert "接上啦" in page.locator("#teacherBubble").inner_text()
    click(page,"returnTeacher")
    page.evaluate("""() => {
      for(const i of [18,21,22,80,121,123])img['piece'+i]='./missing/piece'+i+'.webp';
      notebook(5)
    }""")
    page.wait_for_function("document.querySelectorAll('.wordShelf .sheetPiece').length===5")
    assert page.locator(".vocabBtn").filter(has_text="far").locator("svg.cardArt").count()==1
    page.evaluate("""async() => {
      const sheet=new Image();sheet.src=img.cards;await sheet.decode();
      for(const u of schoolUnits)data.year[u.id].counts=u.parts.map(p=>p.games.length);
      stickerBook()
    }""")
    page.wait_for_selector(".sticker:first-child .sheetPiece")
    assert page.locator(".collected").count()==48
    page.wait_for_function("""[...document.querySelectorAll('.collected')].every(e=>
        e.querySelector('.sheetPiece') || e.querySelector('img')?.naturalWidth>0)""")
    page.close()
    print("PASS missing art, offline cues, topic recovery, manual advance and touch sizes",flush=True)


def ask_teacher(browser):
    """Exercise a real classroom with mock chat, speech and microphone services."""
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    page.context.set_offline(True)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(5000)
    page.goto(GAME)
    page.wait_for_selector("[data-a=begin]")
    page.evaluate("data.auto=false")
    click(page, "chat")
    assert "洛洛" in page.locator("#teacherBubble").inner_text()
    assert not page.locator("#msg").is_visible()
    assert page.locator(".quickAnswers > div").count() == 2
    click(page,"imitate")
    assert page.evaluate("audioObj.playbackRate===Number(data.rate) && audioObj.getAttribute('src')===courseClip(openingLine().text)")
    click(page,"hearReply:0")
    assert page.evaluate("!chat.length && audioObj && !audioObj.paused")
    click(page,"chooseReply:0")
    assert "Andy" in page.locator(".childReply").inner_text()
    assert page.locator("[data-a=imitate]").is_visible()
    click(page,"imitate")
    old_session = page.evaluate("teacherSession")
    click(page,"restartChat")
    assert old_session != page.evaluate("teacherSession")
    assert not page.locator(".childReply").count()
    click(page, "sound")
    assert page.locator("#teacherBubble").is_visible()
    click(page, "sound")
    click(page, "setup")
    click(page, "save")
    assert page.locator("#teacherBubble").is_visible()
    click(page, "sayPal")
    click(page,"typeChat")
    page.fill("#msg","你好")
    click(page,"send")
    assert "Hello, Sunny!" in page.locator("#teacherBubble").inner_text()
    assert page.evaluate("""() => {
        voiceWarning();
        const toast=$('#toasts'),rect=toast.getBoundingClientRect();
        toast.textContent='keep';
        zhWarning();
        return toast.textContent==='keep' && rect.bottom<$('#msg').getBoundingClientRect().top;
    }""")
    page.fill("#msg","讲个故事")
    click(page, "send")
    assert "小兔" in page.locator(".teacherReply").inner_text()
    page.fill("#msg","猜谜语")
    click(page, "send")
    assert "谜底" not in page.locator(".teacherReply").inner_text()
    page.fill("#msg", "星星")
    click(page, "send")
    assert "谜底是星星" in page.locator(".teacherReply").inner_text()
    page.fill("#msg","出一道数学题")
    click(page, "send")
    page.fill("#msg", "5")
    click(page, "send")
    assert "Five stars" in page.locator(".teacherReply").inner_text()
    assert not page.locator('[data-a=lang]').count()
    assert page.locator('#sendline button').count() == 1
    page.fill("#msg", "早上好怎么说？")
    click(page, "send")
    assert page.evaluate("chatLast[0]==='Good morning.'")
    click(page, "returnTeacher")
    page.evaluate("yearProgress().seen=1")
    click(page, "begin")
    click(page, "review")
    click(page, "phase:1")
    click(page, "teachMove")
    page.locator(".film [data-a=chat]").click()
    assert page.evaluate("askContext().current===classroom.lecture.rows[1][0]")
    click(page, "returnTeacher")
    assert page.evaluate("lecture.phase===1 && lecture.index===1 && pop.open")
    click(page, "teachSkip")
    click(page, "left:0")
    click(page, "right:1")
    click(page, "chat")
    page.evaluate("""() => {
        window.calls=[];
        window.finishedReplies=0;
        const play=HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play=function(){
            if(this.src.startsWith('data:audio/wav'))
                this.addEventListener('ended',()=>finishedReplies++,{once:true});
            return play.call(this);
        };
        aiKey='sk-mockonly'; data.auto=true;
        window.fetch=async (_,opt)=>{
            const body=JSON.parse(opt.body);
            calls.push(body);
            if(body.model===aliModels.llm && body.messages.at(-1).content==='讲个故事')
                return {ok:true,json:()=>({choices:[{message:{content:JSON.stringify(
                    ["","小船跟着星光回到了港口。","小船后来去了哪里？","再讲一个"]
                )}}]})};
            if(body.model===aliModels.llm)
                return {ok:true,json:()=>({choices:[{message:{content:JSON.stringify(
                    ["Morning, Sunny!", "好问题！早上见面，可以这样和朋友打招呼。","Morning!","还有别的说法吗？"]
                )}}]})};
            const data=wavURI(monoWav(new Float32Array(3200))).split(',')[1];
            return {ok:true,json:()=>({output:{audio:{data}}})};
        };
    }""")
    click(page,"typeChat")
    page.fill("#msg", "老师，这个怎么用？")
    click(page, "send")
    page.wait_for_function("calls.length===3 && finishedReplies===2")
    # Wait past the old four-second timeout, then replay both halves of the answer.
    page.wait_for_timeout(4600)
    bubble = page.locator("#teacherBubble")
    assert bubble.is_visible()
    reply = bubble.inner_text()
    click(page, "sayPal")
    page.wait_for_function("finishedReplies===4")
    assert bubble.is_visible() and bubble.inner_text() == reply
    assert page.evaluate("""() => {
        const [q,en,zh]=calls, prompt=q.messages[0].content;
        return q.model==='deepseek-v4.1-flash-1214' &&
            q.messages.at(-1).content==='老师，这个怎么用？' &&
            prompt.includes('早安，老师') && prompt.includes('小步提示') &&
            prompt.includes('洛洛') && !prompt.includes(aiKey) &&
            en.input.text===chatLast[0] && zh.input.text===chatLast[1] &&
            en.input.language_hints[0]==='en' && zh.input.language_hints[0]==='zh' &&
            en.input.voice===zh.input.voice && !JSON.stringify(data).includes('老师，这个怎么用？');
    }""")
    page.fill("#msg", "讲个故事")
    click(page, "send")
    page.wait_for_function("calls.length===6")
    assert page.evaluate("chatLast[0]==='A boat!' && calls[5].input.text===chatLast[1] && !chatNotice")
    # Continue the story after an empty response, then check failure recovery in the UI.
    page.evaluate("""() => {
        window.followups=[];
        data.auto=false;
        window.fetch=async (_,opt)=>{
            followups.push(JSON.parse(opt.body));
            const content=followups.length===2 ? '{"zh":"小船停在了码头。"}' : '';
            return {ok:true,json:()=>({choices:[{message:{content}}]})};
        };
    }""")
    page.fill("#msg","它后来呢？")
    click(page,"send")
    page.wait_for_function("followups.length===2 && !thinking")
    assert "小船停在了码头。" in bubble.inner_text()
    assert page.evaluate("""() => followups.every(({messages,response_format}) =>
        response_format.type==='json_object' &&
        messages.at(-3).content==='讲个故事' &&
        JSON.parse(messages.at(-2).content).zh==='小船跟着星光回到了港口。' &&
        messages.at(-1).content==='它后来呢？')""")
    page.fill("#msg","还有呢？")
    click(page,"send")
    page.wait_for_function("followups.length===4 && !thinking")
    assert page.input_value("#msg") == "还有呢？"
    assert "再试一次" in page.locator(".askDock small").inner_text()
    assert "小船停在了码头。" in bubble.inner_text()
    page.evaluate("""() => {window.fetch=(_,opt)=>new Promise((resolve,reject)=>{
        opt.signal.addEventListener('abort',()=>{window.cancelled=true;reject(Error('aborted'))})
    })}""")
    page.fill("#msg","再简单一点")
    click(page, "send")
    click(page, "returnTeacher")
    assert page.evaluate("window.cancelled && scene==='school' && board.current===0 && !thinking")
    click(page, "right:0")
    assert page.evaluate("board.picked.length===1")
    assert not errors, errors
    page.close()
    print("PASS ask teacher from map, cinema and puzzle, adaptive prompt, bilingual TTS and cancellation", flush=True)


def upgrade_credentials(browser):
    page = browser.new_page()
    page.context.set_offline(True)
    page.goto(GAME)
    page.wait_for_selector("[data-a=begin]")
    page.evaluate("""async () => {
        db.close();
        await new Promise(resolve=>indexedDB.deleteDatabase('CloudIslandClub').onsuccess=resolve);
        await new Promise(resolve=>{
          const req=indexedDB.open('CloudIslandClub',2);
          req.onupgradeneeded=()=>{
            req.result.createObjectStore('player').put({...defaults(),unit:5,unitLock:false,aiService:'sg'},'v1');
            const messages=req.result.createObjectStore('teacherMessages',{autoIncrement:true});
            messages.createIndex('session','session');
            messages.add({session:'old',text:'hello'});
          };
          req.onsuccess=()=>{req.result.close();resolve()};
        });
    }""")
    page.reload()
    page.wait_for_selector("[data-a=begin]")
    assert page.evaluate("db.version===3 && data.unit===5 && aiService==='cn' && !aiKey")
    assert page.evaluate("""new Promise(resolve=>{
        db.transaction('teacherMessages').objectStore('teacherMessages').get(1).onsuccess=e=>
          resolve(e.target.result.text==='hello');
    })""")
    page.close()
    print("PASS existing progress and transcripts preserved during credentials upgrade", flush=True)


def teacher_history(browser):
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    page.context.set_offline(True)
    page.set_default_timeout(5000)
    page.goto(GAME)
    page.wait_for_selector("[data-a=begin]")
    # Recreate a version-one player in this isolated context.
    page.evaluate("""async () => {
        db.close();
        await new Promise(resolve=>indexedDB.deleteDatabase('CloudIslandClub').onsuccess=resolve);
        await new Promise(resolve=>{
          const req=indexedDB.open('CloudIslandClub',1);
          req.onupgradeneeded=()=>req.result.createObjectStore('player').put({...defaults(),unit:2,unitLock:false,auto:false},'v1');
          req.onsuccess=()=>{req.result.close();resolve()};
        });
    }""")
    page.reload()
    page.wait_for_selector("[data-a=begin]")
    assert page.evaluate("data.unit===2 && db.version===3")
    click(page, "chat")
    page.evaluate("async()=>{for(let i=1;i<=12;i++)await sendChat(i+'+1')}")
    click(page, "returnTeacher")
    click(page, "chat")
    click(page,"typeChat")
    page.fill("#msg", "讲个故事")
    click(page, "send")
    page.reload()
    page.wait_for_selector("[data-a=begin]")
    click(page, "setup")
    click(page, "tab:4")
    assert page.locator("#parentGate").is_visible()
    assert not page.locator(".historySession").count()
    page.fill("#gateAnswer", str(page.evaluate("parentProduct")))
    click(page, "unlock")
    page.wait_for_function("document.querySelectorAll('.historySession').length===2")
    sessions = page.locator(".historySession")
    assert sessions.nth(1).locator("p").count() == 25
    assert "讲个故事" in sessions.first.text_content()
    sessions.first.locator("summary").click()
    page.on("dialog", lambda dialog: dialog.accept())
    click(page, "deleteHistory:0")
    page.wait_for_function("document.querySelectorAll('.historySession').length===1")
    assert "讲个故事" not in page.locator("#teacherHistory").text_content()
    click(page, "clearHistory")
    page.wait_for_function("document.querySelector('#teacherHistory').textContent.includes('还没有')")
    assert page.evaluate("data.unit===2")
    page.close()
    print("PASS history upgrade, long transcript, parent gate, reload and deletion", flush=True)


def feedback_and_audio(browser):
    """Listen before choosing, jump sections and stop a simulated recorder."""
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.context.set_offline(True)
    page.goto(GAME)
    page.wait_for_selector("[data-a=begin]")
    page.set_default_timeout(6000)
    page.evaluate("""() => {
        data.unitLock=false;data.rate=.7;
        data.auto=false;
    }""")
    click(page, "album:0")
    click(page, "schoolStudy:0:1")
    assert page.is_disabled("#phase2")
    page.evaluate("act('phase:2');act('teachMove');act('teachSkip')")
    assert page.evaluate("lecture.phase===0 && !lecture.playing && lecture.required")
    advance_captions(page,2,1)
    click(page, "teachExit")
    page.reload()
    page.wait_for_selector("[data-a=begin]")
    click(page, "begin")
    assert page.evaluate("lecture.p===1 && lecture.phase===2 && lecture.index===1")
    assert not page.locator("[data-a=teachSkip]").count()
    finish_silent_intro(page)
    assert page.evaluate("board.game.type==='read'")
    click(page, "showClue")
    assert page.evaluate("audioObj.playbackRate < .7")
    while page.evaluate("!correct"):
        page.evaluate("act('pick:'+board.options.indexOf(board.model))")
        page.wait_for_function("!board.rewarding")
    click(page, "schoolNext")
    click(page, "hearScene")
    assert page.evaluate("audioObj.getAttribute('src')===actorFiles.Lolo[board.voice]")
    click(page, "previewAnswer:1")
    assert page.evaluate("audioObj.getAttribute('src')===actorFiles.Sunny[board.options[1]] && !correct && !board.turn")
    click(page, "map")
    page.evaluate("""() => {
        data.auto=true;
        for(const type of ['hunt','mole','trail','read']){
            const u=schoolUnits.find(u=>u.steps.some(s=>s.game.type===type));
            data.unit=schoolUnits.indexOf(u);
            const {p,g}=u.steps.find(s=>s.game.type===type);
            run={p,g}; yearProgress().seen=15; schoolView();
            if(type==='mole' && ($('.visitor .mole') || !$('.visitor em')))throw Error('burrow');
            if(!$('#activity').textContent.includes('听听看'))throw Error(type);
            act('sound');
            if($('#activity').textContent.includes('听听看'))throw Error('muted '+type);
            act('sound');
        }
        data.unit=0; data.auto=false; micAllowed=true;run={p:0,g:2};schoolView();
        window.MediaRecorder=class{
            start(){this.state='recording'}
            stop(){this.state='inactive';this.onstop()}
        };
        Object.defineProperty(navigator,'mediaDevices',{value:{
            getUserMedia:async()=>({getTracks:()=>[{stop(){window.mockStopped=true}}]})
        }});
    }""")
    click(page, "record")
    page.wait_for_function("recording")
    assert page.evaluate("""['self','schoolSlow','schoolModel'].every(k=>
        document.querySelector('[data-a='+k+']').disabled) && $('#heard').textContent.includes('说完了')""")
    click(page, "record")
    assert page.evaluate("!recording && !decoding && window.mockStopped && $('.self').disabled")
    page.evaluate("handleVoice(['wrong']);handleVoice(['wrong'])")
    assert page.locator(".encourage").is_visible()
    click(page, "self")
    click(page, "map")
    click(page, "setup")
    click(page, "save")
    assert page.evaluate("micAllowed")
    click(page, "festivals")
    click(page, "revision:1")
    assert page.is_disabled("#phase3")
    finish_silent_intro(page)
    assert page.evaluate("revision===1 && unitAt().id==='revision-2'")
    click(page, "map")
    page.evaluate("data.unit=0;run={p:2,g:2};schoolView()")
    click(page, "sing")
    page.wait_for_selector(".lyrics .lit")
    page.evaluate("board.beatAt=performance.now();act('clap')")
    assert page.evaluate("board.claps===1 && !!songTimer && !!$('.clapNote')")
    click(page, "review")
    assert page.evaluate("!songTimer")
    click(page, "teachExit")
    click(page, "map")
    assert not errors, errors
    page.close()
    print("PASS bookmarks, scene and choice audio, mute, simulated mic, song cleanup and revision", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True,
                                     args=["--autoplay-policy=document-user-activation-required"])
        restricted_playback(browser)
        browser.close()
        browser = pw.chromium.launch(channel="chrome", headless=True,
                                     args=["--autoplay-policy=no-user-gesture-required"])
        mobile_screen(browser)
        first_lesson_controls(browser)
        wish_tree(browser)
        unit_reporting(browser)
        trial_feedback(browser)
        ask_teacher(browser)
        burrow_game(browser)
        learning_support(browser)
        teacher_history(browser)
        upgrade_credentials(browser)
        feedback_and_audio(browser)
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
            unit_challenge(tab)
            assert not errors, errors
            tab.close()
            print(f"PASS offline classroom at {w}x{h}", flush=True)
        browser.close()
