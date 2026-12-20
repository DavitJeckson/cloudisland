"""Offline checks for answer playback and parent-managed device transfers."""
import json
from classroom_browser import GAME, click, sync_playwright


def check_teacher_bridges(page):
    page.goto(GAME)
    page.wait_for_selector("#atlas")
    assert page.evaluate("""() => {
      const speak=speakQueue;
      let count=0;
      try {
        data.unitLock=false;
        for(const [i,u] of allCourses.entries()){
          const host=i<12?i:(i-12)*3+2;
          const teacher=hosts[host].role;
          data.unit=host;
          revision=i<12?-1:i-12;
          yearProgress().seen=(1<<u.parts.length)-1;
          for(const {p,g,game} of u.steps.filter(s=>s.game.type==='quiz')){
            run={p,g};
            let cast;
            speakQueue=(lines,slow,hooks)=>{
              if(lines.includes('可以说'))cast=lines.map((text,j)=>courseClip(text,hooks.role(j)));
            };
            schoolView();
            const clue=board.voice,answer=board.model;
            act('pick:'+board.options.indexOf(answer));
            if(!cast||cast[1]!==actorFiles[teacher][clue]||
               cast[2]!==actorFiles[teacher]['可以说']||cast[3]!==actorFiles.Sunny[answer])return false;
            count++;
          }
        }
        return count===allCourses.reduce((n,u)=>n+u.steps.filter(s=>s.game.type==='quiz').length,0);
      } finally {speakQueue=speak;map()}
    }""")
    print('PASS teacher-specific audio for all units and reviews')


def check_feedback(page):
    page.goto(GAME)
    page.wait_for_selector("#atlas")
    page.evaluate("""() => {
      window.clips=[];
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        if(scene==='school'){
          const record={src:this.getAttribute('src'),turn:board.turn,locked:board.rewarding};
          clips.push(record);
          this.addEventListener('ended',()=>record.end=[board.turn,board.rewarding],{once:true});
        }
        return play.call(this);
      };
      data.tutorials={quiz:3,challenge:3,build:3};
      data.rate=.7; yearProgress().seen=15;
      window.practice=kind=>{
        const {p,g}=unitAt().steps.find(({game:t})=>kind==='challenge'?t.check:t.type===kind&&!t.check);
        run={p,g};schoolView();clips.length=0;
      };
      practice('quiz');
      window.expected=[courseClip('Super!'),courseClip(board.voice),courseClip('可以说',hosts[sel].role),courseClip(board.model,'Sunny')];
      window.choose=()=>act('pick:'+board.options.indexOf(board.model));
      choose();
    }""")
    assert page.evaluate("board.rewarding && board.turn===0 && $('.answerRecap strong').textContent===board.model")
    page.wait_for_function("clips.length>=5",timeout=20000)
    assert page.evaluate("""clips.slice(0,4).every((c,i)=>c.src===expected[i]&&c.turn===0&&c.locked&&c.end[0]===0&&c.end[1])
        && clips[4].turn===1 && clips[4].src===courseClip(board.voice) && !clips[4].locked""")
    page.evaluate("""() => {
        practice('challenge');
        board.rounds=board.rounds.slice(0,1);
        schoolVoice([board.model]);
    }""")
    assert page.evaluate("correct && board.rewarding && !$('.schoolWon') && !!$('.answerRecap')")
    page.wait_for_function("!board.rewarding",timeout=20000)
    assert page.evaluate("clips.length===4 && clips.every(c=>c.end[1]) && !!$('.schoolWon')")
    page.evaluate("practice('quiz');choose()")
    page.wait_for_function("clips.length===2")
    page.evaluate("displayLimit('daily')")
    assert page.evaluate("board.turn===0 && !!board.resumeFeedback && !audioObj")
    page.evaluate("displayLimit('')")
    page.wait_for_function("board.turn===1",timeout=20000)
    assert page.evaluate("clips[2].src===clips[1].src && clips[2].end[0]===0 && !board.rewarding")
    page.evaluate("practice('build');for(let i=0;i<board.tiles.length;i++)act('pick:'+i)")
    page.wait_for_function("audioObj && audioObj.getAttribute('src')===courseClip(board.model)",timeout=12000)
    assert page.evaluate("board.rewarding && $('[data-a=schoolNext]').disabled")
    page.evaluate("act('schoolNext');act('map')")
    assert page.evaluate("scene==='map' && !board.rewarding && !audioObj")
    page.evaluate("""() => {
      practice('quiz');
      HTMLMediaElement.prototype.play=()=>Promise.reject(Error('unavailable'));
      choose();
    }""")
    page.wait_for_function("!board.rewarding && board.turn===1")
    page.evaluate("data.sound=false;choose()")
    page.wait_for_function("!board.rewarding && board.turn===2")
    print("PASS real offline feedback, last challenge, train, navigation, failed playback and mute")


def open_transfer(page):
    click(page, "setup")
    click(page, "tab:6")
    assert page.locator("#parentGate").is_visible() and not page.locator("[data-a=backup]").is_visible()
    page.fill("#gateAnswer",str(page.evaluate("parentProduct")))
    click(page, "unlock")
    assert page.locator("[data-a=backup]").is_visible()


def check_transfer(src, dst):
    for page in (src,dst):
        page.goto(GAME)
        page.wait_for_selector("#atlas")
    src.evaluate("""() => {
      const a=newStudy(),word=unitAt().parts[0].words[0][0];
      a.voice.push({text:word,top:2,alternate:0,miss:1,self:0});
      a.report={serial:0,at:Date.now(),overview:'练习问候',speaking:'样本有限',
        practice:[{task:'语音匹配',text:word,how:'跟读问候语'}]};
      data.learning[unitAt().id]=a;
      Object.assign(yearProgress(),{marks:[[1,2],null,null,null],stars:1,counts:[1,0,0,0],pos:1});
      Object.assign(data,{musicVolume:32,rate:.7,hints:false,unitLock:false,autoReport:false,
        unit:2,tutorials:{match:2},wish:{text:'一起去看海',granted:false},
        llm:{enabled:true,url:'https://example.org/v1/chat',model:'sample',key:'private-custom-key'}});
      keys.llm='private-custom-key';aiService='deepseek';aiKey='private-preset-key';
      data.chatLog='private-utterance';data.recording='private-recording';
      saveTimeFields({screen:17,daily:54});map();
    }""")
    open_transfer(src)
    with src.expect_download() as downloaded:
        click(src,'backup')
    payload=downloaded.value.path().read_bytes()
    backup=json.loads(payload)
    assert b'private-' not in payload and backup['app']=='CloudIsland-v2'
    assert backup['time']==dict(screen=17,daily=54)
    dst.evaluate("""() => {
      data.llm={enabled:false,url:'https://example.net',model:'old'};
      keys.llm='local-only';save();
      tickLimits(false,s=>{s.used=23456;s.extra=20});
    }""")
    open_transfer(dst)

    def upload(obj):
        dst.set_input_files('#import',dict(name='save.json',mimeType='application/json',buffer=json.dumps(obj).encode()))
    upload({**backup,'unit':800})
    dst.wait_for_function("$('#toasts').textContent.includes('无法导入')")
    assert not dst.locator('#confirmImport').count()
    upload(backup)
    dst.click('#cancelImport')
    assert dst.evaluate("data.unit===0 && data.musicVolume===75 && keys.llm==='local-only'")
    upload(backup)
    assert not dst.is_checked('#importServices')
    dst.click('#confirmImport')
    dst.wait_for_function("!pop.open && data.unit===2")
    assert dst.evaluate("!keys.llm && !aiKey")
    dst.reload()
    dst.wait_for_selector('#atlas')
    assert dst.evaluate("""data.year['1-1'].marks[0][1]===2 && data.year['1-1'].pos===1 &&
        data.learning['1-1'].voice[0].top===2 && data.learning['1-1'].report.overview==='练习问候' &&
        data.unit===2 && !data.unitLock && !data.autoReport && data.tutorials.match===2 &&
        data.musicVolume===32 && data.rate===.7 && !data.hints && data.wish.text==='一起去看海' &&
        !data.llm.enabled && data.llm.model==='sample' && aiService==='deepseek' &&
        limits.screen===17 && limits.daily===54 && limits.used===23456 && limits.extra===20""")
    open_transfer(dst)
    upload(backup)
    dst.check('#importServices')
    dst.click('#confirmImport')
    dst.wait_for_function("!pop.open && data.llm.enabled")
    open_transfer(dst)
    upload(dict(app='CloudIsland-v1',year=src.evaluate("newYear()")))
    dst.click('#confirmImport')
    dst.wait_for_function("!pop.open")
    assert dst.evaluate("data.year['1-1'].pos===0 && data.musicVolume===32 && !data.learning['1-1']")
    print("PASS two separate browsers, file download, parent lock, validation, cancellation, restore and legacy progress")


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--autoplay-policy=no-user-gesture-required'])
        pages=[browser.new_page(viewport={'width':1366,'height':768}) for _ in range(3)]
        errors=[]
        for p in pages:
            p.context.set_offline(True)
            p.set_default_timeout(8000)
            p.on('pageerror',lambda e:errors.append(str(e)))
        check_transfer(*pages[:2])
        check_teacher_bridges(pages[2])
        check_feedback(pages[2])
        assert not errors,errors
        browser.close()
