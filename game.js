// ═══════════════════════════════════════════
//  CARREGADORES — game.js
// ═══════════════════════════════════════════
const canvas = document.getElementById("game");
const ctx    = canvas.getContext("2d");
const T = 48;

// Firebase
const FB_URL = "https://controlador-e04e0-default-rtdb.firebaseio.com";
let p1LastSeq = -1, p2LastSeq = -1;

async function fbGet(path) {
  try { const r = await fetch(`${FB_URL}${path}.json`); return await r.json(); }
  catch { return null; }
}
async function fbSet(path, val) {
  try { await fetch(`${FB_URL}${path}.json`,{method:"PUT",body:JSON.stringify(val)}); }
  catch {}
}

// Fast polling — 80ms
async function pollFirebase() {
  const data = await fbGet("/input");
  if (!data) return;

  const ctrl = document.getElementById("fb-status");
  if (ctrl) {
    const c1 = data.p1?.connected, c2 = data.p2?.connected;
    const n = (c1?1:0)+(c2?1:0);
    ctrl.textContent = n===0?"📱 Nenhum controle":n===1?"📱 1 controle":"📱 2 controles ✓";
    ctrl.style.color = n===2?"#4ade80":n===1?"#fbbf24":"#555";
  }

  if (data.p1?.seq != null && data.p1.seq !== p1LastSeq) {
    p1LastSeq = data.p1.seq;
    handleDir(data.p1.dir, "p1");
  }
  if (data.p2?.seq != null && data.p2.seq !== p2LastSeq) {
    p2LastSeq = data.p2.seq;
    handleDir(data.p2.dir, "p2");
  }
}
setInterval(pollFirebase, 80);

function handleDir(dir, who) {
  if (!gameRunning) return;
  const map = { up:"w", down:"s", left:"a", right:"d" };
  const map2 = { up:"ArrowUp", down:"ArrowDown", left:"ArrowLeft", right:"ArrowRight" };
  if (dir === "restart") { loadLevel(level); return; }
  const key = who==="p1" ? map[dir] : map2[dir];
  if (key) processMove(key);
}

// ── MAP LEGEND ─────────────────────────────
// 0=floor 1=wall 4=p1 5=p2 3=box1 6=box2 2=goal1 7=goal2
//
// DESIGN RULE: always leave a free tile BEHIND the box
// in the push direction (player needs space to stand).
// Verify: for each box, every intended push direction
// must have floor on the opposite side.

const LEVELS = [
// ─── FASE 1 — Aberto, sem bloqueios ──────────────
// box1 at (3,3), goal1 at (3,6)  → push down, p1 above
// box2 at (7,3), goal2 at (7,6)  → push down, p2 above
// Both boxes have clear vertical corridor
{
  w:10, h:9,
  hint:"Cada um leva sua caixa ao objetivo!",
  map:[
    [1,1,1,1,1,1,1,1,1,1],
    [1,4,0,0,0,0,0,0,5,1],
    [1,0,0,0,0,0,0,0,0,1],
    [1,0,0,3,0,0,6,0,0,1],
    [1,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,1],
    [1,0,0,2,0,0,7,0,0,1],
    [1,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1]
  ]
},

// ─── FASE 2 — Corredores com cruzamento ──────────
// box1 at (2,3), must go right then down to goal1 (2,7)
// Actually: box1 at (2,3), goal1 at (2,7) — push straight down
// p1 needs to be at (2,2) to push down — (2,2) is free ✓
// box2 at (8,3), goal2 at (8,7) — push straight down
// The "cooperation": players must not block each other in center
{
  w:11, h:10,
  hint:"Corredores separados — mas o centro é compartilhado!",
  map:[
    [1,1,1,1,1,1,1,1,1,1,1],
    [1,4,0,0,1,0,1,0,0,5,1],
    [1,0,0,0,1,0,1,0,0,0,1],
    [1,0,3,0,1,0,1,0,6,0,1],
    [1,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,1,0,1,0,0,0,1],
    [1,0,2,0,1,0,1,0,7,0,1],
    [1,0,0,0,1,0,1,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1]
  ]
},

// ─── FASE 3 — Cruzamento de caminhos ─────────────
// box1 at (2,2), goal1 at (8,7) — must cross the map
// box2 at (8,2), goal2 at (2,7) — also crosses
// Wide open middle so they CAN pass, but must coordinate order
{
  w:11, h:10,
  hint:"Caminhos se cruzam! Combinem quem passa primeiro.",
  map:[
    [1,1,1,1,1,1,1,1,1,1,1],
    [1,4,0,0,0,0,0,0,0,5,1],
    [1,0,3,0,0,0,0,0,6,0,1],
    [1,0,0,0,1,0,1,0,0,0,1],
    [1,0,0,1,0,0,0,1,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,1,0,0,0,1,0,0,1],
    [1,0,0,0,1,0,1,0,0,0,1],
    [1,0,7,0,0,0,0,0,2,0,1],
    [1,1,1,1,1,1,1,1,1,1,1]
  ]
},

// ─── FASE 4 — Labirinto espelhado ────────────────
// Each box has its own maze branch, but a shared center corridor
{
  w:13, h:11,
  hint:"Labirinto! Cada caixa tem seu caminho.",
  map:[
    [1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,4,0,0,0,0,0,0,0,0,0,5,1],
    [1,0,3,0,1,0,0,0,1,0,6,0,1],
    [1,0,0,0,1,0,0,0,1,0,0,0,1],
    [1,1,1,0,1,0,0,0,1,0,1,1,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,0,1,0,0,0,1,0,1,1,1],
    [1,0,0,0,1,0,0,0,1,0,0,0,1],
    [1,0,2,0,1,0,0,0,1,0,7,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1]
  ]
},

// ─── FASE 5 — Dois andares, troca de lados ───────
// box1 starts top-left, goal1 bottom-right
// box2 starts top-right, goal2 bottom-left
// Must cross through center corridor
{
  w:13, h:12,
  hint:"Troquem de lado — coordenem para não travar!",
  map:[
    [1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,4,0,0,0,0,0,0,0,0,0,5,1],
    [1,0,3,0,1,1,0,1,1,0,6,0,1],
    [1,0,0,0,1,0,0,0,1,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,0,1,1,1,0,1,1,1,0,1,1],
    [1,1,0,1,1,1,0,1,1,1,0,1,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,1,0,0,0,1,0,0,0,1],
    [1,0,7,0,1,1,0,1,1,0,2,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1]
  ]
},

// ─── FASE 6 — Final ──────────────────────────────
{
  w:15, h:13,
  hint:"Fase final! Tudo que aprenderam.",
  map:[
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,4,0,0,0,0,0,0,0,0,0,0,0,5,1],
    [1,0,3,0,0,1,0,0,0,1,0,0,6,0,1],
    [1,0,0,0,0,1,0,0,0,1,0,0,0,0,1],
    [1,0,0,1,0,0,0,0,0,0,0,1,0,0,1],
    [1,0,0,1,0,1,1,0,1,1,0,1,0,0,1],
    [1,0,0,0,0,1,0,0,0,1,0,0,0,0,1],
    [1,0,0,0,0,1,0,0,0,1,0,0,0,0,1],
    [1,0,0,1,0,0,0,0,0,0,0,1,0,0,1],
    [1,0,0,0,0,1,0,0,0,1,0,0,0,0,1],
    [1,0,2,0,0,1,0,0,0,1,0,0,7,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
  ]
}
];

// ── State ─────────────────────────────────
let state = {}, level = 0, steps = 0, gameRunning = false;

function loadLevel(i) {
  const lvl = LEVELS[i];
  const map = lvl.map.map(r=>[...r]);
  let p1,p2,box1,box2,goal1,goal2;

  for (let y=0;y<lvl.h;y++) for (let x=0;x<lvl.w;x++) {
    const v=map[y][x];
    if(v===4){p1={x,y};map[y][x]=0;}
    if(v===5){p2={x,y};map[y][x]=0;}
    if(v===3){box1={x,y};map[y][x]=0;}
    if(v===6){box2={x,y};map[y][x]=0;}
    if(v===2){goal1={x,y};}
    if(v===7){goal2={x,y};}
  }

  state={map,w:lvl.w,h:lvl.h,p1,p2,box1,box2,goal1,goal2};
  canvas.width=lvl.w*T; canvas.height=lvl.h*T;
  steps=0;
  document.getElementById("lvl").textContent=i+1;
  document.getElementById("total").textContent=LEVELS.length;
  document.getElementById("hint").textContent=lvl.hint;
  updateSteps();
}

function updateSteps(){
  document.getElementById("steps").textContent="PASSOS: "+steps;
}

function isWall(x,y){
  if(x<0||y<0||x>=state.w||y>=state.h)return true;
  return state.map[y][x]===1;
}

function tryMove(player,other,ownBox,otherBox,dx,dy){
  const nx=player.x+dx, ny=player.y+dy;
  if(isWall(nx,ny))return false;
  if(nx===other.x&&ny===other.y)return false;

  if(nx===ownBox.x&&ny===ownBox.y){
    const bx=ownBox.x+dx, by=ownBox.y+dy;
    if(isWall(bx,by))return false;
    if(bx===otherBox.x&&by===otherBox.y)return false;
    if(bx===other.x&&by===other.y)return false;
    ownBox.x=bx; ownBox.y=by;
  }

  if(nx===otherBox.x&&ny===otherBox.y)return false;
  player.x=nx; player.y=ny;
  return true;
}

function processMove(key){
  if(!gameRunning)return;
  let moved=false;
  if(key==="w")          moved=tryMove(state.p1,state.p2,state.box1,state.box2,0,-1);
  else if(key==="s")     moved=tryMove(state.p1,state.p2,state.box1,state.box2,0,1);
  else if(key==="a")     moved=tryMove(state.p1,state.p2,state.box1,state.box2,-1,0);
  else if(key==="d")     moved=tryMove(state.p1,state.p2,state.box1,state.box2,1,0);
  else if(key==="ArrowUp")    moved=tryMove(state.p2,state.p1,state.box2,state.box1,0,-1);
  else if(key==="ArrowDown")  moved=tryMove(state.p2,state.p1,state.box2,state.box1,0,1);
  else if(key==="ArrowLeft")  moved=tryMove(state.p2,state.p1,state.box2,state.box1,-1,0);
  else if(key==="ArrowRight") moved=tryMove(state.p2,state.p1,state.box2,state.box1,1,0);
  if(moved){steps++;updateSteps();checkWin();}
}

function checkWin(){
  if(state.box1.x===state.goal1.x&&state.box1.y===state.goal1.y&&
     state.box2.x===state.goal2.x&&state.box2.y===state.goal2.y)
    setTimeout(nextLevel,350);
}

// ── Keyboard ──────────────────────────────
const keys={}, keyRepeat={};
document.addEventListener("keydown",e=>{
  const k=e.key;
  if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(k))e.preventDefault();
  if(k==="r"||k==="R"){loadLevel(level);return;}
  if(!keys[k]){
    keys[k]=true; processMove(k);
    keyRepeat[k]=setTimeout(function rep(){
      if(keys[k]){processMove(k);keyRepeat[k]=setTimeout(rep,100);}
    },200);
  }
});
document.addEventListener("keyup",e=>{
  keys[e.key]=false;
  clearTimeout(keyRepeat[e.key]);
  delete keyRepeat[e.key];
});

// ── Level flow ────────────────────────────
function nextLevel(){
  level++;
  if(level>=LEVELS.length){showWin();level=0;return;}
  showTransition(level);
}
function showWin(){
  const o=document.getElementById("overlay");
  o.style.display="flex";
  o.innerHTML=`<div class="modal"><div class="emoji">🏆</div><h1>PARABÉNS!</h1>
    <p>Todos os níveis completos!<br>Trabalho em equipe impecável.</p>
    <button onclick="restartGame()">JOGAR DE NOVO</button></div>`;
}
function showTransition(i){
  const o=document.getElementById("overlay");
  o.style.display="flex";
  o.innerHTML=`<div class="modal"><div class="emoji">✅</div><h1>FASE ${i} COMPLETA!</h1>
    <p>${LEVELS[i]?.hint??""}</p>
    <button onclick="continueGame()">PRÓXIMA FASE</button></div>`;
}
function continueGame(){document.getElementById("overlay").style.display="none";loadLevel(level);}
function restartGame(){level=0;document.getElementById("overlay").style.display="none";loadLevel(level);}

// ── Render ────────────────────────────────
function drawMap(){
  for(let y=0;y<state.h;y++) for(let x=0;x<state.w;x++){
    if(state.map[y][x]===1){
      ctx.fillStyle="#1a1a2e";ctx.fillRect(x*T,y*T,T,T);
      ctx.fillStyle="#0f0f1e";
      ctx.fillRect(x*T,y*T,T,3);ctx.fillRect(x*T,y*T,3,T);
    } else {
      ctx.fillStyle="#0d0d1a";ctx.fillRect(x*T,y*T,T,T);
      ctx.fillStyle="#181828";ctx.fillRect(x*T+T/2,y*T+T/2,2,2);
    }
  }
}
function drawGoal(g,color){
  const x=g.x*T,y=g.y*T;
  ctx.fillStyle=color+"1a";ctx.fillRect(x,y,T,T);
  ctx.strokeStyle=color;ctx.lineWidth=2;
  ctx.strokeRect(x+3,y+3,T-6,T-6);
  ctx.fillStyle=color;ctx.font="bold 22px monospace";
  ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText("★",x+T/2,y+T/2);
}
function drawBox(box,done,color){
  const x=box.x*T+5,y=box.y*T+5,s=T-10;
  ctx.shadowColor=done?"#4ade80":color;ctx.shadowBlur=done?20:10;
  ctx.fillStyle=done?"#22c55e":color;
  ctx.beginPath();ctx.roundRect(x,y,s,s,7);ctx.fill();
  ctx.shadowBlur=0;
  ctx.strokeStyle=done?"#16a34a":"#ffffff22";ctx.lineWidth=1.5;
  ctx.strokeRect(x,y,s,s);
  ctx.fillStyle="#fff";ctx.font="17px monospace";
  ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText(done?"✓":"📦",x+s/2,y+s/2);
}
function drawPlayer(p,color,label){
  const px=p.x*T+T/2,py=p.y*T+T/2;
  ctx.shadowColor=color;ctx.shadowBlur=16;
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(px,py,15,0,Math.PI*2);ctx.fill();
  ctx.shadowBlur=0;ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle="#fff";ctx.font="bold 12px monospace";
  ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(label,px,py);
}
function render(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(!state.map){requestAnimationFrame(render);return;}
  drawMap();
  drawGoal(state.goal1,"#00e5ff");
  drawGoal(state.goal2,"#ff6b35");
  const b1=state.box1.x===state.goal1.x&&state.box1.y===state.goal1.y;
  const b2=state.box2.x===state.goal2.x&&state.box2.y===state.goal2.y;
  drawBox(state.box1,b1,"#a78bfa");
  drawBox(state.box2,b2,"#fb923c");
  drawPlayer(state.p1,"#00e5ff","1");
  drawPlayer(state.p2,"#ff6b35","2");
  requestAnimationFrame(render);
}
function startGame(){
  document.getElementById("overlay").style.display="none";
  loadLevel(level);gameRunning=true;render();
}