"""Preload checks using the real loopback launcher, Chrome and local media only."""
from collections import Counter
from threading import Thread
from classroom_browser import start_game, sync_playwright


class Handler(start_game.Handler):
    requests = Counter()

    def do_GET(self):
        self.requests[self.path] += 1
        super().do_GET()


# Keep the real fetch, body, decoder and HTTP cache. Delay responses to expose races.
INSTRUMENT = """
window.net=new EventTarget();
Object.assign(net,{effectiveType:'4g',downlink:10,saveData:false});
Object.defineProperty(navigator,'connection',{value:net});
window.seen=[];window.active=window.maximum=0;
window.delay=80;
const request=window.fetch.bind(window);
window.fetch=async (url,options)=>{
  seen.push(url);window.lastSignal=options.signal;
  maximum=Math.max(maximum,++active);
  try{
    if(window.failOnce){window.failOnce=false;throw new Error('simulated network failure')}
    const result=await request(url,options);
    await new Promise(resolve=>setTimeout(resolve,delay));
    if(options.signal.aborted)throw new DOMException('cancelled','AbortError');
    return result;
  }finally{active--}
};
window.introFor=i=>courseClip(schoolUnits[i].parts[0].note,hosts[i].role);
"""


def check(browser, base):
    errors = []
    page = browser.new_page()
    page.set_default_timeout(8000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(INSTRUMENT)
    page.goto(base)
    wait = page.wait_for_function
    ev = page.evaluate
    wait("document.querySelector('#unitDock [data-a=begin]')")
    assert not ev("seen.length")
    wait("seen.length >= 6 && active===0")
    assert ev("""seen.includes(introFor(0)) && !seen.includes(introFor(1)) &&
        new Set(seen).size===seen.length && maximum<=3 &&
        seen.every(s=>s.startsWith('./audio/'))""")
    note = ev("introFor(0)")[1:]
    assert Handler.requests[note] == 1
    assert ev("performance.getEntriesByType('resource').some(e=>e.name.endsWith(img.site0.slice(2)))")
    assert not ev("performance.getEntriesByType('resource').some(e=>e.name.endsWith(img.site1.slice(2)))")
    page.reload()
    wait("seen.length >= 6 && !active")
    assert Handler.requests[note] == 1, 'reload missed the versioned browser cache'
    # Even without a connection the first narration must really decode and play.
    page.context.set_offline(True)
    page.click('[data-a="begin"]')
    wait("audioObj?.src.startsWith('blob:') && audioObj.currentTime>0.05")
    assert ev("audioObj.asset===introFor(0)")
    ev("act('teachExit')")
    page.context.set_offline(False)
    ev("data.unitLock=false;delay=320;selectUnit(1);selectUnit(2)")
    wait("seen.includes(introFor(2))")
    ev("act('begin')")
    wait("audioObj?.src.startsWith('blob:') && audioObj.currentTime>0.05")
    assert ev("!seen.includes(introFor(1)) && audioObj.asset===introFor(2)")
    assert Handler.requests[ev("introFor(2)")[1:]] == 1
    ev("act('teachExit');delay=10;selectUnit(3);failOnce=true")
    wait("seen.includes(introFor(3)) && !active")
    ev("act('begin')")
    wait("audioObj?.currentTime>0.05")
    assert ev("audioObj.getAttribute('src')===introFor(3)")
    ev("act('teachExit');selectUnit(0)")
    wait("!radio.paused && radio.duration>20")
    assert not ev("seen.some(s=>s.startsWith('./music/'))")
    ev("radio.currentTime=islandSongs[songIndex].seconds-16")
    wait("seen.some(s=>s.startsWith('./music/')) && !active")
    target = ev("nextSongUrl()")
    assert ev("seen.filter(s=>s.startsWith('./music/'))") == [target]
    ev("radio.currentTime=islandSongs[songIndex].seconds-0.2")
    wait("radio.src.startsWith('blob:') && radio.currentTime>0.05")
    assert ev("radio.asset") == target
    assert Handler.requests[target[1:]] == 1
    assert not errors, errors
    page.close()
    print("PASS map, reload, offline narration, rapid selection, in-flight join, fallback and shuffle")


def connections(browser, base):
    page = browser.new_page()
    page.add_init_script(INSTRUMENT + 'net.saveData=true;')
    page.goto(base)
    page.wait_for_selector('[data-a="begin"]')
    page.wait_for_timeout(1150)
    assert not page.evaluate("seen.length")
    page.evaluate("net.saveData=false;net.effectiveType='3g';net.dispatchEvent(new Event('change'))")
    page.wait_for_function("seen.length && !active")
    assert page.evaluate("maximum===1 && seen.length<=6")
    page.evaluate("""data.unitLock=false;net.effectiveType='4g';selectUnit(4);delay=300;
        net.dispatchEvent(new Event('change'))""")
    page.wait_for_function("seen.includes(introFor(4))")
    page.evaluate("""Object.defineProperty(document,'hidden',{configurable:true,value:true});
        document.dispatchEvent(new Event('visibilitychange'))""")
    page.wait_for_function("!active")
    assert page.evaluate("lastSignal.aborted")
    page.evaluate("""data.sound=false;seen=[];delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'))""")
    page.wait_for_timeout(700)
    assert not page.evaluate("seen.length")
    page.close()
    print("PASS reduced data, weak connection, background cancellation and mute")


if __name__ == "__main__":
    with start_game.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as pw:
        server.authority = f"127.0.0.1:{server.server_port}"
        Thread(target=server.serve_forever, daemon=True).start()
        chrome = pw.chromium.launch(channel="chrome", headless=True,
                                    args=["--autoplay-policy=no-user-gesture-required"])
        url = f"http://{server.authority}/"
        try:
            check(chrome, url)
            connections(chrome, url)
        finally:
            chrome.close()
            server.shutdown()
