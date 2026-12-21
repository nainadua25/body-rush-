(function(){
'use strict';
// PREMIUM ELF SPRITE
var ELF = new Image();
var elfReady = false;

var ELF_CW = 384;
var ELF_CH = 576;
var ELF_FOOT = 20;
var runPhase = 0;

ELF.onload = function() {
  elfReady = true;
  console.log('Premium elf loaded!');
};

ELF.onerror = function() {
  elfReady = false;
  console.error('Could not load elf.webp');
};

ELF.src = 'elf.webp';

var W=480,H=640,HOR=395,BOT=640,PZ=0.88,PS=PZ*PZ;
// Road geometry measured from bg_village.webp (480x640 game units):
// the cobbled road converges on (200,334) and is visible from y=395 (the bridge arch) down.
var ROAD_VX=200,ROAD_VY=334,ROAD_K=.83,ROAD_D=.082;
// ---------- route of painted scenes ----------
// Road measured in each painting (480x640 units): vanishing point (vx,vy), half-width slope k,
// centre drift d, and hor = where the road first becomes visible (objects appear there).
var SCENES=[
  {f:'bg/village.webp',vx:200,vy:334,k:.83,d:.082,hor:395},
  {f:'bg/street.webp', vx:222,vy:320,k:.9, d:0,   hor:345},
  {f:'bg/toys.webp',   vx:250,vy:280,k:.8, d:-.03,hor:310},
  {f:'bg/market.webp', vx:228,vy:240,k:.66,d:0,   hor:300},
  {f:'bg/church.webp', vx:228,vy:245,k:.66,d:0,   hor:300},
  {f:'bg/bridge.webp', vx:240,vy:230,k:.68,d:0,   hor:265},
  {f:'bg/lake.webp',   vx:218,vy:240,k:.55,d:0,   hor:290},
  {f:'bg/forest.webp', vx:240,vy:255,k:.87,d:0,   hor:285},
  {f:'bg/castle.webp', vx:235,vy:265,k:.85,d:0,   hor:290},
  {f:'bg/gate.webp',   vx:225,vy:270,k:1,  d:0,   hor:300}
];
SCENES.forEach(function(sc,i){sc.img=new Image();sc.ok=false;
  sc.img.onload=function(){sc.ok=true;if(i===0)ENV_READY=true};
  sc.img.onerror=function(){sc.ok=false;console.error('Scene failed to load: '+sc.f)};
  sc.img.src=sc.f});
var SEG_M=75;           // metres spent in each scene
var SCENE_FADE=.2;      // last 20% of a scene cross-fades into the next
var LANE_PX=125,SIZE_PX=125; // lane spacing and size unit at the runner's depth: same in every scene
function setRoad(a,b,t){ // blend road geometry of scenes a and b
  ROAD_VX=a.vx+(b.vx-a.vx)*t;ROAD_VY=a.vy+(b.vy-a.vy)*t;ROAD_K=a.k+(b.k-a.k)*t;ROAD_D=a.d+(b.d-a.d)*t;HOR=a.hor+(b.hor-a.hor)*t}
setRoad(SCENES[0],SCENES[0],0);
var ELF_CW = 384, ELF_CH = 576, ELF_FOOT = 20;
// PREMIUM CHRISTMAS BACKGROUND
var ENV_SCENE = new Image();
var ENV_READY = false;

ENV_SCENE.onload = function() {
  ENV_READY = true;
  console.log('Premium Christmas background loaded!');
};

ENV_SCENE.onerror = function() {
  ENV_READY = false;
  console.error('Premium background failed to load');
};

// Scenes load from bg/ (see SCENES above).

var $=function(id){return document.getElementById(id)};
var cv=$('cv'),ctx=cv.getContext('2d');ctx.setTransform(2,0,0,2,0,0);
var fx=$('fx'),fctx=fx.getContext('2d');fctx.setTransform(2,0,0,2,0,0);
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var FONT="'Mountains of Christmas','Brush Script MT',cursive", UI="'Nunito','Segoe UI',sans-serif";

/* ---------- state + storage ---------- */
var mode='key', state='menu', G=null, audio=null;
var settings={sfx:true,music:true,name:''};
try{var sv=JSON.parse(localStorage.getItem('bodyrush-xmas-settings')||'null');if(sv&&typeof sv==='object'){settings.sfx=sv.sfx!==false;settings.music=sv.music!==false;settings.name=String(sv.name||'').slice(0,14)}}catch(e){}
function saveSettings(){try{localStorage.setItem('bodyrush-xmas-settings',JSON.stringify(settings))}catch(e){}}
var mem=[];
function loadBoard(){try{var v=JSON.parse(localStorage.getItem('bodyrush-xmas')||'null');if(Array.isArray(v))return v}catch(e){}return mem}
function saveBoard(b){mem=b;try{localStorage.setItem('bodyrush-xmas',JSON.stringify(b))}catch(e){}}
function bestScore(){var b=loadBoard();return b.length?b[0].score:0}
function renderBoard(el,hl){
  var b=loadBoard();el.textContent='';
  if(!b.length){var li=document.createElement('li');li.className='empty';li.textContent='No scores yet. Be the first elf on the board.';el.appendChild(li);return}
  b.slice(0,5).forEach(function(r,i){var li=document.createElement('li');if(hl===r.id)li.className='me';
    var k=document.createElement('span');k.className='rk';k.textContent=i+1;
    var a=document.createElement('span');a.className='nm';a.textContent=r.name;
    var s=document.createElement('b');s.textContent=r.score;
    li.appendChild(k);li.appendChild(a);li.appendChild(s);el.appendChild(li)});
}
/* ---------- audio ---------- */
var sfxGain=null,musGain=null;
function ensureAudio(){
  try{
    if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();
      sfxGain=audio.createGain();sfxGain.connect(audio.destination);
      musGain=audio.createGain();musGain.gain.value=1;musGain.connect(audio.destination)}
    if(audio.state==='suspended')audio.resume();
  }catch(e){audio=null}
  return audio;
}
function tone(f,when,dur,type,vol,dest){
  var o=audio.createOscillator(),g=audio.createGain();
  o.type=type||'sine';o.frequency.value=f;
  g.gain.setValueAtTime(0,when);g.gain.linearRampToValueAtTime(vol,when+.012);g.gain.exponentialRampToValueAtTime(.0001,when+dur);
  o.connect(g);g.connect(dest);o.start(when);o.stop(when+dur+.02);
} 
function beep(f,d,type,vol){
  if(!settings.sfx||!audio)return;
  try{tone(f,audio.currentTime,d,type,vol||.05,sfxGain)}catch(e){}
}
function jingle(){beep(880,.12,'triangle');setTimeout(function(){beep(1175,.14,'triangle')},90)}
function fanfare(){[784,988,1175,1568].forEach(function(f,i){setTimeout(function(){beep(f,.22,'triangle',.06)},i*110)})}
// "Jingle Bells" (James Lord Pierpont, 1857, public domain) as a soft chiptune loop
var SONG=[[659,1],[659,1],[659,2],[659,1],[659,1],[659,2],[659,1],[784,1],[523,1.5],[587,.5],[659,4],
  [698,1],[698,1],[698,1.5],[698,.5],[698,1],[659,1],[659,1],[659,.5],[659,.5],[659,1],[587,1],[587,1],[659,1],[587,2],[784,2],
  [659,1],[659,1],[659,2],[659,1],[659,1],[659,2],[659,1],[784,1],[523,1.5],[587,.5],[659,4],
  [698,1],[698,1],[698,1.5],[698,.5],[698,1],[659,1],[659,1],[659,.5],[659,.5],[784,1],[784,1],[698,1],[587,1],[523,4]];
var BASS=[131,131,131,131,175,131,196,196,131,131,131,131,175,131,196,131];
var BEAT=.26,mus={playing:false,t:0,i:0,bt:0,bi:0};
function musicStart(){if(!audio||!settings.music||mus.playing)return;mus.playing=true;var n=audio.currentTime+.08;mus.t=n;mus.bt=n;mus.i=0;mus.bi=0}
function musicStop(){mus.playing=false}
function musicTick(){
  if(!mus.playing||!audio)return;
  var now=audio.currentTime,ahead=now+.3;
  if(mus.t<now-.1){mus.t=now+.05;mus.bt=now+.05}
  try{
    while(mus.t<ahead){var n=SONG[mus.i];tone(n[0],mus.t,n[1]*BEAT*.92,'triangle',.034,musGain);tone(n[0]*2,mus.t,Math.min(.12,n[1]*BEAT*.5),'sine',.008,musGain);mus.t+=n[1]*BEAT;mus.i=(mus.i+1)%SONG.length}
    while(mus.bt<ahead){var f=BASS[Math.floor(mus.bi/2)%16]*(mus.bi%2?1.5:1);
      tone(f,mus.bt,BEAT*1.7,'sine',.055,musGain);
      tone(6200,mus.bt+BEAT,.05,'square',.004,musGain); // sleigh-bell tick
      mus.bt+=2*BEAT;mus.bi=(mus.bi+1)%32}
  }catch(e){}
}
function buzz(ms){try{if(navigator.vibrate)navigator.vibrate(ms)}catch(e){}}

/* ---------- world helpers ---------- */
function sOf(z){return z*z}
function yAt(s){return HOR+(BOT-HOR)*s}
function roadC(y){return ROAD_VX+(y-ROAD_VY)*ROAD_D}     // road centre line at screen height y
function roadHW(y){return Math.max(4,(y-ROAD_VY)*ROAD_K)} // road half-width at screen height y
function persp(s){return roadHW(yAt(s))/roadHW(yAt(PS))} // 1 at the runner, smaller further away
function laneW(){return Math.min(LANE_PX,roadHW(yAt(PS))*.6)} // narrower lanes on narrow roads (lake causeway)
function xAt(l,s){var y=yAt(s);return roadC(y)+(l-1)*laneW()*persp(s)}
function uAt(s){return SIZE_PX*persp(s)}                 // size unit, scales with the painted road
var snow=[];for(var i=0;i<110;i++)snow.push({x:Math.random()*W,y:Math.random()*H,r:.8+Math.random()*2.4,v:18+Math.random()*55,d:Math.random()*6});
function propKind(){var r=Math.random();return r<.48?'tree':r<.76?'lamp':'house'}
var props=[];for(var t=0;t<18;t++)props.push({z:(t%9)/9,side:t<9?-1:1,k:Math.random(),kind:propKind()});
var hillLights=[];for(var hl=0;hl<26;hl++)hillLights.push({x:Math.random()*W,y:HOR-6-Math.random()*22,p:Math.random()*6});

/* ---------- game ---------- */
function newGame(){
  return {t:60,score:0,hearts:3,lane:1,laneVis:1,jt:-1,duck:0,inv:0,shake:0,flash:0,flashC:'255,77,109',
    speed:.42,off:0,obs:[],spawn:0,meter:0,ready:false,boost:0,
    combo:0,mult:1,bestCombo:0,dist:0,magnet:0,shield:0,best:bestScore(),lastN:0,
    pops:[],parts:[],phase:'count',count:3.2,gifts:0,base:null,baseAcc:[],hands:0,handsHold:0,calib:0};
}
function startRound(){
  ensureAudio();
  G=newGame();conf.length=0;runPhase=0;
  $('menu').hidden=true;$('over').hidden=true;$('pause').hidden=true;
  state='play';
  G.phase=(mode==='cam'&&cam.ok)?'calib':'count';
}
function act(a){
  if(a==='pause'){if(state==='play')pauseGame();else if(state==='pause')resumeGame();return}
  if(state!=='play'||!G||G.phase!=='run')return;
  if(a==='left'&&G.lane>0){G.lane--;beep(520,.06,'square',.025)}
  else if(a==='right'&&G.lane<2){G.lane++;beep(520,.06,'square',.025)}
  else if(a==='jump'&&G.jt<0){G.jt=0;beep(660,.1,'triangle',.05);var p=ppos();burst(p.x,yAt(PS),['#ffffff','#dff1ff'],8,70,260)}
  else if(a==='duck'){G.duck=.65}
  else if(a==='boost'&&G.ready){G.boost=4;G.ready=false;G.meter=0;jingle();flash('255,200,61',.35);bigPop('JINGLE BOOST!','#ffc83d')}
}
function bigPop(text,color){G.pops.push({text:text,color:color,t:0,x:W/2,y:HOR+90,size:32,big:true})}
function smallPop(text,color){var p=ppos();G.pops.push({text:text,color:color,t:0,x:p.x,y:p.y-30,size:18,big:false})}
function flash(c,a){if(reduce)return;G.flashC=c;G.flash=Math.max(G.flash,a)}
function ppos(){if(W3()){var rp=window.World3D.runner(G.dist,G.laneVis),jj=G.jt>=0?Math.sin(Math.PI*G.jt/.72)*.9:0;return {x:rp.x,y:rp.y-rp.u*.5-jj*rp.u*.9}}
  var s=PS,u=uAt(s)*1.05,jy=G.jt>=0?Math.sin(Math.PI*G.jt/.72)*.9:0;return {x:xAt(G.laneVis,s),y:yAt(s)-u*.5-jy*u*.9}}
function burst(x,y,cols,n,spd,grav){
  if(!G)return;n=reduce?Math.ceil(n/3):n;
  for(var i=0;i<n;i++){var a=Math.random()*Math.PI*2,v=(.35+Math.random()*.65)*(spd||120);
    G.parts.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(spd||120)*.35,life:0,max:.45+Math.random()*.45,c:cols[i%cols.length],r:1.2+Math.random()*2.4,g:grav==null?240:grav})}
}

var TYPES=['mound','snowman','garland','mound','snowman','garland'];
function item(lane,z,type){return {type:type,lane:lane,laneF:lane,z:z,done:false}}
function pickBonus(){var r=Math.random();return r<.06?'magnet':r<.11?'shield':r<.23?'star':'gift'}
function W3(){return !!(window.World3D&&window.World3D.ready)} // 3D route world (world3d.js) is running
function spawnZ(){return W3()?-.8:0} // in 3D, things appear further down the road (about 67 m ahead)
function spawnRow(){
  var r=Math.random(),lanes=[0,1,2];
  if(r<.28){var ln=Math.floor(Math.random()*3);for(var k=0;k<4;k++)G.obs.push(item(ln,spawnZ()-k*.07,'gift'));return}
  var type=TYPES[Math.floor(Math.random()*TYPES.length)];
  var free=Math.floor(Math.random()*3); // always one lane clear of this hazard
  lanes.forEach(function(l){
    if(l===free){if(Math.random()<.62)G.obs.push(item(l,spawnZ(),pickBonus()));return}
    if(type==='snowman'||Math.random()<.55)G.obs.push(item(l,spawnZ(),type));
  });
}
function collect(o){
  var g=G,p=ppos();o.done=true;
  if(o.type==='magnet'){g.magnet=8;beep(1046,.15,'triangle',.05);bigPop('Gift magnet!','#7fe3ff');burst(p.x,p.y,['#7fe3ff','#ffffff','#e0283f'],18,150);return}
  if(o.type==='shield'){g.shield=Math.min(2,g.shield+1);beep(784,.18,'sine',.06);bigPop('Snow-globe shield!','#bfe6ff');burst(p.x,p.y,['#bfe6ff','#ffffff'],18,150);return}
  g.combo++;g.bestCombo=Math.max(g.bestCombo,g.combo);
  var m=1+Math.min(4,Math.floor(g.combo/8));
  if(m>g.mult){g.mult=m;bigPop('Combo x'+m+'!','#ff8ad0');beep(1568,.12,'triangle',.05)}
  var pts=(o.type==='star'?50:10)*g.mult*(g.boost>0?2:1);g.score+=pts;g.gifts++;
  g.meter=Math.min(1,g.meter+(o.type==='star'?.3:.1));
  if(g.meter>=1&&!g.ready&&g.boost<=0){g.ready=true;bigPop(mode==='cam'?'Boost ready! Hands up':'Boost ready! Press B','#ffc83d')}
  smallPop('+'+pts,o.type==='star'?'#ffe066':'#ffffff');
  burst(p.x,p.y,o.type==='star'?['#ffe066','#fff6b0','#ffffff']:['#ffd34d','#ff5a6e','#2fbf6e','#ffffff'],o.type==='star'?20:12,o.type==='star'?170:120);
  beep(o.type==='star'?1318:988+Math.min(6,g.combo%8)*40,.09,'triangle');
}
function update(dt){
  var g=G;
  if(g.phase==='calib'){
    if(g.hands>.2)g.calib+=dt;else g.calib=Math.max(0,g.calib-dt);
    if(g.calib>=1){g.phase='count';g.count=3.2;g.baseAcc=[]}
    return;
  }
  if(g.phase==='count'){
    g.count-=dt;
    var n=Math.max(1,Math.ceil(g.count-.2));if(n!==g.lastN){g.lastN=n;beep(523,.12,'triangle',.05)}
    if(mode==='cam'&&cam.ok&&cam.cur&&g.count<2.4)g.baseAcc.push(cam.cur);
    if(g.count<=0){
      if(g.baseAcc.length){var c=g.baseAcc.length,b={y:0,nx:0,sw:0};
        g.baseAcc.forEach(function(q){b.y+=q.y;b.nx+=q.nx;b.sw+=q.sw});b.y/=c;b.nx/=c;b.sw/=c;g.base=b}
      g.phase='run';beep(1046,.25,'triangle',.06);bigPop('GO!','#7dffb0');
    }
    return;
  }
  // run
  var mult=g.boost>0?1.55:1;
  g.speed=Math.min(.85,.42+(60-g.t)*.0075);
  var sp=g.speed*mult;
  runPhase+=dt*(6+sp*12); // legs speed up with the run (about 11 fps at start, 16 at top speed, faster on boost)
  g.t-=dt;g.off+=sp*dt;g.dist+=sp*dt*40;g.score+=dt*6*(g.boost>0?2:1);
  g.boost=Math.max(0,g.boost-dt);g.inv=Math.max(0,g.inv-dt);g.shake=Math.max(0,g.shake-dt);g.duck=Math.max(0,g.duck-dt);
  g.magnet=Math.max(0,g.magnet-dt);g.flash=Math.max(0,g.flash-dt*1.8);
  if(g.jt>=0){g.jt+=dt;if(g.jt>.72)g.jt=-1}
  g.laneVis+=(g.lane-g.laneVis)*Math.min(1,dt*14);
  if(mode==='cam')camControl(dt);
  g.spawn-=sp*dt;
  if(g.spawn<=0){spawnRow();g.spawn=(.34+Math.random()*.2)*(1+(sp-.42)*.5)*(mode==='cam'?1.15:1)}
  var jy=g.jt>=0?Math.sin(Math.PI*g.jt/.72)*.9:0;
  for(var i=g.obs.length-1;i>=0;i--){
    var o=g.obs[i];o.z+=sp*dt;
    var bonus=o.type==='gift'||o.type==='star';
    if(bonus&&g.magnet>0&&!o.done&&o.z>PZ-.4&&o.z<PZ+.04)o.laneF+=(g.laneVis-o.laneF)*Math.min(1,dt*9);
    if(!o.done&&o.z>PZ-.05&&o.z<PZ+.04&&Math.abs(o.laneF-g.laneVis)<.55){
      if(bonus||o.type==='magnet'||o.type==='shield'){collect(o)}
      else if(g.inv<=0&&g.boost<=0){
        var hit=o.type==='snowman'||(o.type==='mound'&&jy<.45)||(o.type==='garland'&&g.duck<=0);
        if(hit){
          o.done=true;var p=ppos();
          if(g.shield>0){g.shield--;g.inv=.9;flash('191,230,255',.45);beep(392,.2,'sine',.06);bigPop('Shield saved you!','#bfe6ff');burst(p.x,p.y,['#bfe6ff','#ffffff'],24,180)}
          else{
            g.hearts--;g.inv=1.3;g.shake=.35;g.combo=0;g.mult=1;flash('255,77,109',.5);buzz(90);
            beep(130,.25,'sawtooth',.06);bigPop('Ouch!','#ff7a8a');burst(p.x,p.y,['#ffffff','#dff1ff','#b7d0ee'],22,170);
            if(g.hearts<=0){endRound();return}
          }
        }
      }
    }
    if(o.z>1.1)g.obs.splice(i,1);
  }
  for(var q=g.pops.length-1;q>=0;q--){g.pops[q].t+=dt;if(g.pops[q].t>1.1)g.pops.splice(q,1)}
  if(g.t<=0){g.t=0;endRound()}
}
function endRound(){
  var g=G;state='over';musicStop();
  var sc=Math.round(g.score),prevBest=g.best;
  var b=loadBoard(),id=Date.now()+Math.random();
  var nm=($('pname').value||'').trim()||'Player';
  b.push({name:nm,score:sc,id:id});b.sort(function(a,c){return c.score-a.score});b=b.slice(0,20);saveBoard(b);
  var rank=b.findIndex(function(r){return r.id===id})+1;
  var isBest=sc>prevBest&&sc>0;
  var stars=sc>=3000?3:sc>=1500?2:sc>=500?1:0;
  $('overTag').textContent=g.hearts>0?'Time up':'Out of hearts';
  $('overTitle').textContent=isBest?'New best!':stars===3?'Legendary run!':stars===2?'Great run!':stars===1?'Nice run!':'Keep practising!';
  $('stGifts').textContent=g.gifts;$('stCombo').textContent=g.bestCombo;$('stDist').textContent=Math.round(g.dist);
  $('finalNote').textContent='Rank #'+rank+' on this device.'+(isBest?' The whole village is talking about it.':'');
  var ss=$('stars').children;for(var k=0;k<3;k++)ss[k].className='';
  $('stars').setAttribute('aria-label',stars+' of 3 stars');
  for(var s2=0;s2<stars;s2++)(function(k){setTimeout(function(){ss[k].className='on';beep(988+k*200,.12,'triangle',.05)},reduce?0:450+k*260)})(s2);
  renderBoard($('boardOver'),id);$('over').hidden=false;
  countUp($('finalScore'),sc);
  if(isBest){fanfare();confetti()}else jingle();
  setTimeout(function(){if(state==='over')$('again').focus({preventScroll:true})},60);
}
function countUp(el,to){var t0=performance.now(),d=reduce?0:900;
  (function f(n){var k=d?Math.min(1,(n-t0)/d):1;el.textContent=Math.round(to*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(f)})(t0)}
function pauseGame(){if(state!=='play')return;state='pause';$('pause').hidden=false;musicStop();$('resume').focus({preventScroll:true})}
function resumeGame(){if(state!=='pause')return;state='play';$('pause').hidden=true;ensureAudio();last=performance.now()}
function toMenu(){state='menu';G=null;conf.length=0;musicStop();$('over').hidden=true;$('pause').hidden=true;$('menu').hidden=false;renderBoard($('boardMenu'))}

/* ---------- camera ---------- */
var cam={ok:false,busy:false,stream:null,lm:null,cur:null,pts:null,last:0,lastDetect:0,vid:$('vid')};
function camControl(dt){
  var g=G,c=cam.cur;if(!c||!g.base)return;
  var b=g.base,sw=Math.max(.05,b.sw);
  var C=g.camst||(g.camst={lane:g.lane,hold:0,jumpArmed:true,duck:false,boostArmed:true});
  // Lanes: head position left/right of where you stood at calibration, in shoulder widths.
  // Leaning or stepping both count. Hysteresis stops flicker at the edges.
  var dx=-(c.nx-b.nx)/sw;cam.dx=dx;
  var want=C.lane;
  if(C.lane===1){if(dx<-.35)want=0;else if(dx>.35)want=2}
  else if(C.lane===0){if(dx>.35)want=2;else if(dx>-.18)want=1}
  else{if(dx<-.35)want=0;else if(dx<.18)want=1}
  if(want!==C.lane){C.hold+=dt;if(C.hold>=.08){C.lane=want;C.hold=0}}else C.hold=0;
  if(g.lane!==C.lane){g.lane=C.lane;beep(520,.06,'square',.025)}
  // Jump: shoulders rise; must come back down before the next jump can trigger.
  var rel=(c.y-b.y)/sw;cam.rel=rel;
  if(C.jumpArmed&&rel<-.28&&g.jt<0){act('jump');C.jumpArmed=false}
  else if(!C.jumpArmed&&rel>-.1&&g.jt<0)C.jumpArmed=true;
  // Duck: hold a crouch (on below .38, off above .22).
  if(rel>.38)C.duck=true;else if(rel<.22)C.duck=false;
  if(C.duck)g.duck=Math.max(g.duck,.15);
  // Boost: both hands above the head for a moment; lower them to re-arm.
  if(c.hands){g.handsHold+=dt;if(g.handsHold>.3&&C.boostArmed&&g.ready){act('boost');C.boostArmed=false}}
  else{g.handsHold=0;C.boostArmed=true}
}
function camStep(){
  if(!cam.ok||!cam.lm)return;
  var v=cam.vid;
  var stamp=performance.now();
  if(v.readyState>=2&&v.currentTime!==cam.last&&stamp-cam.lastDetect>=33){
    cam.last=v.currentTime;cam.lastDetect=stamp;
    try{
      var r=cam.lm.detectForVideo(v,stamp);
      var p=r&&r.landmarks&&r.landmarks[0];
      if(p&&p[11].visibility!==undefined&&(p[11].visibility<.4||p[12].visibility<.4))p=null;
      if(p){
        var sw=Math.abs(p[11].x-p[12].x),my=(p[11].y+p[12].y)/2;
        var hands=(p[15].y<p[0].y&&p[16].y<p[0].y)?1:0;
        var nowv={y:my,nx:p[0].x,sw:sw,hands:hands};
        var a=.6; // light smoothing: steady but responsive
        cam.cur=cam.cur?{y:cam.cur.y+(nowv.y-cam.cur.y)*a,nx:cam.cur.nx+(nowv.nx-cam.cur.nx)*a,sw:cam.cur.sw+(nowv.sw-cam.cur.sw)*.2,hands:hands}:nowv;
        cam.pts=p;if(G)G.hands=hands;
      }else{cam.cur=null;cam.pts=null;if(G)G.hands=0}
    }catch(e){}
  }
}
function camBlockedByFrame(){
  try{
    var pp=document.permissionsPolicy||document.featurePolicy;
    if(pp&&pp.allowsFeature&&!pp.allowsFeature('camera'))return true;
  }catch(e){}
  return false;
}
function camError(e,stage){
  var n=(e&&e.name)||'',inFrame=false;try{inFrame=window.self!==window.top}catch(x){inFrame=true}
  if(stage==='model')return 'Your camera works, but the body-tracking model could not download. Check your internet connection and try again.';
  if(e&&e.message==='insecure')return 'Browsers only allow the camera on secure pages. Open the downloaded file directly in Chrome, Edge or Firefox, or host it on an https:// site.';
  if(e&&e.message==='frame')return 'This preview window is not allowed to use the camera. Download the file and open it in Chrome, Edge or Firefox, then choose Camera again.';
  if(n==='NotAllowedError'||n==='SecurityError'||n==='PermissionDeniedError')
    return inFrame?'The camera was blocked in this window. Download the file and open it directly in your browser.'
      :'Camera permission is blocked. Click the camera or lock icon in the address bar, set Camera to Allow, reload, and press Allow camera again.';
  if(n==='NotFoundError'||n==='DevicesNotFoundError')return 'No webcam was found. Plug one in (or turn it on) and press Allow camera again.';
  if(n==='NotReadableError'||n==='TrackStartError')return 'The webcam is busy in another app (Zoom, Teams, Meet or the Camera app). Close it and try again.';
  if(e&&e.message==='nocam')return 'This browser cannot use a webcam. Try a recent Chrome, Edge or Firefox.';
  return 'The camera could not start ('+(n||(e&&e.message)||'unknown error')+'). Try again, or play with keys and swipe.';
}
async function initCamera(){
  var st=$('status');st.className='status';
  if(cam.ok)return;
  if(window.isSecureContext===false)throw new Error('insecure');
  if(camBlockedByFrame())throw new Error('frame');
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('nocam');
  st.textContent='Waiting for camera permission. Choose Allow in the browser pop-up.';
  try{cam.stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:320},height:{ideal:240},facingMode:'user'},audio:false})}
  catch(e){if(e&&e.name==='OverconstrainedError'){cam.stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false})}else throw e}
  cam.vid.srcObject=cam.stream;await cam.vid.play();
  st.textContent='Camera on. Loading body tracking (first time takes a few seconds)...';
  try{
    var base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
    var mod=await import(base+'/vision_bundle.mjs');
    var fs=await mod.FilesetResolver.forVisionTasks(base+'/wasm');
    var model='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
    try{cam.lm=await mod.PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:model,delegate:'GPU'},runningMode:'VIDEO',numPoses:1})}
    catch(e){cam.lm=await mod.PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:model},runningMode:'VIDEO',numPoses:1})}
  }catch(e){e.stage='model';throw e}
  cam.ok=true;
  st.textContent='Camera ready. Check the preview: you should see green dots on your body.';
  $('pv').hidden=false;$('camSteps').hidden=true;$('allowCam').hidden=true;
}
async function requestCamera(){
  if(cam.busy)return false;cam.busy=true;$('allowCam').disabled=true;$('start').disabled=true;
  try{await initCamera();return true}
  catch(e){stopCamera();var st=$('status');st.className='status err';st.textContent=camError(e,e&&e.stage);return false}
  finally{cam.busy=false;$('allowCam').disabled=false;$('start').disabled=false}
}
var BONES=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[0,11],[0,12]];
function drawPreview(){
  var pv=$('pv');if(pv.hidden||!cam.ok)return;
  var c=pv.getContext('2d'),w=pv.width,h=pv.height;
  c.save();c.translate(w,0);c.scale(-1,1);try{c.drawImage(cam.vid,0,0,w,h)}catch(e){}c.restore();
  if(cam.pts){var p=cam.pts;c.strokeStyle='rgba(125,255,176,.9)';c.lineWidth=3;c.lineCap='round';
    BONES.forEach(function(b){var a=p[b[0]],d=p[b[1]];if(!a||!d)return;c.beginPath();c.moveTo((1-a.x)*w,a.y*h);c.lineTo((1-d.x)*w,d.y*h);c.stroke()});
    c.fillStyle='#7dffb0';[0,11,12,13,14,15,16].forEach(function(i){var q=p[i];if(q){c.beginPath();c.arc((1-q.x)*w,q.y*h,4,0,7);c.fill()}});
    var hands=p[15].y<p[0].y&&p[16].y<p[0].y;
    c.fillStyle='rgba(6,10,36,.7)';c.fillRect(0,h-26,w,26);c.fillStyle=hands?'#ffc83d':'#eef8ff';c.font='800 13px '+UI;c.textAlign='center';
    c.fillText(hands?'Hands up seen: that is your boost move':'Tracking you. Raise both hands to test boost',w/2,h-8);
  }else{c.fillStyle='rgba(6,10,36,.7)';c.fillRect(0,h-26,w,26);c.fillStyle='#ff9aa8';c.font='800 13px '+UI;c.textAlign='center';c.fillText('No body seen. Step back into view.',w/2,h-8)}
}
function stopCamera(){
  cam.ok=false;cam.lm=null;cam.cur=null;cam.pts=null;
  var pv=$('pv');if(pv){pv.hidden=true;$('camSteps').hidden=false;$('allowCam').hidden=false}
  if(cam.stream){cam.stream.getTracks().forEach(function(t){t.stop()});cam.stream=null}
}

/* ---------- drawing helpers ---------- */
function rr(x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function glow(x,y,r,rgb,a){var g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+a+')');g.addColorStop(1,'rgba('+rgb+',0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
function txt(s,x,y,size,color,font,align,weight){ctx.font=(weight?weight+' ':'')+size+'px '+(font||UI);ctx.fillStyle=color;ctx.textAlign=align||'center';ctx.fillText(s,x,y)}
function starPath(r1,r2){ctx.beginPath();for(var q=0;q<10;q++){var rad=q%2?r2:r1,an=-Math.PI/2+q*Math.PI/5;ctx.lineTo(Math.cos(an)*rad,Math.sin(an)*rad)}ctx.closePath()}

/* ---------- scenery ---------- */
function drawSky(tm){
  var g=ctx.createLinearGradient(0,0,0,HOR+30);g.addColorStop(0,'#040720');g.addColorStop(.55,'#122159');g.addColorStop(1,'#33549a');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,HOR+40);
  var cols=['rgba(80,255,190,.2)','rgba(120,170,255,.16)','rgba(255,120,200,.11)'];
  for(var k=0;k<3;k++){
    ctx.beginPath();ctx.moveTo(0,40+k*22);
    for(var x=0;x<=W;x+=12)ctx.lineTo(x,40+k*22+Math.sin(x*.018+tm*.6+k*2)*16);
    for(var x2=W;x2>=0;x2-=12)ctx.lineTo(x2,92+k*22+Math.sin(x2*.014+tm*.5+k)*20);
    ctx.closePath();ctx.fillStyle=cols[k];ctx.fill();
  }
  ctx.fillStyle='#fff';
  for(var s=0;s<40;s++){var sx=(s*97+13)%W,sy=(s*53+7)%160,a=.35+.6*Math.abs(Math.sin(tm*.9+s*1.7));ctx.globalAlpha=a;ctx.fillRect(sx,sy,1.5,1.5);
    if(s%9===0){ctx.globalAlpha=a*.6;ctx.fillRect(sx-3,sy+.5,7.5,.6);ctx.fillRect(sx+.5,sy-3,.6,7.5)}}
  ctx.globalAlpha=1;
  glow(390,58,80,'255,240,200',.22);
  ctx.fillStyle='#fff6d6';ctx.beginPath();ctx.arc(390,58,22,0,7);ctx.fill();
  ctx.fillStyle='#ebdfb2';ctx.beginPath();ctx.arc(383,52,5,0,7);ctx.arc(397,66,3.5,0,7);ctx.arc(396,49,2.5,0,7);ctx.fill();
  drawSleigh(tm);
  ctx.fillStyle='#22397a';ctx.beginPath();ctx.moveTo(0,HOR);
  for(var h2=0;h2<=W;h2+=16)ctx.lineTo(h2,HOR-26-Math.abs(Math.sin(h2*.013+1.3))*30);
  ctx.lineTo(W,HOR);ctx.fill();
  ctx.fillStyle='#1a2d63';ctx.beginPath();ctx.moveTo(0,HOR);
  for(var h=0;h<=W;h+=20)ctx.lineTo(h,HOR-12-Math.abs(Math.sin(h*.021))*24);
  ctx.lineTo(W,HOR);ctx.fill();
  for(var L=0;L<hillLights.length;L++){var p=hillLights[L];ctx.globalAlpha=.55+.45*Math.sin(tm*2+p.p);ctx.fillStyle=L%3?'#ffd27a':'#ff9a6a';ctx.fillRect(p.x,p.y,1.8,1.8)}
  ctx.globalAlpha=1;
}
function drawSleigh(tm){
  var p=(tm*.035)%1;if(p>.55)return;
  var x=-120+p/.55*(W+240),y=70+Math.sin(tm*1.3)*7;
  ctx.save();ctx.translate(x,y);ctx.rotate(-.06);ctx.fillStyle='rgba(8,12,36,.9)';ctx.strokeStyle='rgba(8,12,36,.9)';ctx.lineWidth=1;
  for(var i=0;i<3;i++){var rx=34+i*20,b=Math.sin(tm*9+i)*1.4;
    ctx.beginPath();ctx.ellipse(rx,b,6.5,2.8,0,0,7);ctx.fill();
    ctx.fillRect(rx+4,b-6,2,5);ctx.beginPath();ctx.ellipse(rx+6.5,b-6.5,2.6,1.6,0,0,7);ctx.fill();
    ctx.beginPath();ctx.moveTo(rx+5,b-8);ctx.lineTo(rx+3,b-12);ctx.moveTo(rx+6,b-8);ctx.lineTo(rx+8,b-12);ctx.stroke();
    var lg=Math.sin(tm*14+i)*2;ctx.fillRect(rx-5+lg,b+1.5,1.2,4.5);ctx.fillRect(rx+4-lg,b+1.5,1.2,4.5);
    if(i===2){ctx.fillStyle='rgba(255,80,80,.95)';ctx.beginPath();ctx.arc(rx+9,b-6,1.3,0,7);ctx.fill();ctx.fillStyle='rgba(8,12,36,.9)'}}
  ctx.beginPath();ctx.moveTo(-6,-6);ctx.lineTo(16,-6);ctx.lineTo(20,2);ctx.lineTo(-4,2);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(-10,5);ctx.quadraticCurveTo(6,8,24,4);ctx.stroke();
  ctx.beginPath();ctx.arc(2,-10,4,0,7);ctx.fill();ctx.fillRect(6,-12,6,5);
  ctx.beginPath();ctx.moveTo(18,-3);ctx.lineTo(30,-1);ctx.stroke();
  ctx.restore();
}
// Travel through the route: within a scene the camera pushes forward toward that
// scene's vanishing point (lines through it stay put, so lanes stay on the road);
// near the end the next scene fades in and the road geometry blends across.
function sceneAt(i){i=((i%SCENES.length)+SCENES.length)%SCENES.length;var t=0;
  while(!SCENES[i].ok&&t<SCENES.length){i=(i+1)%SCENES.length;t++}return SCENES[i]}
function drawZoomed(sc,z,alpha){
  if(alpha<=0)return;ctx.globalAlpha=alpha;
  ctx.drawImage(sc.img,sc.vx-sc.vx*z,sc.vy-sc.vy*z,W*z,H*z);ctx.globalAlpha=1}
function drawScenes(){
  var d=G&&state!=='menu'?G.dist:0,seg=d/SEG_M,i=Math.floor(seg),p=seg-i;
  var a=sceneAt(i),b=sceneAt(i+1);
  var zA=reduce?1:1+.2*p;
  var f=p<1-SCENE_FADE?0:(p-(1-SCENE_FADE))/SCENE_FADE;f=f*f*(3-2*f);
  drawZoomed(a,zA,1);
  if(f>0&&b!==a)drawZoomed(b,1,f); // next scene starts at its own framing, so there is no jump
  setRoad(a,b===a?a:b,f);
}
function drawRoadFlow(off){
  // Moving snow-bright road markers: they grow toward the player and
  // travel from the village vanishing point toward the bottom of the screen.
  ctx.save();
  for(var i=0;i<13;i++){
    var z=((i+off*7)%13)/13;
    var s0=.04+z*.91,s1=Math.min(1,s0+.018+.025*z);
    var y0=yAt(s0),y1=yAt(s1);
    [.5,1.5].forEach(function(laneEdge){
      var x0=xAt(laneEdge,s0),x1=xAt(laneEdge,s1);
      var w0=.65+s0*1.15,w1=.65+s1*1.15;
      ctx.fillStyle='rgba(235,247,255,'+(0.10+z*.20)+')';
      ctx.beginPath();
      ctx.moveTo(x0-w0,y0);ctx.lineTo(x0+w0,y0);
      ctx.lineTo(x1+w1,y1);ctx.lineTo(x1-w1,y1);
      ctx.closePath();ctx.fill();
    });
  }
  // Subtle moving snow streaks on the near road surface add forward motion.
  for(var k=0;k<22;k++){
    var p=(k/22+off*1.8)%1;
    var yy=HOR+Math.pow(p,1.65)*(H-HOR);
    var xx=roadC(yy)+Math.sin(k*19.17)*roadHW(yy)*.55;
    var len=2+p*12;
    ctx.strokeStyle='rgba(255,255,255,'+(0.10+p*.22)+')';
    ctx.lineWidth=.6+p*1.1;
    ctx.beginPath();ctx.moveTo(xx-len*.5,yy);ctx.lineTo(xx+len*.5,yy+len*.22);ctx.stroke();
  }
  ctx.restore();
}
function drawGround(off){
  var gg=ctx.createLinearGradient(0,HOR,0,H);gg.addColorStop(0,'#93b6e2');gg.addColorStop(1,'#f4fbff');ctx.fillStyle=gg;ctx.fillRect(0,HOR,W,H-HOR);
  ctx.beginPath();ctx.moveTo(xAt(-.5,0),HOR);ctx.lineTo(xAt(2.5,0),HOR);ctx.lineTo(xAt(2.5,1),BOT+30);ctx.lineTo(xAt(-.5,1),BOT+30);ctx.closePath();
  var rg=ctx.createLinearGradient(0,HOR,0,H);rg.addColorStop(0,'#4f70a8');rg.addColorStop(1,'#a3c3ec');ctx.fillStyle=rg;ctx.fill();
  ctx.save();ctx.globalAlpha=.14;ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(xAt(.85,0),HOR);ctx.lineTo(xAt(1.15,0),HOR);ctx.lineTo(xAt(1.45,1),BOT+30);ctx.lineTo(xAt(.55,1),BOT+30);ctx.closePath();ctx.fill();ctx.restore();
  for(var i=0;i<16;i++){
    var z0=((i+off*6)%16)/16,z1=z0+.05;if(z1>1.08)continue;
    var s0=sOf(z0),s1=sOf(Math.min(1.08,z1));
    ctx.fillStyle=(i%2)?'#e0283f':'#ffffff';
    [-.5,2.5].forEach(function(L){
      ctx.beginPath();ctx.moveTo(xAt(L,s0)-3*s0-1,yAt(s0));ctx.lineTo(xAt(L,s0)+3*s0+1,yAt(s0));
      ctx.lineTo(xAt(L,s1)+3*s1+1,yAt(s1));ctx.lineTo(xAt(L,s1)-3*s1-1,yAt(s1));ctx.fill();
    });
  }
  ctx.fillStyle='rgba(255,255,255,.75)';
  for(var d=0;d<14;d++){
    var a=((d+off*5)%14)/14,b=a+.035,sa=sOf(a),sb=sOf(b);
    [.5,1.5].forEach(function(L){
      ctx.beginPath();ctx.moveTo(xAt(L,sa)-1.5*sa-.3,yAt(sa));ctx.lineTo(xAt(L,sa)+1.5*sa+.3,yAt(sa));
      ctx.lineTo(xAt(L,sb)+1.5*sb+.3,yAt(sb));ctx.lineTo(xAt(L,sb)-1.5*sb-.3,yAt(sb));ctx.fill();
    });
  }
}
function drawTree(x,y,sz,tm,k){
  ctx.fillStyle='rgba(20,40,90,.22)';ctx.beginPath();ctx.ellipse(x,y,sz*.36,sz*.06,0,0,7);ctx.fill();
  ctx.fillStyle='#5a3a22';ctx.fillRect(x-sz*.05,y-sz*.1,sz*.1,sz*.12);
  for(var i=0;i<3;i++){
    var w=sz*(.46-i*.1),yy=y-sz*(.08+i*.26);
    var tg=ctx.createLinearGradient(x-w,0,x+w,0);tg.addColorStop(0,'#0f5a30');tg.addColorStop(.5,'#1c8048');tg.addColorStop(1,'#0c4a28');
    ctx.fillStyle=tg;ctx.beginPath();ctx.moveTo(x-w,yy);ctx.lineTo(x+w,yy);ctx.lineTo(x,yy-sz*.42);ctx.closePath();ctx.fill();
    ctx.fillStyle='#f4fbff';ctx.beginPath();ctx.moveTo(x-w*.5,yy-sz*.21);ctx.lineTo(x+w*.5,yy-sz*.21);ctx.lineTo(x,yy-sz*.42);ctx.closePath();ctx.fill();
    if(sz>18)for(var b=0;b<4;b++){var bx=x-w*.75+b*w*.5,by=yy-sz*.03-((b%2)*sz*.04),on=Math.sin(tm*3+b*1.9+i*2.3+k*9)>-.2;
      ctx.fillStyle=on?['#ffd34d','#ff5a6e','#7fe3ff','#9dff8a'][(b+i)%4]:'rgba(255,255,255,.25)';
      ctx.beginPath();ctx.arc(bx,by,Math.max(.8,sz*.022),0,7);ctx.fill()}
  }
  glow(x,y-sz*.98,sz*.12,'255,214,90',.6);
  ctx.fillStyle='#ffd34d';ctx.save();ctx.translate(x,y-sz*.98);starPath(sz*.05,sz*.022);ctx.fill();ctx.restore();
}
function drawLamp(x,y,sz,tm){
  ctx.fillStyle='rgba(255,220,150,.2)';ctx.beginPath();ctx.ellipse(x,y,sz*.4,sz*.08,0,0,7);ctx.fill();
  glow(x,y-sz*1.0,sz*.45,'255,210,120',.45);
  ctx.fillStyle='#1b2346';ctx.fillRect(x-sz*.025,y-sz*.98,sz*.05,sz*.98);
  ctx.fillRect(x-sz*.06,y-sz*.06,sz*.12,sz*.06);
  ctx.fillStyle='#2a3566';rr(x-sz*.08,y-sz*1.1,sz*.16,sz*.15,sz*.02);ctx.fill();
  ctx.fillStyle='#ffe7a8';ctx.fillRect(x-sz*.055,y-sz*1.07,sz*.11,sz*.09);
  ctx.fillStyle='#1b2346';ctx.beginPath();ctx.moveTo(x-sz*.1,y-sz*1.1);ctx.lineTo(x+sz*.1,y-sz*1.1);ctx.lineTo(x,y-sz*1.2);ctx.closePath();ctx.fill();
  ctx.fillStyle='#fff';ctx.fillRect(x-sz*.1,y-sz*1.13,sz*.2,sz*.025);
  ctx.strokeStyle='#1c8048';ctx.lineWidth=Math.max(1,sz*.04);ctx.beginPath();ctx.arc(x,y-sz*.6,sz*.07,0,7);ctx.stroke();
  ctx.fillStyle='#e0283f';ctx.beginPath();ctx.arc(x,y-sz*.53,sz*.025,0,7);ctx.fill();
}
function drawHouse(x,y,sz,tm,k){
  var w=sz*.72,h=sz*.46;
  ctx.fillStyle='rgba(20,40,90,.22)';ctx.beginPath();ctx.ellipse(x,y,w*.65,sz*.06,0,0,7);ctx.fill();
  ctx.fillStyle=k<.5?'#4a2f3e':'#2f3d5e';ctx.fillRect(x-w/2,y-h,w,h);
  ctx.fillStyle='#3a2a2a';ctx.fillRect(x+w*.18,y-h-sz*.28,sz*.08,sz*.2);
  ctx.fillStyle='#7a2a35';ctx.beginPath();ctx.moveTo(x-w*.62,y-h+sz*.02);ctx.lineTo(x+w*.62,y-h+sz*.02);ctx.lineTo(x,y-h-sz*.34);ctx.closePath();ctx.fill();
  ctx.fillStyle='#f4fbff';ctx.beginPath();ctx.moveTo(x-w*.64,y-h+sz*.03);ctx.lineTo(x,y-h-sz*.36);ctx.lineTo(x+w*.64,y-h+sz*.03);ctx.lineTo(x+w*.5,y-h-sz*.03);ctx.lineTo(x,y-h-sz*.26);ctx.lineTo(x-w*.5,y-h-sz*.03);ctx.closePath();ctx.fill();
  var fl=.85+.15*Math.sin(tm*7+k*20);
  [-1,1].forEach(function(sd){var wx=x+sd*w*.24-sz*.07,wy=y-h*.75;
    glow(wx+sz*.07,wy+sz*.07,sz*.2,'255,190,90',.35*fl);
    ctx.fillStyle='rgba(255,206,110,'+fl+')';ctx.fillRect(wx,wy,sz*.14,sz*.14);
    ctx.fillStyle='#3a2a2a';ctx.fillRect(wx+sz*.065,wy,sz*.012,sz*.14);ctx.fillRect(wx,wy+sz*.065,sz*.14,sz*.012)});
  ctx.fillStyle='#5a2a1a';rr(x-sz*.06,y-h*.5,sz*.12,h*.5,sz*.04);ctx.fill();
  ctx.strokeStyle='#1c8048';ctx.lineWidth=Math.max(1,sz*.03);ctx.beginPath();ctx.arc(x,y-h*.36,sz*.035,0,7);ctx.stroke();
  for(var b=0;b<6;b++){ctx.fillStyle=Math.sin(tm*4+b*2+k*7)>0?['#ffd34d','#ff5a6e','#7fe3ff'][b%3]:'rgba(255,255,255,.3)';
    ctx.beginPath();ctx.arc(x-w*.45+b*w*.18,y-h+sz*.035+(b%2)*sz*.02,Math.max(.7,sz*.018),0,7);ctx.fill()}
  ctx.fillStyle='#f4fbff';ctx.beginPath();ctx.ellipse(x,y,w*.6,sz*.04,0,Math.PI,0);ctx.fill();
}

/* ---------- items ---------- */
function ball(cx,cy,r){var g=ctx.createRadialGradient(cx-r*.35,cy-r*.4,r*.1,cx,cy,r);g.addColorStop(0,'#ffffff');g.addColorStop(1,'#c4d8f0');ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill()}
function itemGift(u,lane){
  var bs=u*.2;glow(0,0,bs*2.4,'255,214,90',.4);
  var c1=lane%2?'#ff4a5f':'#2fbf6e',c2=lane%2?'#a3162b':'#14703f';
  var bg=ctx.createLinearGradient(0,-bs,0,bs);bg.addColorStop(0,c1);bg.addColorStop(1,c2);
  ctx.fillStyle=bg;rr(-bs,-bs*.75,bs*2,bs*1.75,bs*.15);ctx.fill();
  ctx.fillStyle=c1;rr(-bs*1.1,-bs*1.05,bs*2.2,bs*.42,bs*.12);ctx.fill();
  ctx.fillStyle='rgba(0,0,0,.18)';ctx.fillRect(-bs,-bs*.63,bs*2,bs*.1);
  ctx.fillStyle='#ffd34d';ctx.fillRect(-bs*.16,-bs*1.05,bs*.32,bs*2.05);ctx.fillRect(-bs,-bs*.1,bs*2,bs*.28);
  ctx.beginPath();ctx.ellipse(-bs*.38,-bs*1.22,bs*.36,bs*.22,-.35,0,7);ctx.ellipse(bs*.38,-bs*1.22,bs*.36,bs*.22,.35,0,7);ctx.fill();
  ctx.fillStyle='#e3a012';ctx.beginPath();ctx.arc(0,-bs*1.12,bs*.14,0,7);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.28)';ctx.fillRect(-bs*.85,-bs*.55,bs*.16,bs*1.3);
}
function itemStar(u,tm){
  glow(0,0,u*.5,'255,220,80',.55);
  ctx.rotate(tm*2);ctx.fillStyle='#ffd84a';ctx.strokeStyle='#fff6b0';ctx.lineWidth=Math.max(1,u*.02);
  starPath(u*.22,u*.09);ctx.fill();ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.5)';starPath(u*.09,u*.04);ctx.fill();
}
function itemMagnet(u,tm){
  var r=u*.14;glow(0,0,u*.45,'127,227,255',.5);
  ctx.rotate(Math.sin(tm*4)*.25);ctx.lineWidth=r*.75;ctx.lineCap='butt';
  ctx.strokeStyle='#e0283f';ctx.beginPath();ctx.arc(0,0,r,Math.PI,0,false);ctx.moveTo(-r,0);ctx.lineTo(-r,r*.6);ctx.moveTo(r,0);ctx.lineTo(r,r*.6);ctx.stroke();
  ctx.strokeStyle='#e9f1fb';ctx.beginPath();ctx.moveTo(-r,r*.6);ctx.lineTo(-r,r*1.15);ctx.moveTo(r,r*.6);ctx.lineTo(r,r*1.15);ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=r*.18;ctx.beginPath();ctx.arc(0,0,r*1.05,Math.PI*1.15,Math.PI*1.45);ctx.stroke();
}
function itemGlobe(u,tm){
  var r=u*.17;glow(0,0,u*.5,'170,220,255',.45);
  ctx.fillStyle='#e3a012';rr(-r*.85,r*.72,r*1.7,r*.42,r*.12);ctx.fill();ctx.fillStyle='#ffd34d';ctx.fillRect(-r*.85,r*.72,r*1.7,r*.1);
  var g=ctx.createRadialGradient(-r*.3,-r*.35,r*.1,0,0,r);g.addColorStop(0,'rgba(220,245,255,.75)');g.addColorStop(1,'rgba(90,150,230,.45)');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fill();
  ctx.fillStyle='#2fbf6e';ctx.beginPath();ctx.moveTo(-r*.35,r*.55);ctx.lineTo(r*.35,r*.55);ctx.lineTo(0,-r*.35);ctx.closePath();ctx.fill();
  ctx.fillStyle='#fff';for(var i=0;i<5;i++){ctx.beginPath();ctx.arc(Math.sin(tm*1.5+i*2)*r*.6,((tm*.4+i*.2)%1)*r*1.3-r*.6,Math.max(.6,r*.06),0,7);ctx.fill()}
  ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=Math.max(1,r*.08);ctx.beginPath();ctx.arc(0,0,r*.8,Math.PI*1.1,Math.PI*1.45);ctx.stroke();
}
function drawObj(o,tm){
  var s=sOf(Math.max(0,o.z));if(s<=.002)return;
  var x=xAt(o.laneF,s),y=yAt(s),u=uAt(s)*.9;
  ctx.save();ctx.translate(x,y);
  if(o.type==='snowman'){
    ctx.fillStyle='rgba(20,40,90,.28)';ctx.beginPath();ctx.ellipse(0,0,u*.36,u*.08,0,0,7);ctx.fill();
    ctx.strokeStyle='#5a3a22';ctx.lineWidth=Math.max(1,u*.025);ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(-u*.18,-u*.6);ctx.lineTo(-u*.42,-u*.78);ctx.moveTo(-u*.36,-u*.73);ctx.lineTo(-u*.42,-u*.68);
    ctx.moveTo(u*.18,-u*.6);ctx.lineTo(u*.42,-u*.74);ctx.moveTo(u*.36,-u*.71);ctx.lineTo(u*.4,-u*.82);ctx.stroke();
    ball(0,-u*.2,u*.3);ball(0,-u*.58,u*.23);ball(0,-u*.86,u*.17);
    ctx.fillStyle='#1a1a22';ctx.fillRect(-u*.21,-u*1.06,u*.42,u*.05);rr(-u*.13,-u*1.28,u*.26,u*.23,u*.02);ctx.fill();
    ctx.fillStyle='#e0283f';ctx.fillRect(-u*.13,-u*1.1,u*.26,u*.04);
    ctx.fillStyle='#e0283f';rr(-u*.2,-u*.72,u*.4,u*.08,u*.03);ctx.fill();ctx.fillRect(u*.06,-u*.7,u*.08,u*.2);
    ctx.fillStyle='#fff';ctx.fillRect(u*.06,-u*.55,u*.08,u*.02);
    ctx.fillStyle='#ff8a00';ctx.beginPath();ctx.moveTo(0,-u*.87);ctx.lineTo(u*.2,-u*.83);ctx.lineTo(0,-u*.8);ctx.fill();
    ctx.fillStyle='#111';ctx.beginPath();ctx.arc(-u*.06,-u*.91,u*.017,0,7);ctx.arc(u*.06,-u*.91,u*.017,0,7);ctx.fill();
    [-.06,-.03,0,.03,.06].forEach(function(f){ctx.beginPath();ctx.arc(u*f,-u*.76-Math.abs(f)*u*.4,u*.01,0,7);ctx.fill()});
    [[-.5,.02],[-.42,.02],[-.26,.024]].forEach(function(b){ctx.beginPath();ctx.arc(0,u*b[0],u*b[1],0,7);ctx.fill()});
  }else if(o.type==='mound'){
    var dg=ctx.createLinearGradient(0,-u*.28,0,0);dg.addColorStop(0,'#ffffff');dg.addColorStop(1,'#b5cdeb');
    ctx.fillStyle=dg;ctx.beginPath();ctx.moveTo(-u*.48,0);ctx.bezierCurveTo(-u*.38,-u*.3,u*.32,-u*.32,u*.48,0);ctx.closePath();ctx.fill();
    var bw=u*.56,by=-u*.2,bh=u*.06;
    ctx.fillStyle='#5a3a22';ctx.fillRect(-bw/2,by,u*.03,u*.16);ctx.fillRect(bw/2-u*.03,by,u*.03,u*.16);
    for(var k=0;k<8;k++){ctx.fillStyle=k%2?'#ffffff':'#e0283f';ctx.fillRect(-bw/2+k*bw/8,by,bw/8+.5,bh)}
    ctx.fillStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.ellipse(-u*.1,by,u*.12,u*.025,0,Math.PI,0);ctx.fill();
  }else if(o.type==='garland'){
    var hh=u*.62;
    [-1,1].forEach(function(sd){var px=sd<0?-u*.46:u*.41;ctx.fillStyle='#fff';ctx.fillRect(px,-hh-u*.2,u*.05,hh+u*.2);
      ctx.fillStyle='#e0283f';for(var st=0;st<6;st++)ctx.fillRect(px,-hh-u*.2+st*(hh+u*.2)/6,u*.05,(hh+u*.2)/12)});
    ctx.strokeStyle='#1c8048';ctx.lineWidth=Math.max(2,u*.1);ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(-u*.44,-hh-u*.12);ctx.quadraticCurveTo(0,-hh+u*.05,u*.44,-hh-u*.12);ctx.stroke();
    ctx.strokeStyle='#2fbf6e';ctx.lineWidth=Math.max(1,u*.03);ctx.beginPath();ctx.moveTo(-u*.44,-hh-u*.14);ctx.quadraticCurveTo(0,-hh+u*.03,u*.44,-hh-u*.14);ctx.stroke();
    for(var q=0;q<7;q++){var tt=q/6,gx=-u*.44+tt*u*.88,gy=(-hh-u*.12)*(1-tt)*(1-tt)+2*(-hh+u*.05)*tt*(1-tt)+(-hh-u*.12)*tt*tt;
      var on=.55+.45*Math.sin(tm*6+q),col=['255,211,77','255,77,109','127,227,255'][q%3];
      glow(gx,gy+u*.05,Math.max(3,u*.09),col,.5*on);
      ctx.fillStyle='rgba('+col+','+(.6+.4*on)+')';ctx.beginPath();ctx.arc(gx,gy+u*.05,Math.max(1.5,u*.035),0,7);ctx.fill()}
    ctx.fillStyle='#e0283f';ctx.beginPath();ctx.ellipse(-u*.06,-hh-u*.02,u*.07,u*.045,-.5,0,7);ctx.ellipse(u*.06,-hh-u*.02,u*.07,u*.045,.5,0,7);ctx.fill();
  }else if(o.type==='gift'){
    var bob=Math.sin(tm*5+o.lane*2+o.z*20)*u*.04;
    ctx.fillStyle='rgba(20,40,90,.18)';ctx.beginPath();ctx.ellipse(0,0,u*.18,u*.04,0,0,7);ctx.fill();
    ctx.translate(0,-u*.24+bob);itemGift(u,o.lane);
  }else if(o.type==='star'){ctx.translate(0,-u*.36);itemStar(u,tm)}
  else if(o.type==='magnet'){ctx.translate(0,-u*.32+Math.sin(tm*4)*u*.03);itemMagnet(u,tm)}
  else if(o.type==='shield'){ctx.translate(0,-u*.32+Math.sin(tm*3)*u*.03);itemGlobe(u,tm)}
  ctx.restore();
}

/* ---------- player ---------- */
function drawPlayer(tm){
  var g=G,s=PS,y=yAt(s),x=xAt(g.laneVis,s),u=uAt(s)*1.05;
  if(W3()){var rp=window.World3D.runner(g.dist,g.laneVis);x=rp.x;y=rp.y;u=rp.u}
  var jy=g.jt>=0?Math.sin(Math.PI*g.jt/.72)*.9:0,ducking=g.duck>0&&jy<.05;
  var blink=g.inv>0&&g.boost<=0&&Math.floor(tm*16)%2;
  ctx.fillStyle='rgba(10,25,70,.35)';ctx.beginPath();ctx.ellipse(x,y,u*.3*(1-jy*.3),u*.07,0,0,7);ctx.fill();
  if(g.magnet>0){ctx.strokeStyle='rgba(127,227,255,'+(.25+.2*Math.sin(tm*8))+')';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,u*.55,u*.12,0,0,7);ctx.stroke()}
  ctx.save();ctx.translate(x,y-jy*u*.9);
  if(blink)ctx.globalAlpha=.35;
  var sq=ducking?.58:1,run=state==='play'&&g.phase==='run'?Math.sin(tm*14)*(g.jt>=0?.3:1):0;
  if(g.boost>0){glow(0,-u*.5*sq,u*.85,'255,200,61',.45);
    ctx.strokeStyle='rgba(255,220,120,.9)';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(0,-u*.47*sq,u*.62,0,7);ctx.stroke()}
  ctx.rotate((g.lane-g.laneVis)*-.25);
  ctx.save();ctx.scale(1,sq);
    // PREMIUM 8-FRAME ELF ANIMATION
   if (elfReady && ELF.complete && ELF.naturalWidth > 0) {
     var frame = reduce ? 0 : Math.floor(runPhase) % 8;
     if (g.jt >= 0) frame = frame < 4 ? 3 : 7; // airborne pose while jumping

     var col = frame % 4;
     var row = Math.floor(frame / 4);

     // Keep the sprite inside its lane and anchor its feet to the road.
     var elfH=u*1.36, elfW=elfH*ELF_CW/ELF_CH;
     var footPad=elfH*ELF_FOOT/ELF_CH; // each cell has 20px of space under the boots
     ctx.drawImage(
       ELF,
       col * ELF_CW, row * ELF_CH,
       ELF_CW, ELF_CH,
       -elfW/2, -elfH+footPad,
       elfW, elfH
     );

   } else {
     // Original elf drawing (fallback)
  var sw=Math.sin(tm*10)*u*.05;
  ctx.fillStyle='#1f9a55';ctx.beginPath();ctx.moveTo(u*.08,-u*.6);ctx.quadraticCurveTo(u*.3,-u*.62+sw,u*.42,-u*.5+sw*1.5);ctx.lineTo(u*.36,-u*.44+sw);ctx.quadraticCurveTo(u*.24,-u*.53,u*.06,-u*.54);ctx.closePath();ctx.fill();
  // legs + curly shoes
  ctx.fillStyle='#1f6f3f';ctx.fillRect(-u*.16+run*u*.04,-u*.22,u*.12,u*.19);ctx.fillRect(u*.04-run*u*.04,-u*.22,u*.12,u*.19);
  ctx.fillStyle='#fff';ctx.fillRect(-u*.16+run*u*.04,-u*.14,u*.12,u*.03);ctx.fillRect(u*.04-run*u*.04,-u*.14,u*.12,u*.03);
  ctx.fillStyle='#7a3b12';
  [[-u*.2+run*u*.05,-1],[u*.02-run*u*.05,1]].forEach(function(f){ctx.beginPath();ctx.moveTo(f[0],-u*.05);ctx.lineTo(f[0]+u*.18,-u*.05);
    ctx.quadraticCurveTo(f[0]+u*(f[1]>0?.26:.22),-u*.02,f[0]+u*(f[1]>0?.25:-.06),-u*.1);ctx.lineTo(f[0]+u*.18,0);ctx.lineTo(f[0],0);ctx.closePath();ctx.fill()});
  // coat
  var cg=ctx.createLinearGradient(-u*.25,0,u*.25,0);cg.addColorStop(0,'#a3162b');cg.addColorStop(.45,'#e83a50');cg.addColorStop(1,'#a3162b');
  ctx.fillStyle=cg;rr(-u*.25,-u*.62,u*.5,u*.44,u*.1);ctx.fill();
  ctx.fillStyle='#fff';rr(-u*.26,-u*.29,u*.52,u*.07,u*.03);ctx.fill();
  ctx.fillStyle='#2a1708';ctx.fillRect(-u*.25,-u*.43,u*.5,u*.055);
  ctx.fillStyle='#ffd34d';rr(-u*.05,-u*.445,u*.1,u*.08,u*.015);ctx.fill();ctx.fillStyle='#2a1708';ctx.fillRect(-u*.025,-u*.425,u*.05,u*.04);
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,-u*.52,u*.018,0,7);ctx.fill();
  // arms + mittens
  ctx.fillStyle='#d7263d';
  ctx.save();ctx.translate(-u*.27,-u*.55);ctx.rotate(.45*run);ctx.fillRect(-u*.06,0,u*.1,u*.24);ctx.fillStyle='#1f9a55';ctx.beginPath();ctx.arc(-u*.01,u*.27,u*.065,0,7);ctx.fill();ctx.restore();
  ctx.save();ctx.translate(u*.27,-u*.55);ctx.rotate(-.45*run);ctx.fillRect(-u*.04,0,u*.1,u*.24);ctx.fillStyle='#1f9a55';ctx.beginPath();ctx.arc(u*.01,u*.27,u*.065,0,7);ctx.fill();ctx.restore();
  // scarf wrap
  ctx.fillStyle='#1f9a55';rr(-u*.17,-u*.64,u*.34,u*.07,u*.03);ctx.fill();ctx.fillStyle='#e0283f';ctx.fillRect(-u*.08,-u*.64,u*.04,u*.07);ctx.fillRect(u*.04,-u*.64,u*.04,u*.07);
     // back of head: elf faces down the road
   ctx.fillStyle='#f5c49c';

   // pointed elf ears
   ctx.beginPath();
   ctx.moveTo(-u*.18,-u*.8);
   ctx.lineTo(-u*.31,-u*.88);
   ctx.lineTo(-u*.18,-u*.69);
   ctx.closePath();
   ctx.fill();

   ctx.beginPath();
   ctx.moveTo(u*.18,-u*.8);
   ctx.lineTo(u*.31,-u*.88);
   ctx.lineTo(u*.18,-u*.69);
   ctx.closePath();
   ctx.fill();

   // back of head and hair
   ctx.fillStyle='#6b351f';
   ctx.beginPath();
   ctx.ellipse(0,-u*.76,u*.2,u*.21,0,0,Math.PI*2);
   ctx.fill();

   // hair shape
   ctx.fillStyle='#7a3b20';
   ctx.beginPath();
   ctx.moveTo(-u*.19,-u*.79);
   ctx.quadraticCurveTo(-u*.17,-u*.98,0,-u*.97);
   ctx.quadraticCurveTo(u*.17,-u*.98,u*.19,-u*.79);
   ctx.quadraticCurveTo(u*.18,-u*.66,0,-u*.63);
   ctx.quadraticCurveTo(-u*.18,-u*.66,-u*.19,-u*.79);
   ctx.closePath();
   ctx.fill();
  //hat
  var bounce=Math.sin(tm*14)*u*.02*(run?1:0);
  ctx.fillStyle='#d7263d';ctx.beginPath();ctx.moveTo(-u*.21,-u*.86);ctx.quadraticCurveTo(-u*.05,-u*1.2,u*.24,-u*1.04+bounce);ctx.lineTo(u*.21,-u*.86);ctx.closePath();ctx.fill();
  ctx.fillStyle='#fff';rr(-u*.24,-u*.92,u*.48,u*.09,u*.04);ctx.fill();ctx.beginPath();ctx.arc(u*.24,-u*1.04+bounce,u*.065,0,7);ctx.fill();
   }   
  ctx.restore();
  if(g.shield>0){var sg=ctx.createRadialGradient(-u*.15,-u*.7,u*.05,0,-u*.5,u*.66);sg.addColorStop(0,'rgba(220,245,255,.05)');sg.addColorStop(.8,'rgba(150,210,255,.16)');sg.addColorStop(1,'rgba(200,235,255,.55)');
    ctx.fillStyle=sg;ctx.beginPath();ctx.arc(0,-u*.5,u*.66,0,7);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-u*.5,u*.56,Math.PI*1.1,Math.PI*1.4);ctx.stroke()}
  ctx.restore();ctx.globalAlpha=1;
}

/* ---------- effects ---------- */
function drawSnow(dt){
  ctx.fillStyle='rgba(255,255,255,.85)';
  snow.forEach(function(p){
    p.y+=p.v*dt;p.x+=Math.sin(p.d+p.y*.02)*10*dt;
    if(p.y>H){p.y=-4;p.x=Math.random()*W}
    ctx.globalAlpha=.5+p.r*.2;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill();
  });ctx.globalAlpha=1;
}
function drawParts(dt){
  if(!G||!G.parts.length)return;
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(var i=G.parts.length-1;i>=0;i--){var p=G.parts[i];
    p.life+=dt;if(p.life>p.max){G.parts.splice(i,1);continue}
    p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
    ctx.globalAlpha=1-p.life/p.max;ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill()}
  ctx.restore();
}
function drawSpeed(tm){
  if(reduce)return;
  ctx.save();ctx.strokeStyle='#fff1c4';ctx.lineCap='round';
  for(var i=0;i<22;i++){var a=i*2.399,ph=(tm*2.4+i*.37)%1,r0=50+ph*420,r1=r0+30+ph*90,cx=W/2,cy=HOR+30;
    ctx.globalAlpha=ph*.45;ctx.lineWidth=1+ph*2;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0*.8);ctx.lineTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1*.8);ctx.stroke()}
  ctx.restore();
}
var VIG=null;
function vignette(){if(!VIG){VIG=ctx.createRadialGradient(W/2,H*.55,H*.32,W/2,H*.55,H*.82);VIG.addColorStop(0,'rgba(0,0,0,0)');VIG.addColorStop(1,'rgba(2,4,24,.6)')}ctx.fillStyle=VIG;ctx.fillRect(0,0,W,H)}
function fog(){var fg=ctx.createLinearGradient(0,HOR-30,0,HOR+70);fg.addColorStop(0,'rgba(170,200,245,0)');fg.addColorStop(.45,'rgba(190,215,250,.32)');fg.addColorStop(1,'rgba(190,215,250,0)');ctx.fillStyle=fg;ctx.fillRect(0,HOR-30,W,100)}

/* ---------- HUD ---------- */
function heart(x,y,s,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(x,y+6*s);ctx.bezierCurveTo(x-14*s,y-6*s,x-6*s,y-16*s,x,y-7*s);ctx.bezierCurveTo(x+6*s,y-16*s,x+14*s,y-6*s,x,y+6*s);ctx.fill()}
function drawHud(tm){
  var g=G;ctx.save();
  ctx.fillStyle='rgba(6,10,36,.62)';rr(8,8,W-16,52,14);ctx.fill();
  ctx.strokeStyle='rgba(255,200,61,.35)';ctx.lineWidth=1;rr(8.5,8.5,W-17,51,14);ctx.stroke();
  var sc=String(Math.round(g.score));
  txt(sc,22,38,28,'#ffc83d',FONT,'left');
  ctx.font='28px '+FONT;var scw=ctx.measureText(sc).width;
  if(g.mult>1){var bx=28+scw,pul=reduce?1:1+.06*Math.sin(tm*10);ctx.save();ctx.translate(bx+17,28);ctx.scale(pul,pul);
    var bgc=ctx.createLinearGradient(0,-9,0,9);bgc.addColorStop(0,'#ff7aa8');bgc.addColorStop(1,'#d7263d');ctx.fillStyle=bgc;rr(-17,-9,34,18,9);ctx.fill();
    txt('x'+g.mult,0,4.5,12,'#fff',UI,'center',900);ctx.restore()}
  txt('BEST '+Math.max(g.best,Math.round(g.score)),22,53,9,'rgba(230,246,255,.6)',UI,'left',900);
  var cx=W/2,cy=34,r=18,frac=Math.max(0,g.t/60),low=g.t<10&&g.phase==='run';
  ctx.lineWidth=4;ctx.strokeStyle='rgba(255,255,255,.14)';ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.stroke();
  ctx.strokeStyle=low?'#ff4d6d':'#7fe3ff';ctx.lineCap='round';ctx.beginPath();ctx.arc(cx,cy,r,-Math.PI/2,-Math.PI/2+Math.PI*2*frac);ctx.stroke();ctx.lineCap='butt';
  var pulse=low&&!reduce?1+.12*Math.abs(Math.sin(tm*6)):1;
  txt(String(Math.ceil(g.t)),cx,cy+5.5*pulse,16*pulse,low?'#ff8a9a':'#eef8ff',UI,'center',900);
  for(var h=0;h<3;h++){var hx=W-96+h*30;heart(hx,34,1,h<g.hearts?'#ff4d6d':'rgba(255,255,255,.14)');
    if(h<g.hearts){ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.ellipse(hx-4,26,2.5,1.6,-.6,0,7);ctx.fill()}}
  var mx=8,my=66,mw=170,mh=20,f=g.boost>0?g.boost/4:g.meter;
  ctx.fillStyle='rgba(6,10,36,.62)';rr(mx,my,mw,mh,10);ctx.fill();
  if(g.ready&&!reduce){ctx.strokeStyle='rgba(255,200,61,'+(.5+.5*Math.sin(tm*8))+')';ctx.lineWidth=2;rr(mx-1,my-1,mw+2,mh+2,11);ctx.stroke()}
  if(f>0){var mg=ctx.createLinearGradient(mx,0,mx+mw,0);
    if(g.ready||g.boost>0){mg.addColorStop(0,'#ffe9a8');mg.addColorStop(1,'#e39a12')}else{mg.addColorStop(0,'#2fbf9e');mg.addColorStop(1,'#7fe3ff')}
    ctx.fillStyle=mg;rr(mx+2,my+2,Math.max(14,(mw-4)*f),mh-4,8);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.3)';rr(mx+4,my+3,Math.max(8,(mw-8)*f),3,2);ctx.fill()}
  ctx.shadowColor='rgba(0,0,0,.7)';ctx.shadowBlur=3;
  txt(g.boost>0?'JINGLE BOOST':g.ready?(mode==='cam'?'BOOST READY · HANDS UP':'BOOST READY · PRESS B'):'GIFT METER',mx+mw/2,my+14,9.5,'#fff',UI,'center',900);
  ctx.shadowBlur=0;
  var px=8,py=92;
  if(g.magnet>0){ctx.fillStyle='rgba(6,10,36,.62)';rr(px,py,58,26,13);ctx.fill();
    ctx.save();ctx.translate(px+14,py+12);itemMagnet(52,tm);ctx.restore();txt(Math.ceil(g.magnet)+'s',px+40,py+17.5,12,'#7fe3ff',UI,'center',900);px+=64}
  if(g.shield>0){ctx.fillStyle='rgba(6,10,36,.62)';rr(px,py,58,26,13);ctx.fill();
    ctx.save();ctx.translate(px+14,py+12);itemGlobe(56,tm);ctx.restore();txt('x'+g.shield,px+40,py+17.5,12,'#bfe6ff',UI,'center',900)}
  ctx.restore();
}
function drawCamPip(){
  if(mode!=='cam'||!cam.ok)return;
  var w=120,h=90,x=W-w-10,y=68,g=G;
  ctx.save();rr(x,y,w,h,10);ctx.clip();
  ctx.save();ctx.translate(x+w,y);ctx.scale(-1,1);
  try{ctx.drawImage(cam.vid,0,0,w,h)}catch(e){}
  ctx.restore();
  ctx.fillStyle='rgba(6,10,36,.25)';ctx.fillRect(x,y,w,h);
  var mx=function(v){return x+(1-v)*w},my=function(v){return y+v*h};
  if(g&&g.base){var b=g.base,sw=b.sw;
    // lane zones: centre band, and the lean lines for left/right
    ctx.fillStyle='rgba(127,227,255,.12)';ctx.fillRect(mx(b.nx+.35*sw),y,(.7*sw)*w,h);
    ctx.strokeStyle='rgba(127,227,255,.7)';ctx.lineWidth=1;ctx.setLineDash([3,3]);
    [b.nx-.35*sw,b.nx+.35*sw].forEach(function(v){ctx.beginPath();ctx.moveTo(mx(v),y);ctx.lineTo(mx(v),y+h);ctx.stroke()});
    // jump and duck lines for the shoulders
    ctx.strokeStyle='rgba(125,255,176,.8)';ctx.beginPath();ctx.moveTo(x,my(b.y-.28*sw));ctx.lineTo(x+w,my(b.y-.28*sw));ctx.stroke();
    ctx.strokeStyle='rgba(255,154,168,.8)';ctx.beginPath();ctx.moveTo(x,my(b.y+.38*sw));ctx.lineTo(x+w,my(b.y+.38*sw));ctx.stroke();
    ctx.setLineDash([]);
  }
  if(cam.pts){var p=cam.pts;ctx.strokeStyle='#7dffb0';ctx.lineWidth=2;ctx.lineCap='round';
    [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[0,11],[0,12]].forEach(function(bn){var a=p[bn[0]],d=p[bn[1]];if(!a||!d)return;ctx.beginPath();ctx.moveTo(mx(a.x),my(a.y));ctx.lineTo(mx(d.x),my(d.y));ctx.stroke()});
    ctx.fillStyle='#ffc83d';ctx.beginPath();ctx.arc(mx(p[0].x),my(p[0].y),3.5,0,7);ctx.fill();ctx.lineCap='butt'}
  ctx.restore();
  ctx.strokeStyle='#ffc83d';ctx.lineWidth=2;rr(x,y,w,h,10);ctx.stroke();
  var lbl=!cam.cur?'No body seen':['LEFT','CENTRE','RIGHT'][g?g.lane:1]+(g&&g.jt>=0?' · JUMP':g&&g.duck>0?' · DUCK':'');
  ctx.fillStyle='rgba(6,10,36,.75)';rr(x,y+h+4,w,16,8);ctx.fill();
  txt(lbl,x+w/2,y+h+16,10,cam.cur?'#7dffb0':'#ff7a8a',UI,'center',900);
}
function render(dt,tm){
  var shake=(G&&G.shake>0&&!reduce)?(Math.random()-.5)*8:0;
  ctx.save();
  ctx.translate(shake,shake);
  // Keep the Christmas village background unchanged and align the game
  // objects to the road's lower vanishing point.
  var w3=W3();
  if(w3){
    // 3D route: the world canvas underneath draws road, scenery, obstacles and pickups
    ctx.clearRect(-20,-20,W+40,H+40);
    var wr=window.World3D.frame({dt:dt,tm:tm,hasGame:!!(G&&state!=='menu'),dist:G?G.dist:0,obs:G?G.obs:null,PZ:PZ,shake:!!(G&&G.shake>0&&!reduce)});
    if(wr.themeChanged&&G&&state==='play')bigPop(wr.themeName,'#bfe6ff');
  }else if(ENV_READY){
    var running=G&&state==='play'&&G.phase==='run';
    drawScenes();
    if(running)drawRoadFlow(G.off);
  }else{
    drawSky(tm);
    drawGround(G?G.off:tm*.1);
  }
  if(G){
    var items=G.obs.filter(function(o){return !o.done;}).slice().sort(function(a,b){return a.z-b.z;});
    // Correct depth order: distant items behind the runner, near items in front.
    if(!w3)items.forEach(function(o){if(o.z<PZ)drawObj(o,tm);});
    if(state==='play'||state==='pause')drawPlayer(tm);
    if(!w3)items.forEach(function(o){if(o.z>=PZ)drawObj(o,tm);});
  }
  if(!w3)fog();
  if(G&&G.boost>0&&state==='play')drawSpeed(tm);
  drawParts(dt);
  drawSnow(dt);
  vignette();
  if(G&&G.flash>0){ctx.fillStyle='rgba('+G.flashC+','+(G.flash*.5)+')';ctx.fillRect(0,0,W,H)}
  if(G&&state!=='menu'){
    drawHud(tm);drawCamPip();
    G.pops.forEach(function(p){
      var k=p.t/1.1,a=1-k*k;ctx.globalAlpha=Math.max(0,a);
      var sc=p.big&&!reduce?Math.min(1,.6+p.t*4)+(p.t<.25?.15*Math.sin(p.t*12.5):0):1;
      ctx.save();ctx.translate(p.x,p.y-p.t*(p.big?40:60));ctx.scale(sc,sc);
      ctx.lineWidth=4;ctx.strokeStyle='rgba(6,10,36,.75)';ctx.lineJoin='round';
      ctx.font=(p.big?'':'900 ')+p.size+'px '+(p.big?FONT:UI);ctx.textAlign='center';
      ctx.strokeText(p.text,0,0);ctx.fillStyle=p.color;ctx.fillText(p.text,0,0);
      ctx.restore();ctx.globalAlpha=1;
    });
    if(G.phase==='calib'){
      ctx.fillStyle='rgba(6,10,36,.7)';ctx.fillRect(0,0,W,H);
      txt('Raise both hands',W/2,H/2-30,40,'#ffc83d',FONT);
      txt(cam.cur?'Hold for one second to start':'Step back so your upper body is in view',W/2,H/2+4,15,'#e6f6ff',UI,'center',700);
      ['Lean or step LEFT / RIGHT: change lane','Back to the middle: centre lane','Jump: jump  ·  Crouch: duck','Both hands up: boost'].forEach(function(t,i){txt(t,W/2,H/2+130+i*20,13,'#cfe3ff',UI,'center',800)});
      ctx.strokeStyle='rgba(255,255,255,.2)';ctx.lineWidth=8;ctx.beginPath();ctx.arc(W/2,H/2+70,34,0,7);ctx.stroke();
      ctx.strokeStyle='#ffc83d';ctx.lineCap='round';ctx.beginPath();
      ctx.arc(W/2,H/2+70,34,-Math.PI/2,-Math.PI/2+Math.PI*2*G.calib);ctx.stroke();ctx.lineCap='butt';
    }else if(G.phase==='count'){
      ctx.fillStyle='rgba(6,10,36,.42)';ctx.fillRect(0,0,W,H);
      var c=G.count-.2,n=Math.max(1,Math.ceil(c)),fr=c-Math.floor(c),sc2=reduce?1:1+Math.pow(Math.max(0,fr),3)*.6;
      glow(W/2,H/2-10,120,'255,200,61',.25);
      ctx.save();ctx.translate(W/2,H/2+10);ctx.scale(sc2,sc2);ctx.lineWidth=8;
      ctx.strokeStyle='rgba(120,20,30,.85)';ctx.lineJoin='round';ctx.font='120px '+FONT;ctx.textAlign='center';
      ctx.strokeText(String(n),0,30);ctx.fillStyle='#ffc83d';ctx.fillText(String(n),0,30);ctx.restore();
      txt(mode==='cam'&&cam.ok?'Lower your hands and stand neutral':'Get ready',W/2,H/2+86,16,'#e6f6ff',UI,'center',800);
    }
  }
  ctx.restore();
}
/* ---------- confetti (top layer) ---------- */
var conf=[],fxDirty=false;
function confetti(){var cols=['#ffc83d','#e0283f','#2fbf6e','#7fe3ff','#ffffff','#ff8ad0'];
  for(var i=0;i<(reduce?30:150);i++)conf.push({x:Math.random()*W,y:-20-Math.random()*H*.6,vx:(Math.random()-.5)*60,vy:70+Math.random()*120,r:Math.random()*6,vr:(Math.random()-.5)*10,w:4+Math.random()*4,h:7+Math.random()*6,c:cols[i%cols.length]})}
function drawFx(dt){
  if(!conf.length){if(fxDirty){fctx.clearRect(0,0,W,H);fxDirty=false}return}
  fctx.clearRect(0,0,W,H);fxDirty=true;
  for(var i=conf.length-1;i>=0;i--){var p=conf[i];
    p.x+=p.vx*dt+Math.sin(p.y*.04)*25*dt;p.y+=p.vy*dt;p.r+=p.vr*dt;
    if(p.y>H+20){conf.splice(i,1);continue}
    fctx.save();fctx.translate(p.x,p.y);fctx.rotate(p.r);fctx.scale(Math.cos(p.r*1.7),1);fctx.fillStyle=p.c;fctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);fctx.restore()}
}

/* ---------- loop ---------- */
var last=performance.now(),tm=0;
function loop(now){
  var dt=Math.min(.05,(now-last)/1000);last=now;tm+=dt;
  if(mode==='cam')camStep();
  if(mode==='cam'&&state==='menu')drawPreview();
  if(G&&state==='play')update(dt);
  var running=G&&state==='play'&&G.phase==='run';
  if(running&&settings.music&&!mus.playing)musicStart();
  if((!running||!settings.music)&&mus.playing)musicStop();
  musicTick();
  try{render(state==='pause'?0:dt,tm)}catch(e){try{ctx.restore()}catch(_){};if(!loop.warned){loop.warned=1;console.error(e)}}
  drawFx(dt);
  requestAnimationFrame(loop);
}

/* ---------- input ---------- */
var map={ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right',ArrowUp:'jump',w:'jump',W:'jump',' ':'jump',ArrowDown:'duck',s:'duck',S:'duck',b:'boost',B:'boost',Shift:'boost'};
addEventListener('keydown',function(e){
  if(e.target&&e.target.tagName==='INPUT'){if(e.key==='Enter'&&state==='menu'){e.preventDefault();$('start').click()}return}
  if(e.key==='p'||e.key==='P'||e.key==='Escape'){if(state==='play'||state==='pause'){e.preventDefault();act('pause')}return}
  if(e.key==='m'||e.key==='M'){toggleMusic();return}
  var a=map[e.key];if(!a)return;
  if(state==='play'){e.preventDefault();if(!e.repeat||a==='duck')act(a)}
  else if(e.key===' '&&state==='over'&&(document.activeElement===document.body||document.activeElement===$('again'))){e.preventDefault();startRound()}
});
var px0=0,py0=0;
var stage=$('stage');
stage.addEventListener('pointerdown',function(e){px0=e.clientX;py0=e.clientY});
stage.addEventListener('pointerup',function(e){
  if(state!=='play')return;
  var dx=e.clientX-px0,dy=e.clientY-py0;
  if(Math.abs(dx)<20&&Math.abs(dy)<20)return;
  if(Math.abs(dx)>Math.abs(dy))act(dx<0?'left':'right');else act(dy<0?'jump':'duck');
});
document.querySelectorAll('#pad button').forEach(function(b){b.addEventListener('click',function(){act(b.dataset.a)})});
addEventListener('pagehide',function(){stopCamera()});
document.addEventListener('visibilitychange',function(){if(document.hidden&&state==='play')pauseGame()});

function syncToggles(){$('bMusic').setAttribute('aria-pressed',settings.music);$('bSfx').setAttribute('aria-pressed',settings.sfx)}
function toggleMusic(){settings.music=!settings.music;saveSettings();syncToggles();ensureAudio()}
$('bMusic').addEventListener('click',toggleMusic);
$('bSfx').addEventListener('click',function(){settings.sfx=!settings.sfx;saveSettings();syncToggles();ensureAudio();beep(880,.08,'triangle')});
$('bPause').addEventListener('click',function(){act('pause')});
$('resume').addEventListener('click',resumeGame);
$('restart').addEventListener('click',function(){$('pause').hidden=true;startRound()});
$('pMenu').addEventListener('click',toMenu);

$('mKey').addEventListener('click',function(){setMode('key')});
$('mCam').addEventListener('click',function(){setMode('cam')});
function setMode(m){
  mode=m;$('mKey').setAttribute('aria-pressed',m==='key');$('mCam').setAttribute('aria-pressed',m==='cam');
  $('camBox').hidden=m!=='cam';
  var st=$('status');st.className='status';st.textContent='';
  if(m==='cam'&&!cam.ok){
    if(window.isSecureContext===false||camBlockedByFrame()){st.className='status err';st.textContent=camError(new Error(window.isSecureContext===false?'insecure':'frame'))}
  }
}
$('allowCam').addEventListener('click',function(){ensureAudio();requestCamera()});
$('pname').value=settings.name;
$('pname').addEventListener('change',function(){settings.name=$('pname').value.trim().slice(0,14);saveSettings()});
$('start').addEventListener('click',async function(){
  ensureAudio();beep(440,.05);
  settings.name=$('pname').value.trim().slice(0,14);saveSettings();
  if(mode==='cam'&&!cam.ok){
    var ok=await requestCamera();
    if(!ok)return; // stay on menu so the player can read the message and fix it
  }
  startRound();
});
$('again').addEventListener('click',startRound);
$('toMenu').addEventListener('click',toMenu);
syncToggles();
renderBoard($('boardMenu'));
requestAnimationFrame(loop);
window.__br={get G(){return G},cam:cam,act:act,startRound:startRound,endRound:function(){if(G)endRound()}};
})();
