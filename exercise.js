'use strict';
// Turns a code such as S2-4821 into an exercise and holds the right answers. No screen in here.
// S = sequence of impacts, E = edge of a crack, C = cause; then the level (1 to 3) and a number of four digits.
const Exercise = (() => {
  const { W, H } = Fracture;
  const other = { out: 'in', in: 'out' };

  function parse(text) {
    const m = /^\s*([SEC])\s*([1-3])\s*-?\s*(\d{4})\s*$/i.exec(text);
    return m && { mode: m[1].toUpperCase(), level: Number(m[2]), code: `${m[1].toUpperCase()}${m[2]}-${m[3]}` };
  }
  const newCode = (mode, level) => `${mode}${level}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;

  function build(code) {
    const { mode, level } = parse(code), rnd = Fracture.random(`glass ${code}`);
    return { code, mode, level, ...{ S: sequence, E: edge, C: cause }[mode](rnd, level) };
  }

  function sequence(rnd, level) {
    return Fracture.sequence(rnd, level + 1, { apart: rnd() < [0.3, 0.45, 0.5][level - 1], jog: level === 3 ? 0.3 : 0 });
  }

  // The side of a crack edge where the marks stand at right angles is the side where that crack started:
  // the far side for a radial crack, the side of the force for a concentric crack.
  const startSide = (kind, force) => (kind === 'radial' ? other[force] : force);

  function edge(rnd, level) {
    const force = rnd.pick(['out', 'in']);
    let why = 'rule'; // why the side can or cannot be told
    if (level > 1 && rnd() < 0.4) why = rnd.pick(level === 2 ? ['tempered', 'laminated'] : ['tempered', 'laminated', 'small', 'far', 'loose']);
    const kind = why === 'far' ? 'radial' : rnd.pick(['radial', 'concentric']);
    const glass = ['tempered', 'laminated'].includes(why) ? why : 'plain';
    let cracks, spot, centre;
    for (let k = 0; !spot; k++) {
      if (k > 200) throw new Error('no edge found');
      centre = [rnd.between(260, 460), rnd.between(160, 260)];
      if (glass === 'tempered') { ({ cracks, spot } = dice(rnd)); break; }
      cracks = Fracture.impact(rnd, 0, centre, [], { count: Math.round(rnd.between(7, 10)), reach: 900, rings: 2, gap: 48 });
      const list = cracks.filter((c) => c.kind === kind && (kind === 'concentric' || c.end === 'edge'));
      if (!list.length) continue;
      const c = rnd.pick(list);
      if (kind === 'concentric') spot = Fracture.dist(...c.points) > 24 ? c.points : null;
      else spot = why === 'far' ? c.points.slice(-14) : c.points.filter((p) => { const d = Fracture.dist(p, centre); return d > 8 && d < 44; });
      if (why === 'far' && Fracture.dist(spot[0], centre) < 130) spot = null;
      if (spot && kind === 'radial' && towards(spot, centre) < 0.8) spot = null; // bent too much to recognise
    }
    const start = startSide(kind, force);
    return { force, why, kind: glass === 'tempered' ? null : kind, glass, cracks, spot, centre, start,
      top: level === 1 ? 'out' : rnd.pick(['out', 'in']), answer: why === 'rule' ? force : 'unknown',
      run: rnd.pick([-1, 1]), hackle: level === 3 || (level === 2 && rnd() < 0.5), faint: [0, 0.25, 0.45][level - 1], seed: `${rnd()}` };
  }
  // 1 when a piece of crack points straight at the impact, 0 when it runs around it.
  function towards(spot, centre) {
    const [p, q] = [spot[0], spot.at(-1)], m = [(p[0] + q[0]) / 2 - centre[0], (p[1] + q[1]) / 2 - centre[1]], v = [q[0] - p[0], q[1] - p[1]];
    return Math.abs(m[0] * v[0] + m[1] * v[1]) / Math.hypot(...m) / Math.hypot(...v);
  }
  // Tempered glass: small blocks everywhere.
  function dice(rnd) {
    const n = 45, m = 26, grid = [], cracks = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const rim = (v, most) => (v === 0 || v === most ? 0 : rnd.between(-0.36, 0.36));
      grid.push([((i + rim(i, n) + (i && i < n && j % 2 ? 0.25 : 0)) / n) * W, ((j + rim(j, m)) / m) * H]);
    }
    const at = (i, j) => grid[j * (n + 1) + i];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      if (i < n && j && j < m && rnd() > 0.08) cracks.push({ owner: 0, kind: 'dice', points: [at(i, j), at(i + 1, j)] });
      if (j < m && i && i < n && rnd() > 0.08) cracks.push({ owner: 0, kind: 'dice', points: [at(i, j), at(i, j + 1)] });
    }
    return { cracks, spot: rnd.pick(cracks.filter((c) => c.points[0][0] > 200 && c.points[0][0] < 520 && c.points[0][1] > 120 && c.points[0][1] < 300)).points };
  }

  function cause(rnd, level) {
    const u = rnd(), what = u < 0.54 ? 'high' : u < 0.77 ? 'low' : 'heat';
    const force = rnd.pick(['out', 'in']), centre = [rnd.between(230, 490), rnd.between(140, 280)];
    const lost = what === 'high' && level === 3 && rnd() < 0.3; // the splinters around the hole were not recovered
    let cracks;
    if (what === 'heat') cracks = Fracture.heat(rnd, level === 1 ? 1 : 2);
    else if (what === 'low') cracks = Fracture.impact(rnd, 0, centre, [], { count: Math.round(rnd.between(7, 10)), reach: 700, rings: 3, gap: 34 });
    else cracks = Fracture.impact(rnd, 0, centre, [], { count: Math.round(rnd.between(9, 14)), reach: rnd.between(90, 210), rings: rnd() < 0.5 ? 1 : 0, gap: 52 });
    return { what, force, centre, cracks, lost, top: level === 1 ? 'out' : rnd.pick(['out', 'in']),
      side: what === 'high' && !lost ? force : 'unknown',
      angle: what === 'high' && !lost && level > 1 ? rnd.pick(['left', 'straight', 'right']) : null, seed: `${rnd()}` };
  }
  return { parse, newCode, build, startSide, other };
})();
if (typeof module !== 'undefined') globalThis.Exercise = Exercise;
