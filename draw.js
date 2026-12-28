'use strict';
// Draws the panes, the crack edges and the cross-sections as SVG. The colours are in style.css.
const Draw = (() => {
  const { W, H, random, dist } = Fracture;
  const f = (n) => Math.round(n * 10) / 10;
  const line = (points) => 'M' + points.map((p) => `${f(p[0])} ${f(p[1])}`).join('L');
  const blob = (rnd, [x, y], r, n, rough) => line(Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, d = r * rnd.between(1 - rough, 1 + rough); return [x + d * Math.cos(a), y + d * Math.sin(a)]; })) + 'Z';

  // Each crack is a dark line with a light one beside it, as light catches one side of a crack.
  const crackLines = (cracks, colour = () => '') => {
    const by = new Map();
    for (const c of cracks) { const k = colour(c); by.set(k, (by.get(k) ?? '') + line(c.points)); }
    return [...by].map(([k, d]) => `<path class="glint" d="${d}" transform="translate(1 1)"/><path class="crack ${k}" d="${d}"/>`).join('');
  };
  function badge([x, y], text, name, k) {
    return `<g class="badge ${name}" transform="translate(${f(x)} ${f(y)}) scale(${k})"><circle r="15"/><text y="6">${text}</text></g>`;
  }
  // Keeps a letter inside the pane and off the point of impact itself.
  const beside = ([x, y], d) => [x + (x > W - 2 * d ? -d : d), y + (y < 2 * d ? d : -d)];

  function pane(ex, seen, size = 1) { // size: larger letters on a small screen
    const rnd = random(`art ${ex.code}`);
    let out = '';
    if (ex.mode === 'S') {
      out = crackLines(ex.cracks, (c) => (seen && (c.owner === seen.a || c.owner === seen.b) ? `own${c.owner}` : seen ? 'faded' : ''));
      ex.centres.forEach((c) => { out += `<path class="crush" d="${blob(rnd, c, 6, 11, 0.4)}"/>`; });
      return { art: out, marks: (seen?.stops ?? []).map((s) => `<circle class="stop" cx="${f(s.at[0])}" cy="${f(s.at[1])}" r="11"/>`).join('')
        + ex.centres.map((c, i) => badge(beside(c, 18 + 8 * size), 'ABCD'[i], seen && (i === seen.a || i === seen.b) ? `own${i}` : '', size)).join('') };
    }
    out = crackLines(ex.cracks);
    if (ex.mode === 'E') {
      if (ex.glass !== 'tempered') out += `<path class="crush" d="${blob(rnd, ex.centre, 6, 11, 0.4)}"/>`;
      return { art: `${out}<path class="spot" d="${line(ex.spot)}"/>`, marks: `<circle class="stop" cx="${f(ex.spot[ex.spot.length >> 1][0])}" cy="${f(ex.spot[ex.spot.length >> 1][1])}" r="30"/>` };
    }
    if (ex.what === 'low') {
      if (ex.level === 3 && rnd() < 0.6) { // a piece has fallen out: a hole with corners, not a bullet hole
        const near = ex.cracks.filter((c) => c.kind === 'radial').map((c) => c.points.find((p) => dist(p, ex.centre) > 20) ?? c.points.at(-1));
        out += `<path class="hole" d="${line(near.slice(0, 5))}L${ex.centre.map(f).join(' ')}Z"/>`;
      }
      out += `<path class="crush" d="${blob(rnd, ex.centre, 9, 13, 0.45)}"/>`;
    }
    if (ex.what === 'high') {
      const shift = { left: 7, right: -7 }[ex.angle] ?? 0;
      out += ex.lost ? `<path class="hole" d="${blob(rnd, ex.centre, 27, 12, 0.22)}"/>`
        : `<path class="crater" d="${blob(rnd, [ex.centre[0] + shift, ex.centre[1]], 21, 22, 0.1)}"/><ellipse class="hole" cx="${f(ex.centre[0])}" cy="${f(ex.centre[1])}" rx="${shift ? 11 : 8}" ry="8"/>`;
    }
    return { art: out, marks: '' };
  }

  // ---------- the edge of a crack, seen from the side ----------
  const EW = 720, EH = 250, T0 = 45, T1 = 205; // the glass is between T0 and T1
  const sides = (ex, name) => `<text class="side" x="0" y="30">${name(ex.top)}</text><text class="side" x="0" y="${EH - 12}">${name(Exercise.other[ex.top])}</text>`;
  function ribs(rnd, y0, y1, run, faint, symmetric) { // y0: the side where the crack started
    let dark = '', light = '';
    for (let x = -160; x < EW + 160; x += rnd.between(17, 30)) {
      const reach = rnd.between(120, 150), points = [];
      for (let k = 0; k <= 24; k++) {
        const a = (k / 24) * 1.52;
        points.push(symmetric ? [x - run * 55 * (k / 12 - 1) ** 2, y0 + (y1 - y0) * (k / 24)] : [x - run * reach * (1 - Math.cos(a)), y0 + (y1 - y0) * Math.sin(a)]);
      }
      const o = f(rnd.between(0.75, 1) * (1 - faint));
      dark += `<path class="rib" style="opacity:${o}" d="${line(points)}"/>`;
      light += `<path class="ribLight" style="opacity:${o}" d="${line(points)}" transform="translate(${-run * 2.5} 0)"/>`;
    }
    return light + dark;
  }
  function hackle(rnd, y, into) { // short straight lines on the side where the crack arrived last
    let d = '';
    for (let x = rnd.between(10, 40); x < EW; x += rnd.between(5, 16)) if (rnd() < 0.75) d += line([[x, y], [x + rnd.between(-1.5, 1.5), y + into * rnd.between(7, 17)]]);
    return `<path class="hackle" d="${d}"/>`;
  }
  function edge(ex, name, done) {
    const rnd = random(ex.seed), up = ex.start === ex.top, y = (a, b) => (up ? [a, b] : [b, a]);
    let art = '';
    if (ex.glass === 'tempered') {
      art = ribs(rnd, T0, T1, ex.run, ex.faint, true);
      let dots = '';
      for (let i = 0; i < 420; i++) { const x = rnd.between(0, EW), z = (T0 + T1) / 2 + rnd.between(-14, 14) * rnd(); dots += `M${f(x)} ${f(z)}h${f(rnd.between(1, 5))}`; }
      art += `<path class="hackle" d="${dots}"/>`;
    } else if (ex.glass === 'laminated') {
      const m = (T0 + T1) / 2;
      art = ribs(rnd, ...y(T0, m - 7), ex.run, ex.faint) + ribs(rnd, ...y(m + 7, T1), ex.run, ex.faint);
      art = `<g clip-path="url(#ply1)">${art}</g><g clip-path="url(#ply2)">${art}</g><rect class="foil" x="0" y="${m - 7}" width="${EW}" height="14"/>`;
    } else {
      art = ribs(rnd, ...y(T0, T1), ex.run, ex.faint);
      if (ex.hackle) art += hackle(rnd, up ? T1 : T0, up ? -1 : 1);
    }
    const m = (T0 + T1) / 2;
    let sign = '';
    if (done && ex.why === 'rule') {
      const a = up ? T0 : T1, v = up ? 1 : -1, ft = ex.force === ex.top;
      sign = `<path class="corner" d="M344 ${a}v${v * 16}h16v${-v * 16}"/><g class="force"><path d="M560 ${ft ? 4 : EH - 4}V${ft ? T0 - 8 : T1 + 8}"/><path d="M551 ${ft ? T0 - 18 : T1 + 18}L560 ${ft ? T0 - 5 : T1 + 5}L569 ${ft ? T0 - 18 : T1 + 18}"/><text x="575" y="${ft ? 30 : EH - 12}">${name('force')}</text></g>`;
    }
    return `<defs><clipPath id="band"><rect x="0" y="${T0}" width="${EW}" height="${T1 - T0}"/></clipPath><clipPath id="ply1"><rect x="0" y="${T0}" width="${EW}" height="${m - 7 - T0}"/></clipPath><clipPath id="ply2"><rect x="0" y="${m + 7}" width="${EW}" height="${T1 - m - 7}"/></clipPath></defs>
      <rect class="edge" x="0" y="${T0}" width="${EW}" height="${T1 - T0}"/><g clip-path="url(#band)">${art}</g><path class="rim" d="M0 ${T0}H${EW}M0 ${T1}H${EW}"/>${sides(ex, name)}${sign}`;
  }

  // ---------- a cut through the hole ----------
  function section(ex, name, done) {
    const rnd = random(ex.seed), entry = ex.force === ex.top, a = entry ? T0 : T1, b = entry ? T1 : T0, mid = EW / 2, v = entry ? 1 : -1;
    const jag = (from, to, n, rough) => Array.from({ length: n + 1 }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / n + (i % n ? rnd.between(-rough, rough) : 0), from[1] + ((to[1] - from[1]) * i) / n]);
    let left, right;
    if (ex.lost) { left = jag([mid - 115, T0], [mid - 108, T1], 7, 13); right = jag([mid + 110, T0], [mid + 117, T1], 7, 13); }
    else {
      const [l, r] = { left: [22, 128], straight: [66, 66], right: [128, 22] }[ex.angle ?? 'straight'].map((n) => n + rnd.between(-6, 6));
      const flank = (x, out) => Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [x + out * (0.55 * u + 0.45 * u * u) + (i % 10 ? rnd.between(-1.6, 1.6) : 0), a + (b - a) * u]; });
      left = flank(mid - 17, -l); right = flank(mid + 17, r);
      if (!entry) { left.reverse(); right.reverse(); }
    }
    const glass = (points, x) => `<path class="cut" d="${line([[x, T0], ...points, [x, T1]])}Z"/><path class="rim" d="M${x} ${T0}H${f(points[0][0])}M${x} ${T1}H${f(points.at(-1)[0])}"/><path class="flank" d="${line(points)}"/>`;
    let sign = '';
    if (done && !ex.lost) {
      const lean = { left: 62, straight: 0, right: -62 }[ex.angle ?? 'straight'];
      const p = [mid - lean, entry ? 2 : EH - 2], q = [mid + lean, entry ? EH - 2 : 2], t = Math.atan2(q[1] - p[1], q[0] - p[0]), tip = (s) => [q[0] - 14 * Math.cos(t + s), q[1] - 14 * Math.sin(t + s)];
      sign = `<g class="force"><path d="${line([p, q])}"/><path d="${line([tip(0.5), q, tip(-0.5)])}"/></g>`;
    }
    return `${glass(left, 0)}${glass(right, EW)}${sides(ex, name)}${sign}`;
  }
  return { W, H, EW, EH, pane, edge, section };
})();
if (typeof module !== 'undefined') globalThis.Draw = Draw;
