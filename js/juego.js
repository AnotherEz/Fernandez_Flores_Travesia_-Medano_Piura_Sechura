// ═══════════════════════════════════════════════════════════════
//  TRAVESÍA 4×4 – MÉDANOS DE SECHURA  v5
//  Archivo: js/juego.js
//
//  Cambios v5:
//  · Nivel 1: terreno con curvas más suaves y anchas (las ondas
//    más cortas ahora miden ~224 px, más del doble del ancho de
//    la camioneta de 90 px, antes había ondas de ~74 px).
//  · Nivel 1: los obstáculos guardan su posición en coordenadas
//    de MUNDO (worldX fijo) y se anclan exactamente a la cresta
//    de la duna con textBaseline='bottom'. Ya no "flotan" ni se
//    hunden en la arena.
//  · Nivel 1: separación mínima entre obstáculos y bonus de +15
//    puntos por cada obstáculo esquivado.
//  · Nivel 2: la pausa ahora detiene de verdad la animación y la
//    barra de gas; HUD más claro (Fase y tiempo separados);
//    barra de tiempo visible en el canvas en fases 1 y 2; las
//    ruedas giran durante el escape.
// ═══════════════════════════════════════════════════════════════

// ── utilidades ────────────────────────────────────────────────
function show(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}
function goHome(){pauseSet(false);stopAll();SFX.bgStop();show('s-start');}
function flashDmg(){
  const f=document.getElementById('flash');
  f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
function rnd(n){return Math.floor(Math.random()*n);}

const FACTS=[
  "🌵 Los Médanos de Sechura son el desierto de arena más grande de Sudamérica.",
  "🦎 El lagarto de los médanos puede correr a 25 km/h sobre la arena.",
  "🌊 El desierto de Sechura llega hasta el océano Pacífico al oeste.",
  "🦊 El zorro de Sechura (Lycalopex sechurae) es especie única de Piura.",
  "☀️ Piura supera los 40°C en verano — ¡cuidado con el motor!",
  "🏜️ Las dunas de Sechura alcanzan hasta 100 metros de altura.",
  "🚙 Los safaris 4×4 en los médanos son un atractivo turístico de Piura.",
];

const cv  = document.getElementById('cv');
const ctx = cv.getContext('2d');
const CW=800, CH=400;   // resolución real del canvas

let G={};
let animID=null;
let paused=false;
let curLvl=1;
let nextAct=1;

function stopAll(){
  cancelAnimationFrame(animID); animID=null;
  if(G&&G.timerID) clearInterval(G.timerID);
}
function pauseSet(v){paused=v; document.getElementById('ov').className=v?'on':'';}
function togglePause(){
  if(!document.getElementById('s-game').classList.contains('active')) return;
  paused=!paused;
  document.getElementById('ov').className=paused?'on':'';
  if(!paused && animID===null){
    animID=requestAnimationFrame(curLvl===1?loop1:loop2);
  }
}

// ── controles de teclado ──────────────────────────────────────
document.addEventListener('keydown',e=>{
  if((e.code==='Space'||e.key==='ArrowUp')&&curLvl===1){e.preventDefault();doJump();}
  if(e.code==='Escape') togglePause();
  if(curLvl===2&&G.phase===2&&(e.code==='Space'||e.key==='ArrowUp')){e.preventDefault();G.gasHeld=true;}
});
document.addEventListener('keyup',e=>{
  if(curLvl===2) G.gasHeld=false;
});

// botón saltar (nivel 1)
const jbtn=document.getElementById('jumpbtn');
jbtn.addEventListener('mousedown', doJump);
jbtn.addEventListener('touchstart',e=>{e.preventDefault();doJump();},{passive:false});

// botón de gas (nivel 2, fase 3)
const gbtn=document.getElementById('gasbtn');
gbtn.addEventListener('mousedown', ()=>{if(G.phase===2) G.gasHeld=true;});
gbtn.addEventListener('touchstart',e=>{e.preventDefault();if(G.phase===2) G.gasHeld=true;},{passive:false});
document.addEventListener('mouseup', ()=>{G.gasHeld=false;});
document.addEventListener('touchend',()=>{G.gasHeld=false;});

// clic / arrastre en el canvas (nivel 2)
cv.addEventListener('mousedown', cvDown);
cv.addEventListener('mousemove', cvMove);
cv.addEventListener('mouseup',   cvUp);
cv.addEventListener('touchstart',e=>{e.preventDefault();const t=e.touches[0];cvDown({clientX:t.clientX,clientY:t.clientY});},{passive:false});
cv.addEventListener('touchmove', e=>{e.preventDefault();const t=e.touches[0];cvMove({clientX:t.clientX,clientY:t.clientY});},{passive:false});
cv.addEventListener('touchend',  ()=>cvUp());

function evXY(e){
  const r=cv.getBoundingClientRect();
  return{mx:(e.clientX-r.left)*(CW/r.width), my:(e.clientY-r.top)*(CH/r.height)};
}

function startLevel(n){
  curLvl=n; stopAll(); pauseSet(false);
  document.getElementById('trow1').style.display  = n===1?'flex':'none';
  document.getElementById('l2panel').style.display= n===2?'block':'none';
  document.getElementById('gasrow').style.display = 'none';
  document.getElementById('tempbar').style.display= n===1?'flex':'none';
  document.getElementById('hud-lvl').textContent  = n===1?'Nivel 1':'Nivel 2';
  SFX.bgStart();
  if(n===1) initL1(); else initL2();
  show('s-game');
}

// ═══════════════════════════════════════════════════════════════
//  NIVEL 1 – RUNNER POR LAS DUNAS
// ═══════════════════════════════════════════════════════════════

// Genera el terreno como un array de alturas, una por píxel de
// "mundo". CORRECCIÓN: las frecuencias ahora son más bajas para
// que las dunas sean anchas y suaves en relación al carro (90 px):
//   onda larga  → periodo ≈ 1140 px
//   onda media  → periodo ≈  480 px
//   onda corta  → periodo ≈  224 px  (antes ~74 px, más angosta
//                                     que el propio carro)
function buildTerrain(len){
  const arr=new Float32Array(len);
  const BASE=CH*0.62;
  const p1=Math.random()*Math.PI*2, p2=Math.random()*Math.PI*2, p3=Math.random()*Math.PI*2;
  for(let i=0;i<len;i++){
    arr[i]= BASE
      + Math.sin(i*0.0055+p1)*58   // dunas grandes, suaves
      + Math.sin(i*0.0120+p2)*24   // ondas medianas
      + Math.sin(i*0.0260+p3)*8;   // rugosidad ligera
  }
  return arr;
}

const TERRAIN_LEN=40000;  // píxeles de mundo (sobra para 2 min)

const OBS_TYPES=[
  {em:'🪨',w:44,h:34},
  {em:'🌵',w:30,h:56},
  {em:'🦎',w:52,h:24},
];

// ── configuración nivel 1 ──
const L1_TIME  = 90;    // segundos (antes 120 — más ágil)
// Tasa de calentamiento por frame @60fps.
// 0.020 → llega a 100% en ~83s si no se recogen bidones.
// Con bidones 💧 (cada ~20s de recorrido) es raro que explote.
const TEMP_RATE = 0.020;

function initL1(){
  const terrain=buildTerrain(TERRAIN_LEN);

  G={
    terrain,
    idx:0,
    idxFrac:0,
    speed:3.8,
    lives:3,
    timeLeft:L1_TIME,
    score:0,
    bonus:0,
    gameOver:false,
    won:false,
    temp:8,
    invincible:0,
    car:{screenX:110, y:0, vy:0, onGround:true, w:90, h:40},
    obstacles:[],     // worldX fijo
    coolItems:[],     // bidones de agua 💧 (worldX fijo)
    nextSpawnWX:0,
    nextCoolWX:0,
    clouds:[
      {x:100,y:45,s:1.0},{x:310,y:33,s:0.8},
      {x:530,y:52,s:1.1},{x:720,y:40,s:0.7},
    ],
  };

  G.nextSpawnWX = CW + 480 + rnd(200);
  // primer bidón aparece a los ~6-10 segundos (≈ 1300-1800 px de recorrido)
  G.nextCoolWX  = CW + 900 + rnd(500);

  G.car.y = terrain[G.car.screenX] - G.car.h;
  updateHud1();

  G.timerID=setInterval(()=>{
    if(paused||G.gameOver||G.won) return;
    G.timeLeft--;
    updateHud1();
    if(G.timeLeft<=0) winL1();
  },1000);

  animID=requestAnimationFrame(loop1);
}

function doJump(){
  if(!G||G.gameOver||G.won||paused||curLvl!==1) return;
  if(G.car.onGround){G.car.vy=-15; G.car.onGround=false; SFX.salto();}
}

function loop1(){
  if(paused||G.gameOver||G.won){animID=null;return;}
  updateL1();
  drawL1();
  animID=requestAnimationFrame(loop1);
}

function getH(idx){
  const i=Math.min(Math.max(0,Math.round(idx)), TERRAIN_LEN-1);
  return G.terrain[i];
}

function updateL1(){
  // velocidad crece hasta el 60% del tiempo
  G.speed = Math.min(8, 3.8 + (L1_TIME-G.timeLeft)*0.033);

  // avanzar el scroll
  G.idxFrac += G.speed;
  const step = Math.floor(G.idxFrac);
  G.idxFrac -= step;
  G.idx += step;
  if(G.idx >= TERRAIN_LEN-CW-10) winL1();

  // nubes
  G.clouds.forEach(c=>{c.x-=G.speed*0.14*c.s; if(c.x<-140) c.x=CW+60;});

  // ── TEMPERATURA DEL MOTOR ──
  // Sube lento (TEMP_RATE). Si llega a 100% y no estás invencible: vida perdida.
  G.temp=Math.min(100, G.temp + TEMP_RATE);
  if(G.temp>=100 && G.invincible===0){
    G.temp=15;
    hitPlayer('🔥 ¡Motor fundido por el calor del desierto!');
  }

  // suelo bajo la camioneta
  const worldX = G.idx + G.car.screenX;
  const groundY = getH(worldX + G.car.w/2);
  const floorY  = groundY - G.car.h;

  // física del salto
  if(!G.car.onGround){
    G.car.vy += 0.75;
    G.car.y  += G.car.vy;
    if(G.car.y >= floorY){
      G.car.y=floorY; G.car.vy=0; G.car.onGround=true;
    }
  } else {
    G.car.y += (floorY - G.car.y)*0.3;
  }

  // ── SPAWN DE OBSTÁCULOS ──
  if(G.idx + CW + 60 >= G.nextSpawnWX){
    const t=OBS_TYPES[rnd(OBS_TYPES.length)];
    G.obstacles.push({em:t.em, w:t.w, h:t.h, worldX:G.nextSpawnWX, passed:false});
    const dif = Math.floor((L1_TIME-G.timeLeft)/20)*40;
    G.nextSpawnWX += Math.max(300, 520-dif) + rnd(360);
  }

  // ── SPAWN DE BIDONES DE AGUA 💧 ──
  // Aparecen cada ~20-30 segundos de recorrido a velocidad media (~5 px/frame)
  // = cada ~7200-10800 px de mundo (más que suficiente para enfriar antes del
  // siguiente punto caliente).
  if(G.idx + CW + 60 >= G.nextCoolWX){
    G.coolItems.push({worldX:G.nextCoolWX, w:36, h:36, collected:false});
    // separación entre bidones: ~18-28 segundos de juego a velocidad media
    G.nextCoolWX += 6000 + rnd(5000);
  }

  // ── POSICIÓN EN PANTALLA Y COLISIÓN OBSTÁCULOS ──
  G.obstacles = G.obstacles.filter(ob=>{
    const sx = ob.worldX - G.idx;
    ob.screenX = sx;
    const obGround = getH(ob.worldX + ob.w/2);
    ob.screenY = obGround - ob.h;

    if(!ob.passed && sx + ob.w < G.car.screenX){
      ob.passed=true;
      G.bonus += 15;
    }

    if(G.invincible===0){
      const mg=9;
      const cx=G.car.screenX, cy=G.car.y, cw2=G.car.w, ch2=G.car.h;
      if(sx+ob.w-mg > cx+mg && sx+mg < cx+cw2-mg &&
         ob.screenY+ob.h-mg > cy+mg && ob.screenY+mg < cy+ch2){
        hitPlayer('💥 ¡Chocaste con un obstáculo!');
      }
    }
    return sx > -80;
  });

  // ── POSICIÓN EN PANTALLA Y COLISIÓN BIDONES ──
  G.coolItems = G.coolItems.filter(ci=>{
    if(ci.collected) return false;
    const sx = ci.worldX - G.idx;
    ci.screenX = sx;
    const ciGround = getH(ci.worldX + ci.w/2);
    ci.screenY = ciGround - ci.h;

    // el jugador recoge el bidón si el carro lo toca (sin necesidad de saltar)
    const cx=G.car.screenX, cy=G.car.y, cw2=G.car.w, ch2=G.car.h;
    if(sx+ci.w > cx && sx < cx+cw2 && ci.screenY+ci.h > cy && ci.screenY < cy+ch2){
      ci.collected=true;
      G.temp = Math.max(0, G.temp - 55);  // enfría bastante (55 puntos)
      G.bonus += 10;                        // bonus por recoger
      SFX.agua();
      return false;
    }
    return sx > -80;
  });

  if(G.invincible>0) G.invincible--;
  G.score = Math.floor(G.idx/40) + G.bonus;
  updateHud1();
}

function hitPlayer(reason){
  if(G.invincible>0) return;
  G.lives--;
  G.invincible=110;
  G.temp=12;
  flashDmg();
  SFX.choque();
  updateHud1();
  if(G.lives<=0){G.gameOver=true; stopAll(); drawL1(); showResult(false,reason,1);}
}

function updateHud1(){
  const m=Math.floor(G.timeLeft/60), s=G.timeLeft%60;
  document.getElementById('hud-t').textContent=`⏱ ${m}:${s<10?'0':''}${s}`;
  document.getElementById('hud-sc').textContent=`⭐ ${G.score}`;
  document.getElementById('hud-lv').textContent='❤️'.repeat(G.lives)+'🖤'.repeat(Math.max(0,3-G.lives));
  const fill=document.getElementById('tfill'), lbl=document.getElementById('tlbl');
  fill.style.width=G.temp+'%';
  if(G.temp<40){fill.style.background='#27ae60';lbl.textContent='Normal';lbl.style.color='#2ecc71';}
  else if(G.temp<72){fill.style.background='#f39c12';lbl.textContent='Caliente';lbl.style.color='#f39c12';}
  else{fill.style.background='#e74c3c';lbl.textContent='¡Peligro!';lbl.style.color='#e74c3c';}
}

function winL1(){if(G.won)return; G.won=true; stopAll(); showResult(true,'¡Sobreviviste los Médanos! Continúa al Nivel 2.',1);}

// ── DIBUJO NIVEL 1 ─────────────────────────────────────────────
function drawL1(){
  // cielo
  const sky=ctx.createLinearGradient(0,0,0,CH);
  sky.addColorStop(0,'#0d3d63'); sky.addColorStop(0.28,'#1a6fa8');
  sky.addColorStop(0.52,'#5bb3e8'); sky.addColorStop(0.70,'#e8d080');
  sky.addColorStop(1,'#c8922b');
  ctx.fillStyle=sky; ctx.fillRect(0,0,CW,CH);

  // sol
  ctx.fillStyle='#ffe066';
  ctx.beginPath(); ctx.arc(CW-65,50,32,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='rgba(255,224,80,.18)';
  ctx.beginPath(); ctx.arc(CW-65,50,50,0,Math.PI*2); ctx.fill();

  // nubes
  G.clouds.forEach(c=>drawCloud(c.x,c.y,c.s));

  // dunas de fondo
  drawBgDunes(G.idx*0.1, CH*0.50,'rgba(130,85,18,.30)',0.006,50);
  drawBgDunes(G.idx*0.2, CH*0.56,'rgba(155,105,25,.35)',0.010,36);

  // terreno principal
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, CH);
  for(let sx=0; sx<=CW; sx+=2){
    ctx.lineTo(sx, getH(G.idx+sx));
  }
  ctx.lineTo(CW, CH); ctx.closePath();
  const tg=ctx.createLinearGradient(0,CH*0.45,0,CH);
  tg.addColorStop(0,'#e8c060'); tg.addColorStop(0.3,'#c8922b');
  tg.addColorStop(0.7,'#a0701a'); tg.addColorStop(1,'#7a5010');
  ctx.fillStyle=tg; ctx.fill();

  // línea de cresta
  ctx.beginPath(); ctx.strokeStyle='rgba(255,220,80,.45)'; ctx.lineWidth=2.5;
  for(let sx=0; sx<=CW; sx+=2){
    const y=getH(G.idx+sx);
    sx===0?ctx.moveTo(0,y):ctx.lineTo(sx,y);
  }
  ctx.stroke();
  ctx.restore();

  // textura de la arena
  ctx.strokeStyle='rgba(190,140,35,.28)'; ctx.lineWidth=1.2;
  for(let i=0;i<5;i++){
    const bx=((i*160-(G.idx*0.7))%(CW+200))-100;
    const by=getH(G.idx+Math.max(0,bx))+14;
    ctx.beginPath();
    ctx.moveTo(bx,by); ctx.bezierCurveTo(bx+22,by+7,bx+48,by+3,bx+70,by+10);
    ctx.stroke();
  }

  // barra de progreso del tiempo
  const pct=Math.min((L1_TIME-G.timeLeft)/L1_TIME,1);
  ctx.fillStyle='rgba(0,0,0,.32)'; rr(8,8,CW-16,9,5); ctx.fill();
  ctx.fillStyle=pct<.6?'#27ae60':pct<.85?'#f39c12':'#e74c3c';
  if(pct>0){rr(8,8,(CW-16)*pct,9,5); ctx.fill();}
  ctx.fillStyle='rgba(255,255,255,.65)'; ctx.font='10px Nunito,sans-serif';
  ctx.textAlign='center'; ctx.fillText('⏱ tiempo restante',CW/2,22); ctx.textAlign='left';

  // BIDONES DE AGUA 💧 (se recogen para enfriar el motor)
  ctx.save();
  ctx.textAlign='center';
  ctx.textBaseline='bottom';
  G.coolItems.forEach(ci=>{
    if(ci.screenX < -60 || ci.screenX > CW+10) return;
    const groundY = ci.screenY + ci.h;
    // brillo de fondo (llama la atención)
    ctx.fillStyle='rgba(0,180,255,.22)';
    ctx.beginPath();
    ctx.arc(ci.screenX+ci.w/2, groundY-ci.h/2, ci.w*0.72, 0, Math.PI*2);
    ctx.fill();
    // sombra
    ctx.fillStyle='rgba(0,0,0,.15)';
    ctx.beginPath();
    ctx.ellipse(ci.screenX+ci.w/2, groundY+2, ci.w*0.4, 3.5, 0, 0, Math.PI*2);
    ctx.fill();
    // emoji
    ctx.font=`${ci.h}px serif`;
    ctx.fillText('💧', ci.screenX+ci.w/2, groundY+3);
  });
  ctx.restore();
  ctx.textBaseline='alphabetic';

  // OBSTÁCULOS — anclados exactamente a la cresta de su duna
  ctx.save();
  ctx.textAlign='center';
  ctx.textBaseline='bottom';
  G.obstacles.forEach(ob=>{
    if(ob.screenX < -80 || ob.screenX > CW+10) return;
    const groundY = ob.screenY + ob.h;        // pie del obstáculo = suelo
    // sombra para "asentar" el obstáculo en la arena
    ctx.fillStyle='rgba(0,0,0,.18)';
    ctx.beginPath();
    ctx.ellipse(ob.screenX+ob.w/2, groundY+2, ob.w*0.45, 4, 0, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle='#000';
    ctx.font=`${ob.h}px serif`;
    ctx.fillText(ob.em, ob.screenX+ob.w/2, groundY+3);
  });
  ctx.restore();
  ctx.textBaseline='alphabetic';

  // camioneta (parpadea si está invencible)
  if(G.invincible===0 || Math.floor(G.invincible/7)%2===0){
    drawCar(G.car.screenX, G.car.y, G.car.w, G.car.h);
  }

  // humo si el motor está caliente
  if(G.temp>62) drawSmoke(G.car.screenX+G.car.w*0.65, G.car.y);

  if(G.gameOver){
    ctx.fillStyle='rgba(0,0,0,.5)'; ctx.fillRect(0,0,CW,CH);
    ctx.fillStyle='#fff'; ctx.font='bold 44px Fredoka One,cursive';
    ctx.textAlign='center'; ctx.fillText('¡GAME OVER!',CW/2,CH/2); ctx.textAlign='left';
  }
}

function drawBgDunes(off,baseY,color,freq,amp){
  ctx.fillStyle=color; ctx.beginPath(); ctx.moveTo(0,CH);
  for(let x=0;x<=CW;x+=4){
    const y=baseY+Math.sin((x+off)*freq)*amp+Math.sin((x+off)*freq*2.1)*amp*.35;
    x===0?ctx.moveTo(0,y):ctx.lineTo(x,y);
  }
  ctx.lineTo(CW,CH); ctx.closePath(); ctx.fill();
}

function drawCloud(x,y,s){
  ctx.fillStyle='rgba(255,255,255,.60)';
  [[0,0,26],[20,-9,20],[40,2,22],[60,-4,18],[76,4,14]].forEach(([dx,dy,r])=>{
    ctx.beginPath(); ctx.arc(x+dx*s,y+dy*s,r*s,0,Math.PI*2); ctx.fill();
  });
}

function drawCar(x,y,w,h){
  // inclinación según la pendiente de la duna
  const wx=G.idx+x;
  const y0=getH(wx), y1=getH(wx+w);
  const angle=Math.atan2(y1-y0, w);
  ctx.save(); ctx.translate(x+w/2, y+h/2); ctx.rotate(angle);
  const ox=-w/2, oy=-h/2;
  ctx.fillStyle='rgba(0,0,0,.22)';
  ctx.beginPath(); ctx.ellipse(0,h*.46,w*.45,5,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#c0392b'; rr(ox,oy+h*.34,w,h*.63,5); ctx.fill();
  ctx.fillStyle='#e74c3c'; rr(ox+w*.2,oy,w*.54,h*.5,5); ctx.fill();
  ctx.fillStyle='rgba(174,214,241,.9)';
  ctx.fillRect(ox+w*.24,oy+h*.05,w*.2,h*.33);
  ctx.fillRect(ox+w*.47,oy+h*.05,w*.2,h*.33);
  ctx.fillStyle='#ffe066'; ctx.fillRect(ox+w*.85,oy+h*.42,w*.1,h*.2);
  [[ox+w*.13,oy+h*.82],[ox+w*.74,oy+h*.82]].forEach(([wx2,wy])=>{
    ctx.fillStyle='#111'; ctx.beginPath(); ctx.arc(wx2,wy,h*.22,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#555'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(wx2,wy,h*.22,0,Math.PI*2); ctx.stroke();
    ctx.fillStyle='#444'; ctx.beginPath(); ctx.arc(wx2,wy,h*.08,0,Math.PI*2); ctx.fill();
  });
  ctx.restore();
}

function drawSmoke(x,y){
  for(let i=0;i<3;i++){
    ctx.fillStyle=`rgba(200,200,200,${.22-i*.06})`;
    ctx.beginPath(); ctx.arc(x+(Math.random()-.5)*5,y-i*10-6,5+i*4,0,Math.PI*2); ctx.fill();
  }
}

// ═══════════════════════════════════════════════════════════════
//  NIVEL 2 – CAMIONETA ATASCADA (3 FASES)  v2
//
//  MECÁNICA CLARA DE GANAR / PERDER:
//  ┌──────────────────────────────────────────────────────────┐
//  │ GANAR: completar las 3 fases SIN agotar los intentos.   │
//  │   Fase 1 (30s): tocar las 4 ruedas, 5 veces cada una.   │
//  │   Fase 2 (28s): arrastrar 4 rampas a sus ruedas.        │
//  │   Fase 3 (20s): mantener el gas hasta el 100%.          │
//  │                                                          │
//  │ PERDER: agotar los 3 intentos (uno se pierde por cada   │
//  │   fase que se falla por tiempo). Si la fase 3 se agota  │
//  │   el tiempo, pierde 1 intento y la barra vuelve a 0.    │
//  └──────────────────────────────────────────────────────────┘
//
//  HUD nivel 2: muestra  🚧 Fase | ⏱ tiempo | 🔄 intentos
// ═══════════════════════════════════════════════════════════════

const AXES   = ['fl','fr','rl','rr'];
const AXLBL  = { fl:'Del. Izq', fr:'Del. Der', rl:'Tra. Izq', rr:'Tra. Der' };
// Posición de las ruedas en el canvas (vista frontal de la camioneta atascada)
const AXPOS  = { fl:{x:228,y:230}, fr:{x:572,y:230}, rl:{x:228,y:345}, rr:{x:572,y:345} };
// Slots donde deben colocarse las rampas
const RSLOT  = { fl:{x:200,y:255}, fr:{x:600,y:255}, rl:{x:200,y:370}, rr:{x:600,y:370} };

// Tiempo límite por fase (segundos). Fase 3 tiene su propio timer.
const PHASE_TIME = [30, 28, 20];

// Velocidad de la barra de gas: sube mientras se mantiene presionado,
// baja sola cuando se suelta.
const GAS_FILL_RATE  = 1.6;   // % por frame al presionar
const GAS_DRAIN_RATE = 1.1;   // % por frame al soltar

function initL2() {
  G = {
    phase: 0,
    clicks: { fl:0, fr:0, rl:0, rr:0 },
    freed:  { fl:false, fr:false, rl:false, rr:false },
    need: 5,
    ramps: {
      fl:{ x:60,  y:55,  placed:false, drag:false },
      fr:{ x:680, y:55,  placed:false, drag:false },
      rl:{ x:60,  y:320, placed:false, drag:false },
      rr:{ x:680, y:320, placed:false, drag:false },
    },
    dragAx: null, dox:0, doy:0,
    gasHeld: false, gasPct: 0,
    timeLeft: PHASE_TIME[0],
    tries: 3,          // intentos totales
    done: false,
    parts: [],
    shake: 0,
    escY: 0,
    wheelRot: 0,
    // indicador visual de fallo (muestra "¡Tiempo!" unos frames)
    failMsg: 0,
  };
  resetAbtn();
  setL2Info('Fase 1 – Toca las 4 ruedas (5 veces cada una)');
  document.getElementById('gasrow').style.display = 'none';
  document.getElementById('l2panel').style.display = 'block';
  document.querySelector('.axegrid').style.display = 'grid';
  updateHud2();
  startPhaseTimer();
  animID = requestAnimationFrame(loop2);
}

// Texto de instrucción en el panel inferior
function setL2Info(txt) {
  document.getElementById('l2info').textContent = txt;
}

function resetAbtn() {
  AXES.forEach(ax => {
    const b = document.getElementById('a' + ax);
    b.className = 'abtn';
    b.textContent = `🔧 ${AXLBL[ax]}`;
  });
}

function updateHud2() {
  document.getElementById('hud-sc').textContent = `🚧 Fase ${G.phase + 1}/3`;
  document.getElementById('hud-lv').textContent = `🔄 ${G.tries}`;
  const t = G.phase < 2 ? `⏱ ${G.timeLeft}s` : `⏱ ${G.timeLeft}s`;
  document.getElementById('hud-t').textContent = t;
}

// ── Timer de fase ─────────────────────────────────────────────
function startPhaseTimer() {
  if (G.timerID) clearInterval(G.timerID);
  G.timerID = setInterval(() => {
    if (G.done || paused) return;
    G.timeLeft--;
    updateHud2();
    if (G.timeLeft <= 0) failL2();
  }, 1000);
}

// ── FASE 0: tocar ruedas ──────────────────────────────────────
function tqAxe(ax) {
  if (G.phase !== 0 || G.freed[ax] || G.done || paused) return;
  G.clicks[ax]++;
  G.shake = 7;
  spawnParts(AXPOS[ax].x, AXPOS[ax].y, 8);
  SFX.ruedaClick();
  const b = document.getElementById('a' + ax);
  b.style.background = '#e67e22';
  setTimeout(() => b.style.background = '', 180);
  if (G.clicks[ax] >= G.need) {
    G.freed[ax] = true;
    b.className = 'abtn freed';
    b.textContent = `✅ ${AXLBL[ax]}`;
    spawnParts(AXPOS[ax].x, AXPOS[ax].y, 18);
    if (AXES.every(a => G.freed[a])) advPhase(1);
  }
}

// ── Interacción con el canvas ─────────────────────────────────
function cvDown(e) {
  if (curLvl !== 2 || G.done || paused) return;
  const { mx, my } = evXY(e);
  if (G.phase === 0) {
    AXES.forEach(ax => {
      if (!G.freed[ax] && dst(mx, my, AXPOS[ax].x, AXPOS[ax].y) < 46) tqAxe(ax);
    });
  } else if (G.phase === 1) {
    for (const ax of AXES) {
      const r = G.ramps[ax];
      if (!r.placed && dst(mx, my, r.x, r.y) < 38) {
        r.drag = true; G.dragAx = ax; G.dox = mx - r.x; G.doy = my - r.y; break;
      }
    }
  } else if (G.phase === 2) {
    G.gasHeld = true;
  }
}
function cvMove(e) {
  if (G.phase !== 1 || !G.dragAx || paused) return;
  const { mx, my } = evXY(e);
  G.ramps[G.dragAx].x = mx - G.dox;
  G.ramps[G.dragAx].y = my - G.doy;
}
function cvUp() {
  if (G.phase !== 1 || !G.dragAx) return;
  const ax = G.dragAx, r = G.ramps[ax], sl = RSLOT[ax];
  if (dst(r.x, r.y, sl.x, sl.y) < 60) {
    r.x = sl.x; r.y = sl.y; r.placed = true;
    spawnParts(sl.x, sl.y, 16);
    SFX.rampaOk();
    if (AXES.every(a => G.ramps[a].placed)) advPhase(2);
  }
  r.drag = false; G.dragAx = null;
}
function dst(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

// ── Avanzar de fase ───────────────────────────────────────────
function advPhase(p) {
  clearInterval(G.timerID);
  G.phase = p;
  G.timeLeft = PHASE_TIME[p] || 0;

  if (p === 1) {
    setL2Info('Fase 2 – Arrastra las rampas 🔀 a cada rueda');
    AXES.forEach(ax => {
      const b = document.getElementById('a' + ax);
      b.className = 'abtn freed';
      b.textContent = '(arrastra en el canvas)';
    });
    startPhaseTimer();
  } else if (p === 2) {
    document.getElementById('l2panel').style.display = 'none';
    document.getElementById('gasrow').style.display = 'flex';
    setL2Info('Fase 3 – ¡Mantén el gas!');
    // La fase 3 TAMBIÉN tiene timer (20s): si no llegas al 100%, pierdes un intento
    startPhaseTimer();
  }
  updateHud2();
}

// ── Fallo de fase ─────────────────────────────────────────────
function failL2() {
  clearInterval(G.timerID);
  G.tries--;
  G.shake = 18;
  G.failMsg = 90; // ~1.5s de mensaje visual
  flashDmg();
  SFX.choque();
  updateHud2();

  if (G.tries <= 0) {
    G.done = true;
    showResult(false, '¡Sin intentos! Los ejes quedaron atascados en los médanos.', 2);
    return;
  }

  // Reiniciar la fase actual manteniendo lo logrado en fases anteriores
  if (G.phase === 0) {
    AXES.forEach(ax => {
      if (!G.freed[ax]) {
        G.clicks[ax] = 0;
        const b = document.getElementById('a' + ax);
        b.className = 'abtn';
        b.textContent = `🔧 ${AXLBL[ax]}`;
      }
    });
  } else if (G.phase === 1) {
    AXES.forEach(ax => {
      G.ramps[ax].placed = false;
      G.ramps[ax].x = (ax === 'fl' || ax === 'rl') ? 60 : 680;
      G.ramps[ax].y = (ax === 'rl' || ax === 'rr') ? 320 : 55;
    });
  } else if (G.phase === 2) {
    // En la fase 3, solo se reinicia la barra de gas
    G.gasPct = 0;
    G.escY   = 0;
  }

  G.timeLeft = PHASE_TIME[G.phase];
  updateHud2();
  startPhaseTimer();
}

// ── Victoria nivel 2 ─────────────────────────────────────────
function winL2() {
  G.done = true;
  clearInterval(G.timerID);
  SFX.victoria();
  showResult(true, '¡La camioneta escapó de los médanos! Travesía completada.', 2);
}

// ── Loop del nivel 2 ─────────────────────────────────────────
function loop2() {
  if (G.done) { animID = null; return; }
  if (paused) { animID = null; return; }

  // Fase 3: actualizar barra de gas
  if (G.phase === 2) {
    if (G.gasHeld) { G.gasPct = Math.min(100, G.gasPct + GAS_FILL_RATE); G.wheelRot += 0.4; }
    else            { G.gasPct = Math.max(0, G.gasPct - GAS_DRAIN_RATE); }
    if (G.gasPct >= 100) { winL2(); return; }
    G.escY = G.gasPct / 100 * 70;
  }

  if (G.shake > 0) G.shake -= 1.5;
  if (G.failMsg > 0) G.failMsg--;
  drawL2();
  animID = requestAnimationFrame(loop2);
}

function spawnParts(px, py, n) {
  for (let i = 0; i < n; i++)
    G.parts.push({ x:px, y:py, vx:(Math.random()-.5)*9, vy:-Math.random()*8-2, life:0, max:22+rnd(14) });
}

// ── Dibujo del nivel 2 ───────────────────────────────────────
function drawL2() {
  // Fondo arena dorada
  const bg = ctx.createLinearGradient(0, 0, 0, CH);
  bg.addColorStop(0, '#e8c060'); bg.addColorStop(.5, '#c8922b'); bg.addColorStop(1, '#8a5a10');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);

  // Líneas de textura en la arena
  ctx.strokeStyle = 'rgba(175,125,35,.3)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath(); ctx.moveTo(0, 42 + i * 50);
    ctx.bezierCurveTo(CW*.28, 32+i*50, CW*.62, 62+i*50, CW, 48+i*50);
    ctx.stroke();
  }

  // Franja de cielo superior
  const sg = ctx.createLinearGradient(0, 0, 0, 52);
  sg.addColorStop(0, '#1a6fa8'); sg.addColorStop(1, 'rgba(91,179,232,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, CW, 52);
  ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(CW-50, 28, 20, 0, Math.PI*2); ctx.fill();

  // Barra de tiempo (fases 1, 2 y 3)
  {
    const total = PHASE_TIME[G.phase] || 1;
    const pct = Math.max(0, G.timeLeft / total);
    // fondo
    ctx.fillStyle = 'rgba(0,0,0,.38)'; rr(8, 8, CW-16, 10, 5); ctx.fill();
    // relleno
    const barColor = pct > .5 ? '#27ae60' : pct > .25 ? '#f39c12' : '#e74c3c';
    ctx.fillStyle = barColor;
    if (pct > 0) { rr(8, 8, (CW-16)*pct, 10, 5); ctx.fill(); }
    // etiqueta
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = 'bold 10px Nunito,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Fase ${G.phase+1}/3  ·  ⏱ ${G.timeLeft}s  ·  🔄 ${G.tries} intentos`, CW/2, 22);
    ctx.textAlign = 'left';
  }

  // Temblor
  const shx = G.shake > 0 ? (Math.random()-.5)*G.shake : 0;
  const shy = G.shake > 0 ? (Math.random()-.5)*G.shake : 0;
  ctx.save(); ctx.translate(shx, shy);

  const CX = 400, CY = CH * 0.47;
  const esc = -G.escY;

  // Arena que entierra la camioneta
  ctx.fillStyle = 'rgba(195,135,28,.55)';
  ctx.beginPath(); ctx.ellipse(CX, CY+40+esc, 195, 28, 0, 0, Math.PI*2); ctx.fill();

  // Carrocería de la camioneta
  ctx.fillStyle = '#c0392b'; rr(CX-164, CY-38+esc, 328, 82, 10); ctx.fill();
  ctx.fillStyle = '#e74c3c'; rr(CX-114, CY-82+esc, 228, 52, 10); ctx.fill();
  ctx.fillStyle = 'rgba(174,214,241,.88)';
  ctx.fillRect(CX-104, CY-78+esc, 82, 36);
  ctx.fillRect(CX+22,  CY-78+esc, 82, 36);
  ctx.fillStyle = '#ffe066';
  ctx.fillRect(CX+132, CY-28+esc, 24, 16);
  ctx.fillRect(CX-156, CY-28+esc, 24, 16);

  // Instrucción según la fase (dentro del canvas)
  if (G.phase === 0) {
    drawL2Tip('Toca las 4 ruedas 5 veces para soltar la arena');
  } else if (G.phase === 1) {
    drawL2Tip('Arrastra cada rampa 🔀 al círculo punteado de su rueda');
  } else if (G.phase === 2) {
    drawL2Tip('¡Mantén ⛽ GAS hasta el 100%! Si lo sueltas la barra baja.');
  }

  // RAMPAS (fase 2+)
  if (G.phase >= 1) {
    AXES.forEach(ax => {
      const r = G.ramps[ax];
      ctx.save();
      ctx.fillStyle   = r.placed ? '#27ae60' : '#e67e22';
      ctx.strokeStyle = r.placed ? '#1a5c30' : '#a05000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r.x-22, r.y+12); ctx.lineTo(r.x+22, r.y+12); ctx.lineTo(r.x, r.y-12);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Nunito,sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(r.placed ? '✅' : '🔀', r.x, r.y+8);
      ctx.restore();
    });
  }

  // SLOTS de rampas (solo fase 2)
  if (G.phase === 1) {
    AXES.forEach(ax => {
      if (!G.ramps[ax].placed) {
        const s = RSLOT[ax];
        ctx.strokeStyle = 'rgba(255,215,50,.7)'; ctx.lineWidth = 2.5; ctx.setLineDash([6,4]);
        ctx.beginPath(); ctx.arc(s.x, s.y, 28, 0, Math.PI*2); ctx.stroke();
        ctx.setLineDash([]);
        // flecha indicadora hacia el slot
        ctx.fillStyle = 'rgba(255,215,50,.55)'; ctx.font = '14px serif'; ctx.textAlign = 'center';
        ctx.fillText('⬇', s.x, s.y - 36);
      }
    });
  }

  // RUEDAS
  AXES.forEach(ax => {
    const p = AXPOS[ax];
    const prog = Math.min(G.clicks[ax] / G.need, 1);
    const fr = G.freed[ax];

    // aro exterior (arena)
    ctx.fillStyle = '#c8922b';
    ctx.beginPath(); ctx.arc(p.x, p.y+esc, 32, 0, Math.PI*2); ctx.fill();
    // neumático
    ctx.fillStyle = fr ? '#666' : '#1a1a1a';
    ctx.beginPath(); ctx.arc(p.x, p.y+esc, 28, 0, Math.PI*2); ctx.fill();
    // borde de estado
    ctx.strokeStyle = fr ? '#27ae60' : '#888'; ctx.lineWidth = fr ? 4 : 2;
    ctx.beginPath(); ctx.arc(p.x, p.y+esc, 28, 0, Math.PI*2); ctx.stroke();

    // Rayos que giran (fase 3)
    if (G.phase === 2) {
      ctx.strokeStyle = '#aaa'; ctx.lineWidth = 3;
      for (let k = 0; k < 4; k++) {
        const a = G.wheelRot + k * Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y+esc);
        ctx.lineTo(p.x + Math.cos(a)*22, p.y+esc + Math.sin(a)*22);
        ctx.stroke();
      }
    }

    // Centro
    ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(p.x, p.y+esc, 10, 0, Math.PI*2); ctx.fill();

    // Arco de progreso (fase 1)
    if (G.phase === 0 && !fr && prog > 0) {
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(p.x, p.y+esc, 37, -Math.PI/2, -Math.PI/2+prog*Math.PI*2); ctx.stroke();
    }
    // Círculo punteado clickeable (fase 1)
    if (G.phase === 0 && !fr) {
      ctx.strokeStyle = 'rgba(255,215,60,.6)'; ctx.lineWidth = 2; ctx.setLineDash([5,4]);
      ctx.beginPath(); ctx.arc(p.x, p.y+esc, 46, 0, Math.PI*2); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Etiquetas
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Nunito,sans-serif'; ctx.textAlign = 'center';
    if (fr) {
      ctx.fillText('✅', p.x, p.y+esc-44);
    } else if (G.phase === 0) {
      ctx.fillText(`${G.clicks[ax]}/${G.need}`, p.x, p.y+esc+50);
    }
    ctx.textAlign = 'left';
  });

  // Barra de gas (fase 3)
  if (G.phase === 2) {
    const bw=500, bh=30, bx=CX-bw/2, by=CH-55;
    ctx.fillStyle = 'rgba(0,0,0,.6)'; rr(bx-5, by-5, bw+10, bh+10, 9); ctx.fill();
    ctx.fillStyle = '#222'; rr(bx, by, bw, bh, 7); ctx.fill();
    const gg = ctx.createLinearGradient(bx, 0, bx+bw, 0);
    gg.addColorStop(0, '#27ae60'); gg.addColorStop(.6, '#f39c12'); gg.addColorStop(1, '#e74c3c');
    ctx.fillStyle = gg;
    if (G.gasPct > 0) { rr(bx, by, bw*(G.gasPct/100), bh, 7); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px Nunito,sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`⛽ ${Math.round(G.gasPct)}%  — ¡No sueltes!`, CX, by+21);
    ctx.textAlign = 'left';
    if (G.gasHeld) spawnParts(CX-162, CY+45+esc, 2);
  }

  ctx.restore();

  // Mensaje de fallo de fase
  if (G.failMsg > 0) {
    const alpha = Math.min(1, G.failMsg/20);
    ctx.fillStyle = `rgba(180,0,0,${alpha*0.72})`;
    rr(CW/2-180, CH/2-28, 360, 56, 10); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.font = 'bold 22px Fredoka One,cursive'; ctx.textAlign = 'center';
    ctx.fillText(`⏰ ¡Tiempo agotado! Quedan ${G.tries} intentos`, CW/2, CH/2+8);
    ctx.textAlign = 'left';
  }

  // Partículas de arena
  G.parts = G.parts.filter(p => {
    p.life++; p.x += p.vx; p.y += p.vy; p.vy += .22;
    ctx.fillStyle = `rgba(220,170,50,${1-p.life/p.max})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI*2); ctx.fill();
    return p.life < p.max;
  });
}

// Cuadro de instrucción en el canvas
function drawL2Tip(txt) {
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  rr(CW/2-260, 26, 520, 24, 6); ctx.fill();
  ctx.fillStyle = '#ffe066'; ctx.font = 'bold 12px Nunito,sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(txt, CW/2, 42); ctx.textAlign = 'left';
}

// ═══════════════════════════════════════════════════════════════
//  PANTALLA DE RESULTADO + GUARDADO EN MYSQL
// ═══════════════════════════════════════════════════════════════
// Variables de sesión para el guardado
let sessionScore = 0;
let sessionTime  = 0;

function showResult(win, msg, lvl) {
  stopAll();
  SFX.bgStop();
  document.getElementById('gasrow').style.display = 'none';
  document.getElementById('l2panel').style.display = 'none';
  if (document.querySelector('.axegrid'))
    document.querySelector('.axegrid').style.display = 'grid';

  if (win)  SFX.victoria();
  else      SFX.derrota();

  document.getElementById('rico').textContent   = win ? '🏆' : '🌪️';
  document.getElementById('rtitle').textContent = win
    ? (lvl===1 ? '¡Nivel 1 Superado!' : '¡Travesía Completada!')
    : (lvl===2 ? '¡Los Ejes No Cedieron!' : '¡La Arena te Atrapó!');
  document.getElementById('rmsg').textContent  = msg;
  document.getElementById('rfact').textContent = FACTS[rnd(FACTS.length)];

  // Guardar puntaje en MySQL solo al completar el juego (nivel 2 ganado)
  if (win && lvl === 2) {
    sessionScore = G.score || sessionScore;
    showSaveForm();
  }

  const nb = document.getElementById('rnext');
  if (win && lvl === 1)      { nb.textContent = '▶ Nivel 2'; nextAct = 2; }
  else if (win && lvl === 2) { nb.textContent = '🏠 Jugar de nuevo'; nextAct = 0; }
  else                        { nb.textContent = '🔄 Reintentar'; nextAct = -lvl; }

  show('s-result');
}

// Muestra el formulario de nombre y guarda en MySQL
function showSaveForm() {
  const rfact = document.getElementById('rfact');
  const alreadySaved = document.getElementById('save-form');
  if (alreadySaved) return;

  const form = document.createElement('div');
  form.id = 'save-form';
  form.style.cssText = 'margin:12px 0;display:flex;flex-direction:column;gap:8px;align-items:center';
  form.innerHTML = `
    <p style="font-size:.85rem;color:#555;margin:0">💾 Guarda tu récord en la tabla de líderes:</p>
    <input id="inp-nombre" maxlength="50" placeholder="Tu nombre (máx. 50 caracteres)"
      style="width:100%;padding:8px 12px;border:2px solid #c8a040;border-radius:8px;
             font-family:Nunito,sans-serif;font-size:.9rem;outline:none">
    <button id="btn-guardar" onclick="guardarEnDB()"
      style="background:#27ae60;color:#fff;border:none;border-radius:8px;padding:9px 22px;
             font-family:'Fredoka One',cursive;font-size:1rem;cursor:pointer;box-shadow:0 3px 0 #145a32">
      💾 Guardar récord
    </button>
    <span id="db-msg" style="font-size:.8rem;color:#555"></span>
  `;
  rfact.parentNode.insertBefore(form, rfact.nextSibling);
}

async function guardarEnDB() {
  const nombre = (document.getElementById('inp-nombre')?.value || '').trim();
  const msg    = document.getElementById('db-msg');
  if (!nombre) { msg.textContent = '⚠️ Escribe tu nombre primero.'; return; }

  const btn = document.getElementById('btn-guardar');
  btn.disabled = true; btn.textContent = 'Guardando…';

  const res = await DB_API.guardarRecord({
    nombre,
    puntaje: sessionScore,
    tiempo:  sessionTime,
    nivel:   2,
  });

  if (res.ok) {
    msg.style.color  = '#27ae60';
    msg.textContent  = '✅ ¡Récord guardado! ID: ' + res.data.id;
    btn.textContent  = '✅ Guardado';
    // Mostrar top-10
    mostrarTop10();
  } else {
    msg.style.color = '#c0392b';
    msg.textContent = '❌ ' + (res.data || 'Error al guardar.');
    btn.disabled    = false;
    btn.textContent = '💾 Reintentar';
  }
}

async function mostrarTop10() {
  const res = await DB_API.obtenerTop10();
  if (!res.ok || !res.data.length) return;
  const form = document.getElementById('save-form');
  if (!form) return;
  const tabla = document.createElement('div');
  tabla.style.cssText = 'margin-top:10px;width:100%;font-size:.78rem;';
  tabla.innerHTML = `
    <p style="font-weight:800;color:#1a6fa8;margin:0 0 4px">🏅 Top 10 Récords:</p>
    <table style="width:100%;border-collapse:collapse;">
      <thead><tr style="background:#1a6fa8;color:#fff">
        <th style="padding:4px 6px;text-align:left">#</th>
        <th style="padding:4px 6px;text-align:left">Jugador</th>
        <th style="padding:4px 6px;text-align:right">Puntaje</th>
      </tr></thead>
      <tbody>${res.data.map((r,i)=>`
        <tr style="background:${i%2?'#f9f4e7':'#fff'}">
          <td style="padding:3px 6px">${i+1}</td>
          <td style="padding:3px 6px">${r.nombre_jugador}</td>
          <td style="padding:3px 6px;text-align:right">${r.puntaje_total}</td>
        </tr>`).join('')}
      </tbody>
    </table>`;
  form.appendChild(tabla);
}

function nextAction() {
  if (nextAct > 0)      startLevel(nextAct);
  else if (nextAct < 0) startLevel(-nextAct);
  else                   goHome();
}

// ── utilidad: rectángulo redondeado ───────────────────────────
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x+r, y);
  ctx.lineTo(x+w-r, y); ctx.quadraticCurveTo(x+w, y, x+w, y+r);
  ctx.lineTo(x+w, y+h-r); ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
  ctx.lineTo(x+r, y+h);   ctx.quadraticCurveTo(x, y+h, x, y+h-r);
  ctx.lineTo(x, y+r);     ctx.quadraticCurveTo(x, y, x+r, y);
  ctx.closePath();
}
