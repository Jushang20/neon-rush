/* Neon Rush: prototype controls, lane lock and scoring, with a finite escape run. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas=$('game'), overlay=$('overlay'), screen=$('screen'), feedback=$('feedback');
  const primary=$('primary'), pauseButton=$('pause'), soundButton=$('sound');
  const moves=[...document.querySelectorAll('[data-move]')];
  const pips=[...$('health').children], track=$('progress').parentElement;
  const routeCells=[...document.querySelectorAll('#routes > div')];
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GOAL=60, LANES=3, JUMP_DURATION=1.02, SLIDE_DURATION=1.02, ROLL_DURATION=.72, ROLL_COOLDOWN=2.15;
  const NOW_WINDOW=.50;
  const districts=[
    {name:'SIGNAL ROW',warning:2.35,gap:1.55,speed:2.4},
    {name:'ARCADE WARD',warning:1.85,gap:1.18,speed:2.9},
    {name:'EXIT GATE',warning:1.45,gap:.98,speed:3.4}
  ];
  const HAZARDS=[
    {type:'low',label:'Low barrier',move:'jump'}, {type:'high',label:'Overhead laser',move:'slide'},
    {type:'debris',label:'Falling debris',move:'roll'}, {type:'surge',label:'Road surge',move:'roll'}
  ];
  const laneNames=['LEFT','CENTER','RIGHT'];
  const titleMarkup=$('headline').innerHTML;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const pad=n=>String(n).padStart(2,'0');
  const clock=s=>pad(Math.floor(s/60))+':'+pad(Math.floor(s)%60);
  const digits=n=>String(n).padStart(5,'0');
  const setText=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
  function load(key,fallback){try{return localStorage.getItem(key)??fallback;}catch{return fallback;}}
  function save(key,value){try{localStorage.setItem(key,value);}catch{/* Storage is optional. */}}
  let best=Math.max(0,Number(load('neonRushBest',0))||0);
  let soundOn=load('neonRushSound','on')==='on';
  let state='title',elapsed=0,bonusScore=0,health=3,lane=1,laneDwell=0;
  let attackWait=1.2,attack=null,hazardSerial=0,district=0,roadScroll=0;
  let dodgeStreak=0,lastDepartedLane=null,lastHitBuilding=false;
  let jumpTime=0,slideTime=0,rollTime=0,rollCooldown=0;
  let hitFlash=0,toastTimer=0,particles=[],lastTime=null,frameId=null;
  let audio=null,master=null;

  // Each cue is synthesized locally. Audio starts after a player gesture.
  function unlockAudio(){
    if(!soundOn)return;
    try{
      if(!audio){
        const AudioCtor=window.AudioContext||window.webkitAudioContext;
        if(!AudioCtor)return;
        audio=new AudioCtor();master=audio.createGain();master.gain.value=.12;master.connect(audio.destination);
      }
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{/* The full game is playable without an audio device. */}
  }
  function tone(from,to,duration,wave='triangle',delay=0){
    if(!soundOn || !audio || !master)return;
    const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();
    o.type=wave;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+duration);
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.45,t+.008);
    g.gain.exponentialRampToValueAtTime(.001,t+duration);
    o.connect(g);g.connect(master);o.onended=()=>{o.disconnect();g.disconnect();};
    o.start(t);o.stop(t+duration+.01);
  }
  function sound(event){
    switch(event){
      case 'jump':tone(230,720,.15);break;
      case 'slide':tone(330,105,.13,'sawtooth');break;
      case 'roll':tone(380,145,.17,'triangle');tone(190,480,.08,'sine',.08);break;
      case 'build':tone(105,220,.16,'sawtooth');break;
      case 'lane':tone(180,275,.055,'sine');break;
      case 'lock':tone(340,340,.075,'square');tone(440,440,.075,'square',.1);break;
      case 'now':tone(710,710,.07,'square');break;
      case 'dodge':tone(395,580,.13);break;
      case 'counter':tone(490,660,.09);tone(740,980,.14,'triangle',.09);break;
      case 'hit':tone(140,43,.24,'sawtooth');break;
      case 'victory':[440,554,659,880].forEach((f,i)=>tone(f,f,.17,'triangle',i*.12));break;
      case 'gameover':tone(240,140,.18);tone(135,55,.32,'sawtooth',.17);break;
    }
  }
  function toggleSound(){
    soundOn=!soundOn;save('neonRushSound',soundOn?'on':'off');
    if(master)master.gain.value=soundOn?.12:0;
    if(soundOn){unlockAudio();tone(480,680,.10);}
    syncHUD();
  }
  const totalScore=()=>Math.floor(elapsed*10+.000001)+bonusScore;
  function notify(message,duration=.85,damage=false){
    feedback.textContent=message; feedback.classList.toggle('damage',damage);toastTimer=duration;
  }
  function burst(x,color,count){
    if(reduced)return;
    for(let i=0;i<count;i++){
      const life=.22+Math.random()*.23;
      particles.push({x:x+(Math.random()-.5)*12,y:CityArt.ground-3,vx:(Math.random()-.5)*66,
        vy:-10-Math.random()*33,life,max:life,color});
    }
  }
  function resetGame(){
    elapsed=0;bonusScore=0;health=3;lane=1;laneDwell=0;attackWait=1.2;attack=null;hazardSerial=0;
    dodgeStreak=0;lastDepartedLane=null;lastHitBuilding=false;
    district=0;roadScroll=0;jumpTime=0;slideTime=0;rollTime=0;rollCooldown=0;hitFlash=0;particles=[];
    notify('');unlockAudio();setState('playing');
  }
  function laneChange(dir){
    if(state!=='playing')return;
    const next=clamp(lane+dir,0,LANES-1);
    if(next===lane)return;
    burst(CityArt.runnerX(lane),'#81f7de',6);
    lastDepartedLane=lane;lane=next;laneDwell=0;
    const site=attack && attack.phase!=='fade' && attack.sites.find(s=>s.lane===lane);
    if(site && site.activatedAt===null){
      site.activatedAt=attack.timer;
      sound('build');notify('TOWER RISING · '+laneNames[lane]+' LANE',.9,true);
    }else{sound('lane');}
    draw();
  }
  function performAction(kind){
    if(state!=='playing')return;
    if(kind==='roll' && rollCooldown>0){notify('ROLL RECHARGING',.65);return;}
    if(jumpTime>0 || slideTime>0 || rollTime>0)return;
    if(kind==='jump')jumpTime=JUMP_DURATION;
    if(kind==='slide')slideTime=SLIDE_DURATION;
    if(kind==='roll'){rollTime=ROLL_DURATION;rollCooldown=ROLL_COOLDOWN;}
    sound(kind);burst(CityArt.runnerX(lane),kind==='slide'?'#ff83ab':'#81f7de',5);draw();
  }
  function constructionSites(){
    // Always leave the locked lane available for its matching counter.
    if(hazardSerial===0)return [];
    const alternatives=[0,1,2].filter(n=>n!==lane);
    const lead=alternatives.includes(lastDepartedLane)?lastDepartedLane:alternatives[hazardSerial%2];
    let count=district>0 || hazardSerial%3===1 ? 1 : 0;
    if(district===2 && hazardSerial%2===0)count=2;
    count=Math.min(2,Math.max(count,dodgeStreak));
    return [lead,...alternatives.filter(n=>n!==lead)].slice(0,count)
      .map(n=>({lane:n,activatedAt:null}));
  }
  function beginAttack(){
    const hazard=HAZARDS[hazardSerial%HAZARDS.length];
    // A roll spent on the preceding impact gets back before this roll cue.
    const warning=hazard.move==='roll'
      ? Math.max(districts[district].warning,rollCooldown+NOW_WINDOW+.04)
      : districts[district].warning;
    // An unfinished warning must never be cut off by the escape deadline.
    if(GOAL-elapsed<warning+.12){attackWait=GOAL;return;}
    attack={...hazard,lane,sites:constructionSites(),phase:'warning',timer:warning,duration:warning};
    hazardSerial++;
    sound('lock');
  }
  function resolveStrike(){
    const changedLane=lane!==attack.lane;
    const correctAction=(attack.move==='jump' && jumpTime>0) ||
      (attack.move==='slide' && slideTime>0) || (attack.move==='roll' && rollTime>0);
    const hitBuilding=attack.sites.some(site=>site.lane===lane && site.activatedAt!==null);
    // Both the primary hazard and the approaching buildings share this impact.
    // Entering fade first makes one attack incapable of charging a second hit.
    attack.phase='fade';attack.timer=.28;
    if(!hitBuilding && (changedLane || correctAction)){
      dodgeStreak=changedLane?dodgeStreak+1:0;
      const bonus=changedLane?25:35;
      bonusScore+=bonus;sound(changedLane?'dodge':'counter');
      notify(changedLane?'CLEAN DODGE  +25':'PERFECT COUNTER  +35');
      burst(CityArt.runnerX(lane),'#83ffd7',12);
    }else{
      dodgeStreak=0;lastHitBuilding=hitBuilding;
      if(hitBuilding)bonusScore--;
      health--;hitFlash=.50;burst(CityArt.runnerX(lane),'#ff789b',14);
      if(health===0){finish('gameover');return;}
      sound('hit');notify(hitBuilding?'BUILDING HIT  −1 HP / −1 PT':'HIT  −1 INTEGRITY',1,true);
    }
  }
  function finish(next){
    best=Math.max(best,totalScore());save('neonRushBest',String(best));sound(next);
    setState(next);
  }
  function update(dt){
    elapsed=Math.min(GOAL,elapsed+dt);
    const nextDistrict=Math.min(2,Math.floor(elapsed/20));
    if(district!==nextDistrict){district=nextDistrict;notify('DISTRICT 0'+(district+1)+' · '+districts[district].name,1.2);}
    laneDwell+=dt;
    roadScroll=(roadScroll+dt*districts[district].speed)%12;
    hitFlash=Math.max(0,hitFlash-dt);toastTimer=Math.max(0,toastTimer-dt);
    if(!toastTimer && feedback.textContent)feedback.textContent='';
    jumpTime=Math.max(0,jumpTime-dt);slideTime=Math.max(0,slideTime-dt);
    rollTime=Math.max(0,rollTime-dt);rollCooldown=Math.max(0,rollCooldown-dt);
    if(!attack){
      // Staying put accelerates the next lock, never a warning already on-screen.
      attackWait-=dt*(laneDwell>1.45?1.35:laneDwell>.85?1.15:1);
      if(attackWait<=0)beginAttack();
    }else{
      attack.timer-=dt;
      if(attack.phase==='fade'){
        if(attack.timer<=0){attack=null;attackWait=districts[district].gap;}
      }else if(attack.timer<=0){resolveStrike();}
      else if(attack.phase==='warning' && attack.timer<=NOW_WINDOW){attack.phase='strike';sound('now');}
    }
    if(state!=='playing')return;
    for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}
    particles=particles.filter(p=>p.life>0);
    if(elapsed>=GOAL)finish('victory');
  }
  function syncHUD(){
    setText($('score'),digits(totalScore()));setText($('best'),digits(best));setText($('time'),clock(elapsed));
    $('progress').style.transform='scaleX('+(elapsed/GOAL)+')';
    track.setAttribute('aria-valuenow',Math.floor(elapsed));
    pips.forEach((p,i)=>p.classList.toggle('empty',i>=health));
    $('health').setAttribute('aria-label',health+' of 3 health');
    setText($('district'),'DISTRICT 0'+(district+1));setText($('district-name'),districts[district].name);
    setText($('roll-status'),rollCooldown>0?'ROLL RECHARGING · '+rollCooldown.toFixed(1)+'s':'ROLL READY');
    $('roll-status').classList.toggle('wait',rollCooldown>0);
    setText($('sound-label'),soundOn?'Sound on':'Sound off');soundButton.setAttribute('aria-pressed',soundOn);
    const alert=$('alert'), visible=state==='playing' && attack && attack.phase!=='fade';
    alert.hidden=!visible;
    if(visible){
      const now=attack.phase==='strike';
      alert.classList.toggle('now',now);
      setText($('alert-lane'),'LOCKED · '+laneNames[attack.lane]+' LANE');
      setText($('alert-name'),attack.label);
      const inTower=attack.sites.some(site=>site.lane===lane);
      let instruction=attack.move.toUpperCase()+(now?' NOW':'');
      if(attack.sites.length===2)instruction='STAY · '+instruction;
      if(lane!==attack.lane)instruction=inTower?'LEAVE TOWER LANE':'OPEN · HOLD LANE';
      setText($('alert-hint'),instruction+' · '+(Math.ceil(attack.timer*10)/10).toFixed(1)+'s');
      routeCells.forEach((cell,i)=>{
        const site=attack.sites.find(s=>s.lane===i);
        let label='OPEN';
        if(i===attack.lane)label=attack.move.toUpperCase();
        if(site)label=site.activatedAt===null?'SITE':'TOWER';
        setText(cell.lastElementChild,label);
        cell.dataset.kind=site?'site':i===attack.lane?'attack':'open';
        cell.setAttribute('aria-current',String(i===lane));
      });
      $('alert-bar').style.transform='scaleX('+Math.max(0,attack.timer/attack.duration)+')';
    }
    for(const button of moves){
      const kind=button.dataset.move;
      button.disabled=state!=='playing' || (kind==='left'&&lane===0) || (kind==='right'&&lane===2) || (kind==='roll'&&rollCooldown>0);
    }
  }
  function draw(){
    const jump=jumpTime>0?Math.sin((1-jumpTime/JUMP_DURATION)*Math.PI)*34:0;
    CityArt.render(canvas,{district,title:state==='title',scroll:roadScroll,attack,lane,jump,
      slideTime,rollTime,elapsed,hurt:hitFlash>0,reduced,particles,hitFlash});
    syncHUD();
  }
  function setState(next){
    if(frameId!==null){cancelAnimationFrame(frameId);frameId=null;}
    lastTime=null;state=next;screen.dataset.state=next;
    overlay.hidden=next==='playing';feedback.hidden=next!=='playing';
    pauseButton.disabled=next!=='playing' && next!=='paused';
    setText($('pause-label'),next==='paused'?'Resume':'Pause');
    setText($('link-status'),({title:'CITY LINK ONLINE',playing:'RUN IN PROGRESS',paused:'RUN PAUSED',victory:'EXIT REACHED',gameover:'SIGNAL LOST'})[next]);
    const end=next==='victory'||next==='gameover';
    $('results').hidden=!end;$('restart').hidden=next!=='paused';
    if(next!=='playing'){
      if(next==='title'){
        $('headline').innerHTML=titleMarkup;CityArt.logo($('logo'));
      } else {
        $('headline').textContent=({paused:'Paused',victory:'Victory',gameover:'Game over'})[next];
        $('kicker').textContent=({paused:'CITY LINK ON HOLD',victory:'EXIT GATE OPEN',gameover:'CONNECTION LOST'})[next];
        $('brief').textContent=({paused:'The timer and the city are on hold. Resume when you’re ready.',
          victory:'You survived all three districts and escaped the city grid.',
          gameover:lastHitBuilding?'You hit a building. Read the lane map before switching. If both exits show SITE, stay and counter.':'The city landed three hits. Take an OPEN lane, or time your counter with the NOW signal.'})[next];
        setText($('primary-label'),next==='paused'?'RESUME RUN':'PLAY AGAIN');
        if(end){$('final-score').textContent=digits(totalScore());$('final-time').textContent=elapsed.toFixed(1)+' s';}
        primary.focus({preventScroll:true});
      }
    }else{
      canvas.focus({preventScroll:true});frameId=requestAnimationFrame(frame);
    }
    draw();
  }
  function togglePause(){
    if(state==='playing')setState('paused');
    else if(state==='paused'){unlockAudio();setState('playing');}
  }
  function frame(t){
    frameId=null;
    if(state!=='playing')return;
    let remaining=lastTime===null?0:(t-lastTime)/1000;lastTime=t;
    // A long stall would skip the player's response window. Resume explicitly instead.
    if(remaining>.35){setState('paused');return;}
    while(remaining>0 && state==='playing'){
      const dt=Math.min(remaining,1/60);update(dt);remaining-=dt;
    }
    if(state==='playing'){draw();frameId=requestAnimationFrame(frame);}
  }
  function move(kind){
    if(kind==='left')laneChange(-1);else if(kind==='right')laneChange(1);else performAction(kind);
  }
  primary.addEventListener('click',()=>state==='paused'?togglePause():resetGame());
  $('restart').addEventListener('click',resetGame);
  pauseButton.addEventListener('click',togglePause);
  soundButton.addEventListener('click',()=>{toggleSound();if(state==='playing')canvas.focus({preventScroll:true});});
  moves.forEach(button=>{
    button.addEventListener('pointerdown',e=>{if(e.button===0){e.preventDefault();move(button.dataset.move);}});
    button.addEventListener('click',e=>{if(e.detail===0)move(button.dataset.move);});
  });
  const keyMoves={arrowleft:'left',a:'left',arrowright:'right',d:'right',arrowup:'jump',w:'jump',' ':'jump',arrowdown:'slide',s:'slide',shift:'roll',x:'roll'};
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    const k=e.key.toLowerCase();
    // Keep Enter and Space native on focused buttons and the field-guide disclosure.
    if((k==='enter'||k===' ')&&e.target.closest('button,summary')){
      if(e.repeat)e.preventDefault();
      return;
    }
    if(!(k in keyMoves) && !['p','escape','m','enter'].includes(k))return;
    e.preventDefault();if(e.repeat)return;
    if(k==='m'){toggleSound();return;}
    if(k==='p'||k==='escape'){togglePause();return;}
    if(state!=='playing'&&(k==='enter'||k===' ')){primary.click();return;}
    if(state==='playing' && keyMoves[k])move(keyMoves[k]);
  });
  window.addEventListener('blur',()=>{if(state==='playing')setState('paused');});
  document.addEventListener('visibilitychange',()=>{if(document.hidden && state==='playing')setState('paused');});
  setState('title');
})();
