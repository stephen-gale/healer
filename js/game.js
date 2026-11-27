// Game loop, combat, UI and rendering.
// Depends on data.js and sprites.js (loaded first as classic scripts).
const $=s=>document.querySelector(s);
const cv=$('#cv'),cx=cv.getContext('2d');
const rnd=(a,b)=>a+Math.random()*(b-a);


/* ---------- state ---------- */
let S=null,last=0,parts=[],projs=[];
function freshStats(){return {heal:0,over:0,mana:0,absorb:0,time:0};}
function newRun(){S={room:0,known:['mend'],active:'mend',run:freshStats()};intro();}
function startRoom(){
  const R=ROOMS[S.room];
  if(R.unlock&&!S.known.includes(R.unlock))S.known.push(R.unlock);
  S.party=PARTY.map(p=>({...p,hp:p.max,absorb:0,hots:[],flash:0,lunge:0,atk:rnd(0,1.2)}));
  S.enemies=R.enemies.map(e=>({...e,max:e.hp,at:rnd(.4,e.every),flash:0,lunge:0,
    bigT:e.big?e.big.first:0,boltT:e.bolt?4:0,casting:null}));
  S.mana=MAXMANA;S.cast=null;S.gcd=0;S.cd={ward:0};S.lastSpend=-99;S.t=0;S.aoeT=R.aoe?5:0;
  S.stats=freshStats();S.state='play';S.tip=R.tip;S.warn=0;
  $('#roomName').textContent=R.name;buildFrames();buildSpells();$('#ov').hidden=true;
}

/* ---------- UI build ---------- */
function buildFrames(){
  $('#frames').innerHTML=S.party.map((p,i)=>`<div class="fr" data-i="${i}" tabindex="0" role="button" aria-label="Heal ${p.name}">
   <div class="nm" style="color:${p.col}">${p.name}<small>${p.role}</small></div>
   <div class="hp"><div class="f"></div><div class="ab"></div><span class="hot"></span><span class="tx"></span></div></div>`).join('');
  document.querySelectorAll('.fr').forEach(el=>{
    el.addEventListener('pointerdown',()=>tryCast(+el.dataset.i));
    el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tryCast(+el.dataset.i);}});
  });
}
function buildSpells(){
  $('#spells').innerHTML=ORDER.map(k=>{const s=SPELLS[k],lk=!S.known.includes(k);
   return `<button class="sp${lk?' locked':''}" data-k="${k}" ${lk?'disabled':''}><div class="cd"></div><b>${lk?'Locked':s.name}</b><small>${lk?'Learn later':s.desc}</small><small class="cost">${lk?'':s.cost+' mana'}</small></button>`}).join('');
  document.querySelectorAll('.sp').forEach(b=>b.addEventListener('pointerdown',()=>{if(!b.disabled){S.active=b.dataset.k;}}));
}
function floatText(i,txt,col){
  const fr=document.querySelectorAll('.fr')[i];if(!fr)return;
  const d=document.createElement('div');d.className='ft';d.textContent=txt;d.style.color=col;
  d.style.left=(110+Math.random()*120)+'px';d.style.top='6px';fr.appendChild(d);setTimeout(()=>d.remove(),900);
}

/* ---------- combat ---------- */
function spend(c){S.mana-=c;S.lastSpend=S.t;S.stats.mana+=c;}
function tryCast(i){
  if(!S||S.state!=='play')return;const p=S.party[i],k=S.active,sp=SPELLS[k];
  if(p.hp<=0||S.cast||S.gcd>0)return;
  if(S.mana<sp.cost){S.tip='Not enough mana! Stop casting for a few seconds to regenerate faster.';S.warn=1.5;return;}
  if(k==='ward'&&S.cd.ward>0)return;
  if(sp.cast){S.cast={k,i,t:0};return;}
  spend(sp.cost);S.gcd=1;
  if(k==='rejuv'){p.hots=[{rem:sp.dur,acc:0,per:sp.hot/sp.dur}];sparkle(p,'#5ee08a',6);}
  if(k==='ward'){p.absorb=sp.absorb;S.cd.ward=sp.cd;sparkle(p,'#cfe3ff',10);}
}
function heal(p,amt){
  if(p.hp<=0)return;const i=S.party.indexOf(p),eff=Math.min(amt,p.max-p.hp);
  p.hp+=eff;S.stats.heal+=eff;S.stats.over+=amt-eff;
  floatText(i,eff>0?'+'+Math.round(eff):'overheal',eff>0?'#5ee08a':'#8a8f99');
}
function hurt(p,amt){
  if(p.hp<=0)return;const i=S.party.indexOf(p);amt=Math.round(amt);
  if(p.absorb>0){const a=Math.min(p.absorb,amt);p.absorb-=a;amt-=a;S.stats.absorb+=a;if(a)floatText(i,'absorb '+a,'#cfe3ff');}
  if(amt<=0)return;p.hp-=amt;p.flash=.12;floatText(i,'-'+amt,'#ff7070');
  if(p.hp<=0){p.hp=0;p.hots=[];p.absorb=0;floatText(i,'DIED','#ff4040');}
}
function sparkle(p,col,n){for(let k=0;k<n;k++)parts.push({x:p.x+rnd(-8,8),y:p.y-rnd(4,28),vx:rnd(-6,6),vy:rnd(-22,-8),life:rnd(.5,.9),col});}

function tick(dt){
  S.t+=dt;S.stats.time+=dt;
  const focus=S.t-S.lastSpend>4;
  S.mana=Math.min(MAXMANA,S.mana+(focus?24:5)*dt);
  S.gcd=Math.max(0,S.gcd-dt);S.cd.ward=Math.max(0,S.cd.ward-dt);S.warn=Math.max(0,S.warn-dt);
  if(S.cast){const sp=SPELLS[S.cast.k];S.cast.t+=dt;
    if(S.cast.t>=sp.cast){const p=S.party[S.cast.i];
      if(S.mana>=sp.cost){spend(sp.cost);if(p.hp>0){heal(p,sp.heal);sparkle(p,'#5ee08a',12);}}S.cast=null;S.gcd=.3;}}
  for(const p of S.party){p.flash=Math.max(0,p.flash-dt);p.lunge=Math.max(0,p.lunge-dt);
    for(const h of p.hots){h.rem-=dt;h.acc+=dt;while(h.acc>=1&&h.rem>-1){h.acc-=1;heal(p,h.per);}}
    p.hots=p.hots.filter(h=>h.rem>0);}
  const alive=S.enemies.filter(e=>e.hp>0),tgt=alive[0];
  if(tgt){for(const p of S.party){if(p.hp<=0||!p.dps)continue;tgt.hp-=p.dps*dt;
      p.atk-=dt;if(p.atk<=0){p.atk=1.2;if(p.melee)p.lunge=.18;else projs.push({x:p.x+6,y:p.y-16,tx:tgt.x,ty:tgt.y-16,t:0,col:p.cls==='mage'?'#7fe0ff':'#e8d27a'});}}
    if(tgt.hp<=0){tgt.hp=0;}}
  const tank=S.party[0];
  for(const e of alive){e.flash=Math.max(0,e.flash-dt);e.lunge=Math.max(0,e.lunge-dt);
    e.at-=dt;if(e.at<=0&&!e.casting){e.at=e.every;e.lunge=.2;hurt(tank,rnd(...e.hit));}
    if(e.big){if(e.casting){e.casting.t+=dt;if(e.casting.t>=e.big.cast){e.casting=null;e.bigT=e.big.every;e.lunge=.35;hurt(tank,e.big.dmg);shake=.3;}}
      else{e.bigT-=dt;if(e.bigT<=0){e.casting={t:0};S.tip='⚠ Gorvak is winding up Crushing Blow on Brom!';S.warn=e.big.cast;}}}
    if(e.bolt){e.boltT-=dt;if(e.boltT<=0){e.boltT=e.bolt.every;const pool=S.party.slice(1).filter(p=>p.hp>0);
      if(pool.length){const v=pool[Math.floor(Math.random()*pool.length)];projs.push({x:e.x-10,y:e.y-40,tx:v.x,ty:v.y-14,t:0,col:'#b04aff',hit:()=>hurt(v,rnd(...e.bolt.dmg))});}}}
  }
  const R=ROOMS[S.room];
  if(R.aoe&&alive.length){S.aoeT-=dt;if(S.aoeT<=0){S.aoeT=R.aoe.every;S.party.forEach(p=>hurt(p,rnd(...R.aoe.dmg)));
    for(let k=0;k<30;k++)parts.push({x:rnd(30,140),y:rnd(70,130),vx:rnd(-10,10),vy:rnd(-20,-5),life:rnd(.5,1),col:'#d07aa0'});}
    else if(S.aoeT<2&&S.warn<=0){S.tip='Spore Burst incoming! Get Rejuvenate on people now.';S.warn=S.aoeT;}}
  if(S.warn<=0)S.tip=R.tip;
  if(tank.hp<=0||S.party[4].hp<=0)return end('wipe');
  if(!S.enemies.some(e=>e.hp>0))return end('clear');
}

/* ---------- end states ---------- */
function statsHTML(st){const tot=st.heal+st.over,oh=tot?Math.round(st.over/tot*100):0;
  return `<div class="stats"><span>Healing done</span><span>${Math.round(st.heal)}</span><span>Overhealing</span><span>${oh}%</span><span>Damage absorbed</span><span>${Math.round(st.absorb)}</span><span>Mana spent</span><span>${Math.round(st.mana)}</span><span>Time</span><span>${Math.round(st.time)}s</span></div>`;}
function end(kind){
  S.state='over';S.cast=null;const st=S.stats;
  for(const k of ['heal','over','mana','absorb','time'])S.run[k]+=st[k];
  const ov=$('#ov');let h='';
  if(kind==='wipe'){const who=S.party[0].hp<=0?'Brom, your tank, has fallen.':'You died, and nobody heals the healer.';
    h=`<h2>Party wiped</h2><p>${who}</p>${statsHTML(st)}<p>Tip: keep mana in reserve for the big hits. Below 4 seconds of casting, you're on slow regen.</p><button class="btn" id="go">Try the room again</button>`;}
  else if(S.room<ROOMS.length-1){const nx=ROOMS[S.room+1],sp=SPELLS[nx.unlock];
    h=`<h2>Room cleared!</h2>${statsHTML(st)}<div class="newspell"><b>New spell: ${sp.name}</b><p>${nx.unlock==='rejuv'?'Instant and cheap. Heals 250 over 10 seconds. Good for keeping the whole group topped up.':'Instant shield that absorbs 320 damage. Cast it on Brom before Crushing Blow lands.'}</p></div><button class="btn" id="go">Enter ${nx.name.split(' · ')[0]}</button>`;S.room++;}
  else h=`<h2>Gorvak defeated!</h2><p>The dungeon is cleared. Your party lives to loot another day.</p>${statsHTML(S.run)}<button class="btn" id="go">Run it again</button>`;
  ov.innerHTML=`<div class="card">${h}</div>`;ov.hidden=false;
  $('#go').onclick=()=>{if(kind!=='wipe'&&S.room===ROOMS.length-1&&!S.enemies.some(e=>e.hp>0)&&ov.innerHTML.includes('defeated'))newRun();else startRoom();};
}
function intro(){
  const ov=$('#ov');ov.hidden=false;
  ov.innerHTML=`<div class="card"><h2>Dungeon Healer</h2><p>Five go in. You're the reason they come out.</p>
  <ul><li>Your party fights on its own. Your only job is to keep them alive.</li>
  <li>If the <b>tank</b> or <b>you</b> die, the party wipes.</li>
  <li>Mana regenerates slowly while you're casting and <b style="color:#8fc8ff">5× faster</b> after 4 seconds without casting. Only heal when it counts.</li>
  <li>Clear 2 rooms and a boss, and learn a new spell after each room.</li></ul>
  <button class="btn" id="go">Enter the dungeon</button></div>`;
  $('#go').onclick=startRoom;
}

/* ---------- render ---------- */
let shake=0;const torches=[[30,40],[120,36],[210,40]];
function drawScene(dt){
  cx.save();if(shake>0){shake-=dt;cx.translate(rnd(-2,2),rnd(-2,2));}
  cx.fillStyle='#231d2e';cx.fillRect(0,0,240,72);
  for(let y=0;y<72;y+=8)for(let x=(y/8%2)*8;x<240;x+=16){cx.fillStyle='#2c2539';cx.fillRect(x,y,15,7);cx.fillStyle='#1a1522';cx.fillRect(x,y+7,16,1);}
  for(let y=72;y<150;y+=10)for(let x=0;x<240;x+=12){cx.fillStyle=((x/12+y/10)%2)?'#3a3045':'#332a3d';cx.fillRect(x,y,12,10);}
  cx.fillStyle='#120e18';cx.fillRect(0,70,240,3);
  const t=performance.now()/1000;
  for(const [tx,ty] of torches){const f=Math.sin(t*12+tx)*1.2;
    const g=cx.createRadialGradient(tx,ty,1,tx,ty,34+f*2);g.addColorStop(0,'#f2a54166');g.addColorStop(1,'#f2a54100');cx.fillStyle=g;cx.fillRect(tx-40,ty-40,80,80);
    cx.fillStyle='#5a3a1e';cx.fillRect(tx-1,ty,3,8);cx.fillStyle='#f2a541';cx.fillRect(tx-2,ty-4-f,5,5);cx.fillStyle='#fff1a8';cx.fillRect(tx-1,ty-3-f,2,3);}
  if(!S||!S.party){cx.restore();return;}
  const ents=[...S.party.map(p=>({p,party:1})),...S.enemies.map(p=>({p,party:0}))].sort((a,b)=>a.p.y-b.p.y);
  for(const {p,party} of ents){
    const dead=p.hp<=0;cx.globalAlpha=dead?.3:1;
    cx.fillStyle='#0006';cx.beginPath();cx.ellipse(p.x,p.y+1,p.k==='ogre'?20:9,3,0,0,7);cx.fill();
    if(party){const lx=p.x+(p.lunge>0?Math.sin(p.lunge/.18*Math.PI)*6:0);
      if(p.cls==='healer'&&S.cast){cx.fillStyle='#5ee08a33';cx.beginPath();cx.ellipse(p.x,p.y,14,5,0,0,7);cx.fill();}
      if(p.absorb>0){cx.strokeStyle='#cfe3ffaa';cx.lineWidth=1;cx.beginPath();cx.ellipse(lx,p.y-14,12,17,0,0,7);cx.stroke();}
      const b=sprite(HUMAN,PAL[p.cls],lx,p.y,2,false,p.flash>0?'#fff':dead?'#666':null);
      weapon(p.cls,b.ox,b.oy,lx);}
    else{if(dead){cx.globalAlpha=.25;}
      const lx=p.x-(p.lunge>0?Math.sin(p.lunge/.2*Math.PI)*8:0);
      const map=p.k==='gob'?GOB:p.k==='shroom'?SHROOM:HUMAN,px=p.k==='ogre'?4:2;
      const b=sprite(map,PAL[p.k],lx,p.y,px,true,p.flash>0?'#fff':null);
      if(p.k==='ogre'){cx.fillStyle='#5a4030';cx.fillRect(b.ox-6,b.oy+20,6,30);cx.fillStyle='#8a8a8a';cx.fillRect(b.ox-12,b.oy+12,18,12);
        if(p.casting){cx.fillStyle='#f2a54155';cx.beginPath();cx.arc(b.ox-3,b.oy+18,10+Math.sin(t*20)*2,0,7);cx.fill();}}
      if(!dead){cx.fillStyle='#000';cx.fillRect(lx-10,b.oy-5,20,3);cx.fillStyle='#e04646';cx.fillRect(lx-10,b.oy-5,20*p.hp/p.max,3);}}
    cx.globalAlpha=1;}
  for(const pr of projs){pr.t+=dt*3;const x=pr.x+(pr.tx-pr.x)*pr.t,y=pr.y+(pr.ty-pr.y)*pr.t;cx.fillStyle=pr.col;cx.fillRect(x-2,y-1,4,3);}
  projs=projs.filter(pr=>{if(pr.t>=1){if(pr.hit&&S.state==='play')pr.hit();return false;}return true;});
  for(const q of parts){q.life-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;cx.globalAlpha=Math.max(0,q.life);cx.fillStyle=q.col;cx.fillRect(q.x,q.y,2,2);}
  cx.globalAlpha=1;parts=parts.filter(q=>q.life>0);cx.restore();
}
function renderUI(){
  if(!S||!S.party)return;
  const frs=document.querySelectorAll('.fr');
  S.party.forEach((p,i)=>{const el=frs[i];if(!el)return;const pct=p.hp/p.max*100,ab=Math.min(p.absorb/p.max*100,100-pct);
    const f=el.querySelector('.f');f.style.width=pct+'%';f.style.background=pct>50?'linear-gradient(#5fd07a,#2f8a45)':pct>25?'linear-gradient(#e2c34a,#a78a1d)':'linear-gradient(#ea6060,#a32a2a)';
    const a=el.querySelector('.ab');a.style.left=pct+'%';a.style.width=(p.absorb>0?Math.max(ab,2):0)+'%';
    el.querySelector('.tx').textContent=p.hp>0?Math.ceil(p.hp)+' / '+p.max:'DEAD';
    el.querySelector('.hot').textContent=p.hots.length?'❋ '+Math.ceil(p.hots[0].rem):'';
    el.classList.toggle('dead',p.hp<=0);el.classList.toggle('low',p.hp>0&&pct<30);el.classList.toggle('casting',!!S.cast&&S.cast.i===i);});
  const alive=S.enemies.reduce((s,e)=>s+e.hp,0),mx=S.enemies.reduce((s,e)=>s+e.max,0);
  $('#enemyBar i').style.width=(alive/mx*100)+'%';
  const boss=S.enemies.find(e=>e.casting),bc=$('#bossCast');
  if(boss&&S.state==='play'){bc.style.display='block';bc.querySelector('span').textContent='Crushing Blow';bc.querySelector('b').style.width=(boss.casting.t/boss.big.cast*100)+'%';}else bc.style.display='none';
  const tip=$('#tip');tip.textContent=S.tip;tip.classList.toggle('warn',S.warn>0);
  const ci=$('#castbar i'),cs=$('#castbar span');
  if(S.cast){const sp=SPELLS[S.cast.k];ci.style.width=(S.cast.t/sp.cast*100)+'%';cs.textContent=sp.name+' → '+S.party[S.cast.i].name;}else{ci.style.width='0';cs.textContent='';}
  $('#mana i').style.width=(S.mana/MAXMANA*100)+'%';$('#mana span').textContent=Math.floor(S.mana)+' / '+MAXMANA+' mana';
  const focus=S.t-S.lastSpend>4&&S.mana<MAXMANA;$('#mana').classList.toggle('focus',focus);
  $('#manaNote').textContent=S.mana>=MAXMANA?'Mana full':focus?'Fast regen: you haven\'t cast for 4 seconds':'Slow regen: casting recently';
  document.querySelectorAll('.sp').forEach(b=>{const k=b.dataset.k,sp=SPELLS[k];if(b.disabled)return;
    b.classList.toggle('on',S.active===k);b.classList.toggle('oom',S.mana<sp.cost);
    const cd=b.querySelector('.cd');if(k==='ward'&&S.cd.ward>0){cd.style.display='block';cd.style.transform=`scaleY(${S.cd.ward/sp.cd})`;}else cd.style.display='none';});
}
function loop(ts){const dt=Math.min(.05,(ts-last)/1000||0);last=ts;
  if(S&&S.state==='play')tick(dt);drawScene(dt);renderUI();requestAnimationFrame(loop);}
newRun();requestAnimationFrame(loop);