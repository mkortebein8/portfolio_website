const SVGNS = 'http://www.w3.org/2000/svg';
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Hero: an adaptive quadtree, the same idea as S2-cell partitioning.
   Squares split while they hold too many points; the finest cells are filled.
   It draws once on load, one level at a time. */
(function quadtree() {
  const svg = document.getElementById('quadtree');
  if (!svg) return;
  const S = 512, MAX_DEPTH = 6, CAP = 6;
  svg.setAttribute('viewBox', `-2 -2 ${S + 4} ${S + 4}`);

  // Seeded random so the grid looks the same on every visit
  let seed = 20270515;
  const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;

  // Points clustered around a few "cities"
  const hubs = [[150, 170, 60, 160], [360, 300, 45, 110], [270, 120, 30, 60], [110, 390, 35, 50]];
  const pts = [];
  hubs.forEach(([x, y, r, n]) => {
    for (let i = 0; i < n; i++) pts.push([x + gauss() * r, y + gauss() * r]);
  });
  for (let i = 0; i < 40; i++) pts.push([rand() * S, rand() * S]);

  const levels = Array.from({ length: MAX_DEPTH + 1 }, () => []);
  (function split(x, y, s, d, p) {
    const leaf = d === MAX_DEPTH || p.length <= CAP;
    levels[d].push({ x, y, s, finest: leaf && d >= MAX_DEPTH - 1 && p.length > 2 });
    if (leaf) return;
    const h = s / 2;
    [[x, y], [x + h, y], [x, y + h], [x + h, y + h]].forEach(([qx, qy]) =>
      split(qx, qy, h, d + 1, p.filter(([px, py]) => px >= qx && px < qx + h && py >= qy && py < qy + h)));
  })(0, 0, S, 0, pts);

  const groups = levels.map((cells, d) => {
    const g = document.createElementNS(SVGNS, 'g');
    g.setAttribute('class', 'q');
    cells.forEach(c => {
      const r = document.createElementNS(SVGNS, 'rect');
      r.setAttribute('x', c.x); r.setAttribute('y', c.y);
      r.setAttribute('width', c.s); r.setAttribute('height', c.s);
      if (d === 0) r.setAttribute('class', 'frame');
      if (c.finest) r.setAttribute('class', 'leaf');
      g.appendChild(r);
    });
    svg.appendChild(g);
    return g;
  });

  if (reduceMotion) { groups.forEach(g => g.classList.add('on')); return; }
  groups.forEach((g, i) => setTimeout(() => g.classList.add('on'), 150 + i * 170));
})();

/* Air quality map: swap between PurpleAir corrections */
(function aqMap() {
  const img = document.getElementById('aq-map');
  if (!img) return;
  const buttons = img.parentElement.querySelectorAll('.seg button');
  buttons.forEach(btn => btn.addEventListener('click', () => {
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    img.src = btn.dataset.src;
    img.alt = btn.dataset.alt;
  }));
})();

/* GeoDuel chart: horizontal grouped bars, median error in meters on a log axis */
(function gdChart() {
  const svg = document.getElementById('gd-chart');
  const tip = document.getElementById('gd-tip');
  if (!svg) return;
  const data = [
    { k: 'CLIP + head', random: 12.6, block: 76.0 },
    { k: 'StreetCLIP + head', sub: 'Hard and Impossible', random: 13.1, block: 83.8 },
    { k: 'GeoCLIP + head', random: 16.46, block: 102.7 },
    { k: 'Middle of campus', sub: 'baseline', random: 1031.5, block: 986.7 },
    { k: 'GeoCLIP zero-shot', sub: 'Easy', random: 1183.8, block: 1207.3 },
  ];
  const series = [
    { key: 'random', name: 'Random split', color: 'var(--s1)' },
    { key: 'block', name: '100 m blocks held out', color: 'var(--s2)' },
  ];
  const W = 480, H = 270, L = 136, R = 52, T = 6, B = 24;
  const lo = 10, hi = 2000, pw = W - L - R, ph = H - T - B;
  const x = v => L + (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) * pw;
  const fmt = v => v >= 1000 ? `${(v / 1000).toFixed(2)} km` : `${Math.round(v)} m`;
  const el = (name, attrs, parent = svg) => {
    const n = document.createElementNS(SVGNS, name);
    Object.entries(attrs).forEach(([a, v]) => n.setAttribute(a, v));
    parent.appendChild(n); return n;
  };

  [[10, '10 m'], [100, '100 m'], [1000, '1 km']].forEach(([t, label]) => {
    el('line', { x1: x(t), x2: x(t), y1: T, y2: T + ph, class: 'grid' });
    el('text', { x: x(t), y: H - 6, 'text-anchor': 'middle' }).textContent = label;
  });

  const band = ph / data.length, bh = 13, gap = 2;
  const bars = [];
  data.forEach((d, i) => {
    const cy = T + band * i + band / 2;
    el('text', { x: L - 10, y: d.sub ? cy - 2 : cy + 4, 'text-anchor': 'end', class: 'cat' }).textContent = d.k;
    if (d.sub) el('text', { x: L - 10, y: cy + 13, 'text-anchor': 'end' }).textContent = d.sub;
    series.forEach((s, j) => {
      const v = d[s.key];
      const y0 = j === 0 ? cy - bh - gap / 2 : cy + gap / 2;
      const end = x(v), r = 3;
      const path = `M${L},${y0} H${end - r} Q${end},${y0} ${end},${y0 + r} V${y0 + bh - r} Q${end},${y0 + bh} ${end - r},${y0 + bh} H${L} Z`;
      const bar = el('path', { d: path, fill: s.color, class: 'bar' });
      el('text', { x: end + 5, y: y0 + bh - 2.5, class: 'val' }).textContent = fmt(v);
      const hit = el('rect', { x: L, y: y0 - 1, width: pw + R - 4, height: bh + 2, class: 'hit', tabindex: 0,
        'aria-label': `${d.k}, ${s.name}: median error ${fmt(v)}` });
      bars.push(bar);
      const show = () => {
        bars.forEach(b => b.classList.toggle('dim', b !== bar));
        const box = svg.getBoundingClientRect(), fig = svg.parentElement.getBoundingClientRect();
        tip.textContent = `${d.k}, ${s.name}: ${fmt(v)}`;
        tip.style.left = `${box.left - fig.left + (end / W) * box.width}px`;
        tip.style.top = `${box.top - fig.top + (y0 / H) * box.height - 4}px`;
        tip.hidden = false;
      };
      const hide = () => { bars.forEach(b => b.classList.remove('dim')); tip.hidden = true; };
      hit.addEventListener('mouseenter', show); hit.addEventListener('focus', show);
      hit.addEventListener('mouseleave', hide); hit.addEventListener('blur', hide);
    });
  });
})();

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();
