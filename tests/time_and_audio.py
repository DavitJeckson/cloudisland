"""Offline Chrome checks. Shift clock readings instead of waiting a full day."""
from classroom_browser import GAME, click, sync_playwright


def verify_parent(p, action):
    p.click(f'[data-limit="{action}"]')
    p.fill('#timeAnswer', '0')
    p.click('[data-limit=confirm]')
    assert p.locator('#timePanel small').inner_text()
    p.fill('#timeAnswer', str(p.evaluate("timeAnswer")))
    p.click('[data-limit=confirm]')


def test_map_idle(p):
    # Freeze only the wall clock, leaving DOM events, music and animation live.
    p.add_init_script("""window.mapNow=new Date().setHours(12,0,0,0);
        Date.now=()=>window.mapNow;
        window.advanceMap=ms=>{mapNow+=ms;tickLimits();return limits.continuous}""")
    p.goto(GAME)
    p.wait_for_selector('#atlas')
    p.evaluate("tickLimits(false,s=>{s.used=12345;s.continuous=60000})")
    assert p.evaluate("advanceMap(29999)")==89999
    assert p.evaluate("advanceMap(1)")==90000
    assert p.evaluate("advanceMap(269999)")==90000
    p.mouse.move(100,300)
    assert p.evaluate("advanceMap(1000)")==91000
    assert p.evaluate("advanceMap(48000)")==120000
    assert p.evaluate("advanceMap(251000)")==0
    assert p.evaluate("advanceMap(20000)")==0
    p.keyboard.press('ArrowRight')
    assert p.evaluate("advanceMap(1500)")==1500
    # A first interaction after a delayed timer must still reset at five minutes.
    p.evaluate("mapNow+=300000")
    p.mouse.click(10,300)
    assert p.evaluate("advanceMap(1500)")==1500
    assert p.evaluate("limits.used===12345 && !timeLocked()")
    # The map's idle exception must not extend to the classroom.
    click(p,'begin')
    assert p.evaluate("!!lecture")
    p.evaluate("tickLimits()")
    assert p.evaluate("advanceMap(45000)")==46500
    assert p.evaluate("limits.used===57345")
    print('PASS map idle cutoff, five-minute reset, input resume and independent learning time')


def test_limits(p):
    p.goto(GAME)
    p.wait_for_selector('#atlas')
    assert p.evaluate("limits.screen===20 && limits.daily===90 && !limits.used")
    click(p,'setup')
    click(p,'tab:5')
    assert p.is_visible('#parentGate')
    p.fill('#gateAnswer',str(p.evaluate('parentProduct')))
    click(p,'unlock')
    p.fill('[name=screenLimit]','18')
    p.fill('[name=dailyLimit]','80')
    click(p,'save')
    p.reload()
    p.wait_for_selector('#atlas')
    assert p.evaluate("limits.screen===18 && limits.daily===80")
    p.evaluate("tickLimits(false,s=>s.continuous=17*minute)")
    assert p.evaluate("!limits.used && !timeLocked()")
    click(p,'begin')
    p.evaluate("tickLimits(false,s=>s.continuous=18*minute)")
    assert p.evaluate("""limitMode==='rest' && shield.open && lecture && !lecture.playing &&
      radio.paused && audioObj.getAttribute('src')===speechFiles[gameTips.rest]""")
    p.wait_for_function('!radio.paused && !restSpeaking',timeout=8000)
    p.keyboard.press('Escape')
    assert p.evaluate("shield.open && !!lecture")
    until=p.evaluate('limits.until')
    p.reload()
    p.wait_for_selector('.timeShield[open]')
    assert p.evaluate('limits.until')==until
    assert p.is_disabled('[data-limit=resume]')
    verify_parent(p,'settings')
    p.fill('#timePanel [name=screenLimit]','20')
    p.click('[data-limit=save]')
    assert p.evaluate("limits.screen===20 && timeLocked()")
    p.evaluate("act('begin');tickLimits(false,(s,now)=>s.until=now+179000)")
    assert p.evaluate("scene==='map' && !lecture")
    verify_parent(p,'resume')
    assert p.evaluate("!shield.open && limits.continuous<2000 && !limits.until")
    # Test the unassisted five-minute return and the idle cutoff.
    p.evaluate("tickLimits(false,s=>s.continuous=20*minute)")
    assert p.evaluate("limitMode==='rest'")
    p.evaluate("tickLimits(false,(s,now)=>s.until=now-1)")
    assert p.evaluate("!shield.open && !timeLocked()")
    p.evaluate("""() => {
      data.sound=false;act('begin');act('teachSkip');
      lastInput=Date.now()-61000;tickLimits();
    }""")
    used=p.evaluate('limits.used')
    p.wait_for_timeout(1100)
    assert p.evaluate('limits.used')==used
    p.mouse.move(440,450)
    p.wait_for_function("n=>limits.used>n",arg=used)
    p.evaluate("tickLimits(false,s=>s.used=80*minute)")
    p.reload()
    p.wait_for_selector('[data-limit=extend]')
    assert p.evaluate("limitMode==='daily' && !limits.extra")
    for i in [1,2]:
        verify_parent(p,'extend')
        assert p.evaluate("!shield.open && timeAnswer===0")
        assert p.evaluate('limits.extra')==i*20
        p.evaluate("tickLimits(false,s=>s.used=(s.daily+s.extra)*minute)")
        assert p.evaluate("limitMode==='daily'")
    p.evaluate("tickLimits(false,s=>s.day-=24*60*minute)")
    assert p.evaluate("!timeLocked() && !limits.used && !limits.extra")
    print('PASS time settings, idle, rest, reload, deadline, parent verification, extensions and midnight')


def test_music_volume(p):
    p.goto(GAME)
    p.wait_for_function("radio && !radio.paused && radio.currentTime>0")
    assert p.evaluate("radio.volume===.75 && migrate({music:true}).musicVolume===75")
    click(p,'setup')
    volume=p.locator('#musicVolume')
    assert volume.input_value()=='75'
    volume.fill('34')
    assert p.locator('#musicPercent').inner_text()=='34%'
    assert p.evaluate("radio.volume===.34 && !radio.paused && data.musicVolume===75")
    click(p,'close')
    assert p.evaluate("radio.volume===.75")
    for w,h,level in [(390,844,0),(1920,1080,67)]:
        p.set_viewport_size(dict(width=w,height=h))
        click(p,'setup')
        assert p.evaluate("pop.scrollWidth===pop.clientWidth && $('#musicVolume').offsetWidth>65")
        volume.fill(str(level))
        click(p,'save')
        p.reload()
        p.wait_for_function("radio && radio.currentTime>0")
        assert p.evaluate("n=>data.musicVolume===n && radio.volume===n/100",arg=level)
    p.evaluate("""() => {
      window.beforeWish={audio:radio,src:radio.src,time:radio.currentTime,events:[]};
      for(const name of ['pause','loadstart','seeking'])
        radio.addEventListener(name,()=>beforeWish.events.push(name));
    }""")
    click(p,'wishTree')
    p.wait_for_function("radio.currentTime>beforeWish.time+.3")
    assert p.evaluate("beforeWish.audio===radio && beforeWish.src===radio.src && !beforeWish.events.length")
    previous=p.evaluate("songIndex")
    p.evaluate("radio.currentTime=radio.duration-.2")
    p.wait_for_function("i=>songIndex!==i && !radio.paused && radio.currentTime>0",arg=previous)
    assert p.evaluate("pop.open && radio.volume===.67")
    p.evaluate("beforeWish.events.length=0")
    click(p,'close')
    assert p.evaluate("!radio.paused && !beforeWish.events.length && beforeWish.audio===radio")
    print('PASS music preview, cancel, persistence, uninterrupted wish tree playback and track change')


def test_prompts(p):
    p.goto(GAME)
    p.wait_for_selector('#atlas')
    for i in range(1,4):
        p.evaluate("act('begin');if(lecture)act('teachSkip')")
        p.wait_for_function('n=>data.tutorials?.match===n',arg=i)
        assert p.evaluate("audioObj.getAttribute('src')===speechFiles[gameTips.match]")
        if i==1:
            p.wait_for_function('!audioObj',timeout=8500)
        click(p,'map')
    p.reload()
    p.wait_for_selector('#atlas')
    click(p,'begin')
    assert p.evaluate('!audioObj && data.tutorials.match===3')
    click(p,'left:0')
    click(p,'right:0')
    assert p.evaluate("""board.rewarding && $('#schoolFeedback').textContent.includes('太棒') &&
        audioObj.getAttribute('src')===courseClip('Super!')""")
    p.evaluate("act('left:2');act('right:2')")
    assert p.evaluate("board.picked.length===1")
    p.wait_for_function("!board.rewarding")
    p.evaluate("run={p:0,g:2};schoolView()")
    p.wait_for_function("data.tutorials.speak===1")
    for i in range(3):
        assert p.is_disabled('[data-a=self]')
        p.evaluate("act('self');schoolVoice(['wrong'])")
        assert not p.evaluate('correct')
    assert p.is_enabled('[data-a=self]')
    click(p,'self')
    assert p.evaluate("correct && board.rewarding")
    print('PASS three spoken tutorials per type, saved counts, answer pause and three-attempt self reading')


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--autoplay-policy=no-user-gesture-required'])
        for check in [test_map_idle,test_limits,test_music_volume,test_prompts]:
            page=browser.new_page(viewport={'width':1366,'height':768})
            page.set_default_timeout(6000)
            page.context.set_offline(True)
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            check(page)
            assert not errors,errors
            page.close()
        browser.close()
