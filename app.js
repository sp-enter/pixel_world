const CELL = 4;
const canvas = document.getElementById('c');
const ctx    = canvas.getContext('2d');
const wrap   = document.getElementById('canvas-wrap');

let COLS, ROWS, grid, nextGrid, imageData, pixels;
let paused = false, drawing = false;
let mouseX = 0, mouseY = 0;
let brushSize = 8, simSpeed = 3;
let frameCount = 0, lastFpsTime = performance.now();

const EL = { EMPTY:0,SAND:1,WATER:2,FIRE:3,PLANT:4,STONE:5,ICE:6,LAVA:7,SMOKE:8,EMBER:9,CLOUD:10,ACID:11 };

const ELEMENTS = [
  { id:EL.SAND,  name:'Sand',  emoji:'🏜', color:'#c8a84b', key:'1' },
  { id:EL.WATER, name:'Water', emoji:'💧', color:'#3b82f6', key:'2' },
  { id:EL.FIRE,  name:'Fire',  emoji:'🔥', color:'#ef4444', key:'3' },
  { id:EL.PLANT, name:'Plant', emoji:'🌿', color:'#22c55e', key:'4' },
  { id:EL.STONE, name:'Stone', emoji:'🪨', color:'#6b7280', key:'5' },
  { id:EL.ICE,   name:'Ice',   emoji:'❄️', color:'#93c5fd', key:'6' },
  { id:EL.LAVA,  name:'Lava',  emoji:'🌋', color:'#f97316', key:'7' },
  { id:EL.CLOUD, name:'Cloud', emoji:'☁️', color:'#e2e8f0', key:'8' },
  { id:EL.ACID,  name:'Acid',  emoji:'🧪', color:'#a3e635', key:'9' },
  { id:EL.SMOKE, name:'Smoke', emoji:'💨', color:'#9ca3af', key:'0' },
  { id:EL.EMBER, name:'Ember', emoji:'✨', color:'#fbbf24', key:'-' },
  { id:EL.EMPTY, name:'Erase', emoji:'⬛', color:'#333',    key:'e' },
];

function getColor(t, r, c) {
  const v = (Math.sin(r*7.3+c*3.7)*0.5+0.5)*20;
  switch(t) {
    case EL.EMPTY:  return [13,13,20];
    case EL.SAND:   return [200+v|0,168+(v*0.5)|0,(75-v*0.3)|0];
    case EL.WATER:  { const b=210+Math.sin(Date.now()/400+c*0.4)*18; return [30+(v*0.3)|0,80+(v*0.5)|0,b|0]; }
    case EL.FIRE:   { const f=Math.random(); return [255,(80+f*140)|0,(f*50)|0]; }
    case EL.PLANT:  return [20+(v*0.5)|0,140+v|0,30+(v*0.3)|0];
    case EL.STONE:  return [90+v|0,95+v|0,100+v|0];
    case EL.ICE:    return [160+v|0,210+(v*0.5)|0,240];
    case EL.LAVA:   { const l=Math.random(); return [240,(80+l*80)|0,(l*30)|0]; }
    case EL.CLOUD:  return [200+v|0,210+v|0,220+v|0];
    case EL.SMOKE:  return [110+v|0,110+v|0,120+v|0];
    case EL.EMBER:  return [255,(180+Math.random()*60)|0,0];
    case EL.ACID:   return [(110+v*0.5)|0,(210+v*0.3)|0,15+v|0];
    default: return [0,0,0];
  }
}

function resize() {
  const W = wrap.clientWidth, H = wrap.clientHeight;
  canvas.width  = Math.floor(W/CELL)*CELL;
  canvas.height = Math.floor(H/CELL)*CELL;
  COLS = canvas.width/CELL;
  ROWS = canvas.height/CELL;
  grid     = new Uint8Array(COLS*ROWS);
  nextGrid = new Uint8Array(COLS*ROWS);
  imageData = ctx.createImageData(canvas.width, canvas.height);
  pixels = imageData.data;
}

const idx   = (r,c) => r*COLS+c;
const get   = (r,c) => (r>=0&&r<ROWS&&c>=0&&c<COLS)?grid[idx(r,c)]:EL.STONE;
const set   = (r,c,v) => { if(r>=0&&r<ROWS&&c>=0&&c<COLS) nextGrid[idx(r,c)]=v; };
const rand  = () => Math.random()<0.5?1:-1;
const rand3 = () => Math.floor(Math.random()*3)-1;
const isLiq = t => t===EL.WATER||t===EL.LAVA||t===EL.ACID;
const isEmp = t => t===EL.EMPTY;

function stepCell(r,c) {
  const t = grid[idx(r,c)];
  if (!t) return;

  switch(t) {
    case EL.SAND: {
      if (isEmp(get(r+1,c)))      { set(r+1,c,t); set(r,c,0); break; }
      const d=rand();
      if (isEmp(get(r+1,c+d)))    { set(r+1,c+d,t); set(r,c,0); break; }
      if (isLiq(get(r+1,c)))      { set(r+1,c,t); set(r,c,get(r+1,c)); break; }
      if (isLiq(get(r+1,c+d)))    { set(r+1,c+d,t); set(r,c,get(r+1,c+d)); break; }
      set(r,c,t); break;
    }
    case EL.WATER: {
      // freeze near ice
      const adj=[get(r-1,c),get(r+1,c),get(r,c-1),get(r,c+1)];
      if (adj.includes(EL.ICE)&&Math.random()<0.003) { set(r,c,EL.ICE); break; }
      if (adj.includes(EL.LAVA)) { set(r,c,EL.SMOKE);
        [[r+1,c],[r-1,c],[r,c+1],[r,c-1]].forEach(([nr,nc])=>{ if(get(nr,nc)===EL.LAVA) set(nr,nc,EL.STONE); }); break; }
      if (isEmp(get(r+1,c)))     { set(r+1,c,t); set(r,c,0); break; }
      const d=rand();
      if (isEmp(get(r+1,c+d)))   { set(r+1,c+d,t); set(r,c,0); break; }
      if (isEmp(get(r+1,c-d)))   { set(r+1,c-d,t); set(r,c,0); break; }
      if (isEmp(get(r,c+d)))     { set(r,c+d,t); set(r,c,0); break; }
      if (isEmp(get(r,c-d)))     { set(r,c-d,t); set(r,c,0); break; }
      set(r,c,t); break;
    }
    case EL.FIRE: {
      if (Math.random()<0.04) { set(r,c,EL.SMOKE); break; }
      if (Math.random()<0.01) { set(r,c,0); break; }
      [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].forEach(([nr,nc])=>{
        const nt=get(nr,nc);
        if(nt===EL.PLANT&&Math.random()<0.08) set(nr,nc,EL.FIRE);
        if(nt===EL.ICE&&Math.random()<0.05)   set(nr,nc,EL.WATER);
        if(nt===EL.WATER)                      set(r,c,EL.SMOKE);
      });
      if (isEmp(get(r-1,c))&&Math.random()<0.3) set(r-1,c,EL.FIRE);
      if (Math.random()<0.02) set(r-1,c+rand3(),EL.EMBER);
      set(r,c,t); break;
    }
    case EL.PLANT: {
      [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].forEach(([nr,nc])=>{
        if(get(nr,nc)===EL.FIRE&&Math.random()<0.05) set(r,c,EL.FIRE);
      });
      if (Math.random()<0.0008) {
        const d=[[-1,0],[1,0],[0,-1],[0,1]][Math.floor(Math.random()*4)];
        if(isEmp(get(r+d[0],c+d[1]))) set(r+d[0],c+d[1],EL.PLANT);
      }
      set(r,c,t); break;
    }
    case EL.LAVA: {
      if (Math.random()<0.45) { set(r,c,t); break; }
      if (isEmp(get(r+1,c)))   { set(r+1,c,t); set(r,c,0); break; }
      const d=rand();
      if (isEmp(get(r+1,c+d))) { set(r+1,c+d,t); set(r,c,0); break; }
      if (isEmp(get(r,c+d)))   { set(r,c+d,t); set(r,c,0); break; }
      if (isEmp(get(r,c-d)))   { set(r,c-d,t); set(r,c,0); break; }
      if (Math.random()<0.0015) { set(r,c,EL.STONE); break; }
      [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].forEach(([nr,nc])=>{
        const nt=get(nr,nc);
        if(nt===EL.PLANT) set(nr,nc,EL.FIRE);
        if(nt===EL.ICE)   set(nr,nc,EL.WATER);
      });
      set(r,c,t); break;
    }
    case EL.SMOKE: {
      if (Math.random()<0.012) { set(r,c,0); break; }
      const d=rand3();
      if (isEmp(get(r-1,c+d))) { set(r-1,c+d,t); set(r,c,0); break; }
      if (isEmp(get(r-1,c)))   { set(r-1,c,t); set(r,c,0); break; }
      set(r,c,t); break;
    }
    case EL.EMBER: {
      if (Math.random()<0.06) { set(r,c,Math.random()<0.4?EL.FIRE:0); break; }
      const dr=rand3();
      if (isEmp(get(r-1,c+dr))) { set(r-1,c+dr,t); set(r,c,0); break; }
      set(r,c,t); break;
    }
    case EL.CLOUD: {
      if (Math.random()<0.007&&isEmp(get(r+1,c))) set(r+1,c,EL.WATER);
      const d=rand3();
      if (isEmp(get(r,c+d))) { set(r,c+d,t); set(r,c,0); break; }
      set(r,c,t); break;
    }
    case EL.ICE: {
      [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].forEach(([nr,nc])=>{
        if(get(nr,nc)===EL.WATER&&Math.random()<0.004) set(nr,nc,EL.ICE);
        if((get(nr,nc)===EL.FIRE||get(nr,nc)===EL.LAVA)&&Math.random()<0.04) set(r,c,EL.WATER);
      });
      set(r,c,t); break;
    }
    case EL.ACID: {
      if (isEmp(get(r+1,c)))   { set(r+1,c,t); set(r,c,0); break; }
      const d=rand();
      if (isEmp(get(r+1,c+d))) { set(r+1,c+d,t); set(r,c,0); break; }
      if (isEmp(get(r,c+d)))   { set(r,c+d,t); set(r,c,0); break; }
      [[r+1,c],[r-1,c],[r,c+1],[r,c-1]].forEach(([nr,nc])=>{
        const nt=get(nr,nc);
        if(nt&&nt!==EL.STONE&&nt!==EL.ACID&&Math.random()<0.025){
          set(nr,nc,0);
          if(Math.random()<0.25) set(r,c,EL.SMOKE);
        }
      });
      if(Math.random()<0.0008) set(r,c,0);
      set(r,c,t); break;
    }
    default: set(r,c,t);
  }
}

function step() {
  nextGrid.fill(0);
  const rev = frameCount%2===0;
  for (let r=ROWS-1;r>=0;r--) {
    for (let ci=0;ci<COLS;ci++) {
      const c = rev ? ci : COLS-1-ci;
      stepCell(r,c);
    }
  }
  [grid,nextGrid]=[nextGrid,grid];
}

let cellCount=0;
function render() {
  cellCount=0;
  const W=canvas.width;
  for (let r=0;r<ROWS;r++) {
    for (let c=0;c<COLS;c++) {
      const t=grid[idx(r,c)];
      if(t) cellCount++;
      const [R,G,B]=getColor(t,r,c);
      for (let dr=0;dr<CELL;dr++) {
        for (let dc=0;dc<CELL;dc++) {
          const i=((r*CELL+dr)*W+(c*CELL+dc))*4;
          pixels[i]=R; pixels[i+1]=G; pixels[i+2]=B; pixels[i+3]=255;
        }
      }
    }
  }
  ctx.putImageData(imageData,0,0);

  // brush outline
  const gr=Math.floor(mouseY/CELL), gc=Math.floor(mouseX/CELL);
  const half=Math.floor(brushSize/2);
  ctx.strokeStyle='rgba(255,255,255,0.45)';
  ctx.lineWidth=1;
  ctx.strokeRect((gc-half)*CELL,(gr-half)*CELL,brushSize*CELL,brushSize*CELL);
}

let frameCount2=0;
function loop(ts) {
  requestAnimationFrame(loop);
  frameCount++; frameCount2++;
  if (ts-lastFpsTime>=500) {
    const fps=Math.round(frameCount2/((ts-lastFpsTime)/1000));
    document.getElementById('fps').textContent=fps;
    document.getElementById('cellCount').textContent=cellCount.toLocaleString();
    frameCount2=0; lastFpsTime=ts;
  }
  if (!paused) for(let i=0;i<simSpeed;i++) step();
  render();
}

let selectedEl=EL.SAND;
function paintAt(cx,cy) {
  const gr=Math.floor(cy/CELL), gc=Math.floor(cx/CELL);
  const half=Math.floor(brushSize/2);
  for(let dr=-half;dr<=half;dr++)
    for(let dc=-half;dc<=half;dc++)
      if(Math.random()<0.82) {
        const r=gr+dr, c=gc+dc;
        if(r>=0&&r<ROWS&&c>=0&&c<COLS) grid[idx(r,c)]=selectedEl;
      }
}

// Mouse
canvas.addEventListener('mousedown',e=>{drawing=true;paintAt(e.offsetX,e.offsetY)});
canvas.addEventListener('mouseup',()=>drawing=false);
canvas.addEventListener('mouseleave',()=>{drawing=false;document.getElementById('cursor-label').style.opacity='0'});
canvas.addEventListener('mousemove',e=>{
  mouseX=e.offsetX; mouseY=e.offsetY;
  if(drawing) paintAt(e.offsetX,e.offsetY);
  const el=ELEMENTS.find(x=>x.id===selectedEl);
  const lbl=document.getElementById('cursor-label');
  lbl.textContent=el?el.emoji+' '+el.name:'';
  lbl.style.left=(e.clientX+14)+'px';
  lbl.style.top=(e.clientY-10)+'px';
  lbl.style.opacity='1';
});

// Touch
canvas.addEventListener('touchstart',e=>{
  e.preventDefault(); drawing=true;
  const t=e.touches[0], r=canvas.getBoundingClientRect();
  paintAt(t.clientX-r.left,t.clientY-r.top);
},{passive:false});
canvas.addEventListener('touchmove',e=>{
  e.preventDefault();
  const t=e.touches[0], r=canvas.getBoundingClientRect();
  mouseX=t.clientX-r.left; mouseY=t.clientY-r.top;
  paintAt(mouseX,mouseY);
},{passive:false});
canvas.addEventListener('touchend',()=>drawing=false);

function selectEl(id) {
  selectedEl=id;
  document.querySelectorAll('.el-btn').forEach(b=>b.classList.toggle('active',+b.dataset.id===id));
}

function buildElements() {
  const container=document.getElementById('elements');
  ELEMENTS.forEach(el=>{
    const btn=document.createElement('button');
    btn.className='el-btn'+(el.id===selectedEl?' active':'');
    btn.dataset.id=el.id;
    btn.title=el.name+' ['+el.key+']';
    btn.innerHTML=`<div class="el-dot" style="background:${el.color};box-shadow:0 0 5px ${el.color}88"></div>${el.emoji} ${el.name}`;
    btn.addEventListener('click',()=>selectEl(el.id));
    container.appendChild(btn);
  });
}

document.getElementById('brushSize').addEventListener('input',e=>{
  brushSize=+e.target.value;
  document.getElementById('brushLabel').textContent=brushSize;
});
document.getElementById('speedSlider').addEventListener('input',e=>simSpeed=+e.target.value);

document.getElementById('btnClear').addEventListener('click',()=>grid.fill(0));
document.getElementById('btnPause').addEventListener('click',function(){
  paused=!paused;
  this.textContent=paused?'▶':'⏸';
  document.getElementById('pauseTag').style.display=paused?'block':'none';
});
document.getElementById('btnPreset').addEventListener('click',randomPreset);

document.addEventListener('keydown',e=>{
  if(e.code==='Space'){document.getElementById('btnPause').click();e.preventDefault();}
  if(e.key.toLowerCase()==='c') grid.fill(0);
  const found=ELEMENTS.find(el=>el.key===e.key);
  if(found) selectEl(found.id);
});

function randomPreset() {
  grid.fill(0);
  const presets=[
    ()=>{ // Volcano
      for(let c=0;c<COLS;c++) grid[idx(ROWS-1,c)]=EL.STONE;
      const m=Math.floor(COLS/2);
      for(let r=Math.floor(ROWS*0.38);r<ROWS-1;r++){
        const w=Math.floor((ROWS-1-r)*0.75);
        grid[idx(r,m-w)]=EL.STONE; grid[idx(r,m+w)]=EL.STONE;
      }
      for(let r=Math.floor(ROWS*0.33);r<Math.floor(ROWS*0.42);r++)
        for(let c=m-2;c<=m+2;c++) grid[idx(r,c)]=EL.LAVA;
    },
    ()=>{ // Snowstorm
      for(let c=0;c<COLS;c++) grid[idx(ROWS-1,c)]=EL.STONE;
      for(let c=0;c<COLS;c+=6) grid[idx(1,c)]=EL.CLOUD;
      for(let r=Math.floor(ROWS*0.4);r<ROWS-1;r+=3)
        for(let c=0;c<COLS;c+=4) if(Math.random()<0.3) grid[idx(r,c)]=EL.ICE;
    },
    ()=>{ // Forest fire
      for(let c=0;c<COLS;c++) grid[idx(ROWS-1,c)]=EL.STONE;
      for(let r=ROWS-2;r>=Math.floor(ROWS*0.45);r-=2)
        for(let c=0;c<COLS;c+=2) if(Math.random()<0.45) grid[idx(r,c)]=EL.PLANT;
      for(let r=Math.floor(ROWS*0.45);r<ROWS-1;r++) grid[idx(r,Math.floor(COLS/2))]=EL.FIRE;
    },
    ()=>{ // Hourglass
      for(let c=2;c<COLS-2;c++){
        for(let r=1;r<Math.floor(ROWS*0.44);r++) if(Math.random()<0.85) grid[idx(r,c)]=EL.SAND;
        grid[idx(Math.floor(ROWS*0.46),c)]=EL.STONE;
      }
      grid[idx(Math.floor(ROWS*0.46),Math.floor(COLS/2))]=EL.EMPTY;
    },
    ()=>{ // Acid rain
      for(let c=0;c<COLS;c++) grid[idx(ROWS-1,c)]=EL.STONE;
      for(let c=0;c<COLS;c++) grid[idx(0,c)]=EL.STONE;
      for(let r=0;r<ROWS;r++){grid[idx(r,0)]=EL.STONE;grid[idx(r,COLS-1)]=EL.STONE;}
      for(let c=2;c<COLS-2;c+=3) grid[idx(2,c)]=EL.ACID;
      for(let r=Math.floor(ROWS*0.3);r<ROWS-1;r++)
        for(let c=5;c<COLS-5;c++) if(Math.random()<0.35) grid[idx(r,c)]=[EL.SAND,EL.PLANT,EL.ICE][Math.floor(Math.random()*3)];
    },
  ];
  presets[Math.floor(Math.random()*presets.length)]();
}

window.addEventListener('resize',()=>{
  resize();
});

resize();
buildElements();
randomPreset();
requestAnimationFrame(loop);
