// ═══════════════════════════════════════
//  PIXEL WORLD — Falling Sand Simulator
// ═══════════════════════════════════════

const CELL = 4; // pixel size of each cell
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const wrap = document.getElementById('canvas-wrap');

let COLS, ROWS, grid, nextGrid, imageData, pixels;
let paused = false;
let drawing = false;
let mouseX = 0, mouseY = 0;
let brushSize = 3;
let simSpeed = 3;
let frameCount = 0, lastFpsTime = performance.now();
let currentFps = 60;

// ── Element Definitions ──────────────────
const EL = {
  EMPTY:  0,
  SAND:   1,
  WATER:  2,
  FIRE:   3,
  PLANT:  4,
  STONE:  5,
  ICE:    6,
  LAVA:   7,
  SMOKE:  8,
  EMBER:  9,
  CLOUD:  10,
  ACID:   11,
};

const ELEMENTS = [
  { id: EL.EMPTY,  name: 'Erase',  emoji: '⬛', color: '#0d0d14', key: '0' },
  { id: EL.SAND,   name: 'Sand',   emoji: '🏜', color: '#c8a84b', key: '1' },
  { id: EL.WATER,  name: 'Water',  emoji: '💧', color: '#3b82f6', key: '2' },
  { id: EL.FIRE,   name: 'Fire',   emoji: '🔥', color: '#ef4444', key: '3' },
  { id: EL.PLANT,  name: 'Plant',  emoji: '🌿', color: '#22c55e', key: '4' },
  { id: EL.STONE,  name: 'Stone',  emoji: '🪨', color: '#6b7280', key: '5' },
  { id: EL.ICE,    name: 'Ice',    emoji: '❄️', color: '#93c5fd', key: '6' },
  { id: EL.LAVA,   name: 'Lava',   emoji: '🌋', color: '#f97316', key: '7' },
  { id: EL.CLOUD,  name: 'Cloud',  emoji: '☁️', color: '#e2e8f0', key: '8' },
  { id: EL.ACID,   name: 'Acid',   emoji: '🧪', color: '#a3e635', key: '9' },
  { id: EL.SMOKE,  name: 'Smoke',  emoji: '💨', color: '#9ca3af', key: '-' },
  { id: EL.EMBER,  name: 'Ember',  emoji: '✨', color: '#fbbf24', key: '=' },
];

// color variants for visual richness
function getColor(type, r, c) {
  const v = (Math.sin(r * 7.3 + c * 3.7) * 0.5 + 0.5) * 20;
  switch(type) {
    case EL.EMPTY:  return [13, 13, 20];
    case EL.SAND:   return [200+v, 168+v*0.5, 75-v*0.3|0];
    case EL.WATER: {
      const t = (Date.now() / 300 + r * 0.3) % 1;
      const b = 210 + Math.sin(t*Math.PI*2 + c*0.4)*20;
      return [30+v*0.3|0, 80+v*0.5|0, b|0];
    }
    case EL.FIRE: {
      const f = Math.random();
      return [255, (80 + f*140)|0, (f*50)|0];
    }
    case EL.PLANT:  return [20+v*0.5|0, 150+v|0, 30+v*0.3|0];
    case EL.STONE:  return [90+v|0, 95+v|0, 100+v|0];
    case EL.ICE:    return [160+v|0, 210+v*0.5|0, 240];
    case EL.LAVA: {
      const l = Math.random();
      return [240, (80+l*80)|0, (l*30)|0];
    }
    case EL.CLOUD:  return [200+v|0, 210+v|0, 220+v|0];
    case EL.SMOKE:  return [120+v|0, 120+v|0, 130+v|0];
    case EL.EMBER:  return [255, (180+Math.random()*60)|0, 0];
    case EL.ACID:   return [(120+v*0.5)|0, (220+v*0.3)|0, 20+v|0];
    default: return [0,0,0];
  }
}

// ── Grid ────────────────────────────────
function resize() {
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  canvas.width  = Math.floor(w / CELL) * CELL;
  canvas.height = Math.floor(h / CELL) * CELL;
  COLS = canvas.width  / CELL;
  ROWS = canvas.height / CELL;
  grid     = new Uint8Array(COLS * ROWS);
  nextGrid = new Uint8Array(COLS * ROWS);
  imageData = ctx.createImageData(COLS, ROWS);
  pixels = imageData.data;
}

const idx = (r, c) => r * COLS + c;
const get = (r, c) => (r >= 0 && r < ROWS && c >= 0 && c < COLS) ? grid[idx(r, c)] : EL.STONE;
const set = (r, c, v) => { if (r >= 0 && r < ROWS && c >= 0 && c < COLS) nextGrid[idx(r, c)] = v; };
const isLiquid = t => t === EL.WATER || t === EL.LAVA || t === EL.ACID;
const isSolid  = t => t === EL.SAND || t === EL.STONE || t === EL.ICE || t === EL.PLANT;
const isEmpty  = t => t === EL.EMPTY;

// ── Physics ──────────────────────────────
function stepCell(r, c) {
  const t = grid[idx(r, c)];
  if (t === EL.EMPTY) return;

  // Already processed this tick (simple flag: set nextGrid)
  if (nextGrid[idx(r, c)] !== EL.EMPTY && nextGrid[idx(r, c)] !== t) return;

  const rand  = () => Math.random() < 0.5 ? 1 : -1;
  const rand3 = () => Math.floor(Math.random() * 3) - 1;

  switch(t) {

    case EL.SAND: {
      if (isEmpty(get(r+1,c))) { set(r+1,c,EL.SAND); set(r,c,EL.EMPTY); break; }
      const d = rand();
      if (isEmpty(get(r+1,c+d))) { set(r+1,c+d,EL.SAND); set(r,c,EL.EMPTY); break; }
      if (isLiquid(get(r+1,c))) { set(r+1,c,EL.SAND); set(r,c,get(r+1,c)); break; }
      if (isLiquid(get(r+1,c+d))) { set(r+1,c+d,EL.SAND); set(r,c,get(r+1,c+d)); break; }
      set(r,c,t); break;
    }

    case EL.WATER: {
      if (isEmpty(get(r+1,c))) { set(r+1,c,EL.WATER); set(r,c,EL.EMPTY); break; }
      const d = rand();
      if (isEmpty(get(r+1,c+d))) { set(r+1,c+d,EL.WATER); set(r,c,EL.EMPTY); break; }
      if (isEmpty(get(r+1,c-d))) { set(r+1,c-d,EL.WATER); set(r,c,EL.EMPTY); break; }
      if (isEmpty(get(r,c+d)))   { set(r,c+d,EL.WATER);   set(r,c,EL.EMPTY); break; }
      if (isEmpty(get(r,c-d)))   { set(r,c-d,EL.WATER);   set(r,c,EL.EMPTY); break; }
      // Water touches lava → stone + steam
      const nb = [get(r+1,c),get(r-1,c),get(r,c+1),get(r,c-1)];
      if (nb.includes(EL.LAVA)) {
        set(r,c,EL.SMOKE);
        const lr = [r+1,r-1,r,r].find((_,i)=>[get(r+1,c),get(r-1,c),get(r,c+1),get(r,c-1)][i]===EL.LAVA);
        const lc = [c,c,c+1,c-1].find((_,i)=>[get(r+1,c),get(r-1,c),get(r,c+1),get(r,c-1)][i]===EL.LAVA);
        if(lr!==undefined) set(lr,lc,EL.STONE); break;
      }
      set(r,c,t); break;
    }

    case EL.FIRE: {
      // Rise as smoke/ember
      if (Math.random() < 0.04) { set(r,c,EL.SMOKE); break; }
      if (Math.random() < 0.015) { set(r,c,EL.EMPTY); break; }
      // Spread to neighbours
      const spread = (nr,nc) => {
        const nt = get(nr,nc);
        if (nt===EL.PLANT) { set(nr,nc,EL.FIRE); }
        if (nt===EL.ICE)   { if(Math.random()<0.05) set(nr,nc,EL.WATER); }
        if (nt===EL.WATER) { set(r,c,EL.SMOKE); }
      };
      spread(r-1,c); spread(r,c+1); spread(r,c-1); spread(r+1,c);
      if (isEmpty(get(r-1,c)) && Math.random()<0.3) { set(r-1,c,EL.FIRE); }
      if (Math.random()<0.02) set(r-1,c,EL.EMBER);
      set(r,c,t); break;
    }

    case EL.PLANT: {
      // Grow slowly toward empty neighbours
      if (Math.random() < 0.001) {
        const dr=[r-1,r+1,r,r]; const dc=[c,c,c-1,c+1];
        const i = Math.floor(Math.random()*4);
        if (isEmpty(get(dr[i],dc[i]))) set(dr[i],dc[i],EL.PLANT);
      }
      set(r,c,t); break;
    }

    case EL.LAVA: {
      // Flows like water but slower
      if (Math.random() < 0.4) { set(r,c,t); break; }
      if (isEmpty(get(r+1,c))) { set(r+1,c,EL.LAVA); set(r,c,EL.EMPTY); break; }
      const d = rand();
      if (isEmpty(get(r+1,c+d))) { set(r+1,c+d,EL.LAVA); set(r,c,EL.EMPTY); break; }
      if (isEmpty(get(r,c+d)))   { set(r,c+d,EL.LAVA);   set(r,c,EL.EMPTY); break; }
      if (isEmpty(get(r,c-d)))   { set(r,c-d,EL.LAVA);   set(r,c,EL.EMPTY); break; }
      // Lava cools to stone slowly
      if (Math.random()<0.002) { set(r,c,EL.STONE); break; }
      // Lava sets plants on fire
      [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].forEach(([nr,nc])=>{
        if(get(nr,nc)===EL.PLANT) set(nr,nc,EL.FIRE);
        if(get(nr,nc)===EL.ICE)   set(nr,nc,EL.WATER);
      });
      set(r,c,t); break;
    }

    case EL.SMOKE: {
      if (Math.random() < 0.015) { set(r,c,EL.EMPTY); break; }
      const d2 = rand3();
      if (isEmpty(get(r-1,c+d2))) { set(r-1,c+d2,EL.SMOKE); set(r,c,EL.EMPTY); break; }
      if (isEmpty(get(r-1,c)))    { set(r-1,c,EL.SMOKE);     set(r,c,EL.EMPTY); break; }
      set(r,c,t); break;
    }

    case EL.EMBER: {
      if (Math.random() < 0.05) {
        if(isEmpty(get(r,c))) break;
        set(r,c,Math.random()<0.5?EL.FIRE:EL.EMPTY); break;
      }
      if (isEmpty(get(r-1,c+rand3()))) { set(r-1,c+rand3(),EL.EMBER); set(r,c,EL.EMPTY); break; }
      set(r,c,t); break;
    }

    case EL.CLOUD: {
      // Drift horizontally, occasionally rain
      const d3 = rand3();
      if (isEmpty(get(r,c+d3))) { set(r,c+d3,EL.CLOUD); set(r,c,EL.EMPTY); break; }
      if (Math.random()<0.008 && isEmpty(get(r+1,c))) set(r+1,c,EL.WATER);
      set(r,c,t); break;
    }

    case EL.ICE: {
      // Freeze adjacent water
      [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].forEach(([nr,nc])=>{
        if(get(nr,nc)===EL.WATER && Math.random()<0.005) set(nr,nc,EL.ICE);
      });
      set(r,c,t); break;
    }

    case EL.ACID: {
      if (isEmpty(get(r+1,c))) { set(r+1,c,EL.ACID); set(r,c,EL.EMPTY); break; }
      const d=rand();
      if (isEmpty(get(r+1,c+d))) { set(r+1,c+d,EL.ACID); set(r,c,EL.EMPTY); break; }
      if (isEmpty(get(r,c+d)))   { set(r,c+d,EL.ACID);   set(r,c,EL.EMPTY); break; }
      // Dissolve neighbours (not stone or ice)
      [[r+1,c],[r-1,c],[r,c+1],[r,c-1]].forEach(([nr,nc])=>{
        const nt=get(nr,nc);
        if(nt!==EL.EMPTY&&nt!==EL.STONE&&nt!==EL.ACID&&Math.random()<0.03){
          set(nr,nc,EL.EMPTY);
          if(Math.random()<0.3) set(r,c,EL.SMOKE);
        }
      });
      if(Math.random()<0.001) set(r,c,EL.EMPTY);
      set(r,c,t); break;
    }

    default: set(r,c,t);
  }
}

// ── Simulation Step ──────────────────────
function step() {
  nextGrid.fill(EL.EMPTY);
  // Alternate scan direction to avoid bias
  const rev = (frameCount % 2 === 0);
  for (let r = ROWS - 1; r >= 0; r--) {
    const rStart = rev ? 0 : COLS - 1;
    const rEnd   = rev ? COLS : -1;
    const rStep  = rev ? 1 : -1;
    for (let c = rStart; c !== rEnd; c += rStep) {
      stepCell(r, c);
    }
  }
  [grid, nextGrid] = [nextGrid, grid];
}

// ── Render ───────────────────────────────
let cellCount = 0;
function render() {
  cellCount = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const t = grid[idx(r, c)];
      if (t !== EL.EMPTY) cellCount++;
      const [R, G, B] = getColor(t, r, c);
      const i = (r * COLS + c) * 4;
      pixels[i]   = R;
      pixels[i+1] = G;
      pixels[i+2] = B;
      pixels[i+3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);

  // Draw cursor preview
  const gr = Math.floor(mouseY / CELL);
  const gc = Math.floor(mouseX / CELL);
  const half = Math.floor(brushSize / 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    (gc - half) * CELL, (gr - half) * CELL,
    brushSize * CELL, brushSize * CELL
  );
}

// ── Main Loop ────────────────────────────
let simAccum = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  frameCount++;

  // FPS
  if (ts - lastFpsTime >= 500) {
    currentFps = Math.round(frameCount / ((ts - lastFpsTime) / 1000));
    frameCount = 0;
    lastFpsTime = ts;
    document.getElementById('fps').textContent = currentFps + ' FPS';
    document.getElementById('cellCount').textContent = cellCount.toLocaleString() + ' cells';
  }

  if (!paused) {
    for (let i = 0; i < simSpeed; i++) step();
  }

  render();
}

// ── Drawing ──────────────────────────────
let selectedEl = EL.SAND;

function paintAt(cx, cy) {
  const gr = Math.floor(cy / CELL);
  const gc = Math.floor(cx / CELL);
  const half = Math.floor(brushSize / 2);
  for (let dr = -half; dr <= half; dr++) {
    for (let dc = -half; dc <= half; dc++) {
      if (Math.random() < 0.85) {
        const r = gr + dr, c = gc + dc;
        if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
          grid[idx(r, c)] = selectedEl;
        }
      }
    }
  }
}

canvas.addEventListener('mousedown', e => { drawing = true; paintAt(e.offsetX, e.offsetY); });
canvas.addEventListener('mouseup',   () => drawing = false);
canvas.addEventListener('mouseleave',() => drawing = false);
canvas.addEventListener('mousemove', e => {
  mouseX = e.offsetX;
  mouseY = e.offsetY;
  if (drawing) paintAt(e.offsetX, e.offsetY);

  // Floating label
  const label = document.getElementById('cursor-label');
  const el = ELEMENTS.find(x => x.id === selectedEl);
  label.textContent = el ? el.emoji + ' ' + el.name : '';
  label.style.left  = (e.clientX + 14) + 'px';
  label.style.top   = (e.clientY - 10) + 'px';
  label.style.opacity = '1';
});
canvas.addEventListener('mouseleave', () => {
  document.getElementById('cursor-label').style.opacity = '0';
});

// Touch support
canvas.addEventListener('touchstart', e => {
  e.preventDefault();
  drawing = true;
  const t = e.touches[0];
  const rect = canvas.getBoundingClientRect();
  paintAt(t.clientX - rect.left, t.clientY - rect.top);
}, { passive: false });
canvas.addEventListener('touchmove', e => {
  e.preventDefault();
  const t = e.touches[0];
  const rect = canvas.getBoundingClientRect();
  mouseX = t.clientX - rect.left;
  mouseY = t.clientY - rect.top;
  paintAt(mouseX, mouseY);
}, { passive: false });
canvas.addEventListener('touchend', () => drawing = false);

// ── Build UI ─────────────────────────────
function buildElements() {
  const container = document.getElementById('elements');
  ELEMENTS.forEach(el => {
    const btn = document.createElement('button');
    btn.className = 'el-btn' + (el.id === selectedEl ? ' active' : '');
    btn.dataset.id = el.id;
    btn.innerHTML = `
      <div class="el-dot" style="background:${el.color};box-shadow:0 0 6px ${el.color}66"></div>
      ${el.emoji} ${el.name}
      <span style="font-size:.55rem;opacity:.5">[${el.key}]</span>
    `;
    btn.addEventListener('click', () => selectEl(el.id));
    container.appendChild(btn);
  });
}

function selectEl(id) {
  selectedEl = id;
  document.querySelectorAll('.el-btn').forEach(b => {
    b.classList.toggle('active', +b.dataset.id === id);
  });
}

// ── Controls ─────────────────────────────
document.getElementById('brushSize').addEventListener('input', e => {
  brushSize = +e.target.value;
  document.getElementById('brushLabel').textContent = brushSize + 'px';
});
document.getElementById('speedSlider').addEventListener('input', e => {
  simSpeed = +e.target.value;
  document.getElementById('speedLabel').textContent = '×' + simSpeed;
});
document.getElementById('btnClear').addEventListener('click', () => grid.fill(EL.EMPTY));
document.getElementById('btnPause').addEventListener('click', function() {
  paused = !paused;
  this.textContent = paused ? '▶ Play' : '⏸ Pause';
});
document.getElementById('btnPreset').addEventListener('click', randomPreset);

// ── Keyboard shortcuts ───────────────────
document.addEventListener('keydown', e => {
  if (e.code === 'Space') { document.getElementById('btnPause').click(); e.preventDefault(); }
  if (e.key.toLowerCase() === 'c') grid.fill(EL.EMPTY);
  const found = ELEMENTS.find(el => el.key === e.key);
  if (found) selectEl(found.id);
});

// ── Random presets ───────────────────────
function randomPreset() {
  grid.fill(EL.EMPTY);
  const choices = [
    () => { // Volcano
      for (let c = 0; c < COLS; c++) grid[idx(ROWS-1,c)] = EL.STONE;
      const mid = Math.floor(COLS/2);
      for (let r = Math.floor(ROWS*0.4); r < ROWS-1; r++) {
        const w = Math.floor((ROWS-1-r)*0.8);
        grid[idx(r,mid-w)] = EL.STONE;
        grid[idx(r,mid+w)] = EL.STONE;
      }
      for (let r = Math.floor(ROWS*0.35); r < Math.floor(ROWS*0.45); r++) {
        for (let c = mid-2; c<=mid+2; c++) grid[idx(r,c)] = EL.LAVA;
      }
    },
    () => { // Rain
      for (let c = 0; c < COLS; c++) grid[idx(ROWS-1,c)] = EL.STONE;
      for (let i = 0; i < COLS; i += 8) grid[idx(0, i)] = EL.CLOUD;
    },
    () => { // Forest fire
      for (let c = 0; c < COLS; c++) grid[idx(ROWS-1,c)] = EL.STONE;
      for (let r = ROWS-2; r >= Math.floor(ROWS*0.5); r -= 3) {
        for (let c = 0; c < COLS; c += 2) {
          if (Math.random()<0.4) grid[idx(r,c)] = EL.PLANT;
        }
      }
      const fc = Math.floor(COLS/2);
      for (let r = Math.floor(ROWS*0.5); r < ROWS-1; r++) grid[idx(r,fc)] = EL.FIRE;
    },
    () => { // Hourglass
      for (let c = 2; c < COLS-2; c++) {
        for (let r = 0; r < Math.floor(ROWS*0.45); r++) {
          if (Math.random()<0.8) grid[idx(r,c)] = EL.SAND;
        }
        grid[idx(Math.floor(ROWS*0.47),c)] = EL.STONE;
      }
      const mid2 = Math.floor(COLS/2);
      grid[idx(Math.floor(ROWS*0.47), mid2)] = EL.EMPTY;
    },
    () => { // Acid bath
      for (let c = 0; c < COLS; c++) grid[idx(ROWS-1,c)] = EL.STONE;
      for (let c = 0; c < COLS; c++) grid[idx(0,c)] = EL.STONE;
      for (let r = 0; r < ROWS; r++) { grid[idx(r,0)] = EL.STONE; grid[idx(r,COLS-1)] = EL.STONE; }
      for (let r = 2; r < 6; r++) for (let c = 2; c < COLS-2; c++) grid[idx(r,c)] = EL.ACID;
      for (let r = Math.floor(ROWS*0.3); r < Math.floor(ROWS*0.9); r++) {
        for (let c = 5; c < COLS-5; c++) {
          if (Math.random()<0.4) grid[idx(r,c)] = [EL.SAND,EL.PLANT,EL.STONE,EL.ICE][Math.floor(Math.random()*4)];
        }
      }
    }
  ];
  choices[Math.floor(Math.random()*choices.length)]();
}

// ── Init ─────────────────────────────────
window.addEventListener('resize', () => {
  const old = grid ? grid.slice() : null;
  resize();
  if (old) {
    // restore what fits
    const oldRows = Math.floor(old.length / COLS);
    for (let r = 0; r < Math.min(oldRows, ROWS); r++)
      for (let c = 0; c < COLS; c++)
        grid[idx(r,c)] = old[r*COLS+c] ?? EL.EMPTY;
  }
});

resize();
buildElements();
randomPreset();
requestAnimationFrame(loop);
