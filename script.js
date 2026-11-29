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

/* Air quality chart: grouped columns, relative MAE by correction method */
(function aqChart() {
  const svg = document.getElementById('aq-chart');
  const tip = document.getElementById('aq-tip');
  if (!svg) return;
  const data = [
    { k: 'ALT', non: 20.52, smoke: 23.68 },
    { k: 'ATM', non: 51.03, smoke: 24.21 },
    { k: 'CF=1', non: 53.78, smoke: 50.76 },
  ];
  const series = [
    { key: 'non', name: 'Non-smoke', color: 'var(--nonsmoke)' },
    { key: 'smoke', name: 'Wildfire smoke', color: 'var(--smoke)' },
  ];
  const W = 480, H = 250, L = 36, R = 8, T = 16, B = 34;
  const ph = H - T - B, max = 60;
  const y = v => T + ph - (v / max) * ph;
  const el = (name, attrs, parent = svg) => {
    const n = document.createElementNS(SVGNS, name);
    Object.entries(attrs).forEach(([a, v]) => n.setAttribute(a, v));
    parent.appendChild(n); return n;
  };

  [0, 20, 40, 60].forEach(t => {
    el('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), class: 'grid' });
    el('text', { x: L - 8, y: y(t) + 4, 'text-anchor': 'end' }).textContent = t;
  });

  const band = (W - L - R) / data.length, bw = 24, gap = 2;
  const bars = [];
  data.forEach((d, i) => {
    const cx = L + band * i + band / 2;
    el('text', { x: cx, y: H - 10, 'text-anchor': 'middle', class: 'cat' }).textContent = d.k;
    series.forEach((s, j) => {
      const v = d[s.key];
      const x = cx + (j === 0 ? -bw - gap / 2 : gap / 2);
      const top = y(v), base = y(0), r = 4;
      const path = `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${base} Z`;
      const bar = el('path', { d: path, fill: s.color, class: 'bar' });
      el('text', { x: x + bw / 2, y: top - 5, 'text-anchor': 'middle', class: 'val' }).textContent = Math.round(v);
      const hit = el('rect', { x: x - 4, y: T, width: bw + 6, height: ph, class: 'hit', tabindex: 0,
        'aria-label': `${d.k}, ${s.name}: ${v.toFixed(1)}% relative MAE` });
      bars.push(bar);
      const show = () => {
        bars.forEach(b => b.classList.toggle('dim', b !== bar));
        const box = svg.getBoundingClientRect(), fig = svg.parentElement.getBoundingClientRect();
        tip.textContent = `${d.k}, ${s.name}: ${v.toFixed(1)}%`;
        tip.style.left = `${box.left - fig.left + ((x + bw / 2) / W) * box.width}px`;
        tip.style.top = `${box.top - fig.top + (top / H) * box.height - 6}px`;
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
