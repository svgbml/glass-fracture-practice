'use strict';
// Grows invented cracks in a pane, one impact after the other, and remembers which crack stopped at which. No screen in here.
// A pane is 720 by 420 units. Every crack is a line of points; a later crack stops at an earlier one.
const Fracture = (() => {
  const W = 720, H = 420, STEP = 5;

  function random(seed) { // the same seed always gives the same numbers
    let a = 2166136261;
    for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    const next = () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    next.between = (lo, hi) => lo + (hi - lo) * next();
    next.pick = (list) => list[Math.floor(next() * list.length)];
    next.shuffle = (list) => { const b = [...list]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    return next;
  }
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const inside = (p) => p[0] > 0 && p[1] > 0 && p[0] < W && p[1] < H;
  function nearest(p, a, b) { // the point of a-b closest to p
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    const u = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
    return [a[0] + u * dx, a[1] + u * dy];
  }
  function cross(a, b, c, d) { // where a-b crosses c-d, as a fraction of a-b
    const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx;
    if (Math.abs(k) < 1e-9) return null;
    const u = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, v = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? u : null;
  }
  // The rectangle around a crack, so that far away cracks can be skipped quickly.
  function box(c) {
    if (c.box?.n === c.points.length) return c.box;
    const xs = c.points.map((p) => p[0]), ys = c.points.map((p) => p[1]);
    return (c.box = { n: c.points.length, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
  }
  const away = (c, x0, x1, y0, y1) => { const b = box(c); return b.x0 > x1 || b.x1 < x0 || b.y0 > y1 || b.y1 < y0; };
  // The first earlier crack on the way from a to b.
  function firstHit(a, b, cracks) {
    let best = null;
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (const c of cracks) if (!away(c, x0, x1, y0, y1)) for (let i = 1; i < c.points.length; i++) {
      const u = cross(a, b, c.points[i - 1], c.points[i]);
      if (u !== null && (!best || u < best.u)) best = { u, crack: c, at: [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])], from: c.points[i - 1], to: c.points[i] };
    }
    return best;
  }
  function closest(p, cracks, reach) {
    let best = null;
    for (const c of cracks) if (!away(c, p[0] - reach, p[0] + reach, p[1] - reach, p[1] + reach)) for (let i = 1; i < c.points.length; i++) {
      const q = nearest(p, c.points[i - 1], c.points[i]), d = dist(p, q);
      if (d < reach && (!best || d < best.d)) best = { d, at: q, crack: c };
    }
    return best;
  }
  // One crack, step by step. It wanders a little, turns towards an earlier crack when it comes close, and stops there.
  function grow(rnd, start, angle, length, earlier, { wander = 0.03, skip = 0, own = [] } = {}) {
    const points = [start];
    let p = start, drift = 0;
    for (let gone = 0; gone < length; gone += STEP) {
      drift = drift * 0.9 + rnd.between(-wander, wander);
      angle += drift;
      const seen = gone > 40 ? [...earlier, ...own] : earlier; // cracks of one impact all start at the same point
      const near = gone > skip && closest(p, seen, 15);
      if (near && near.d > 0.5) {
        const to = Math.atan2(near.at[1] - p[1], near.at[0] - p[0]), turn = Math.atan2(Math.sin(to - angle), Math.cos(to - angle));
        if (Math.abs(turn) < 1.75) angle += turn * 0.45;
      }
      const q = [p[0] + STEP * Math.cos(angle), p[1] + STEP * Math.sin(angle)];
      const hit = gone >= skip ? firstHit(p, q, seen) : null;
      if (hit) { points.push(hit.at); return { points, end: 'crack', hit, angle }; }
      if (!inside(q)) {
        const edges = [[[0, 0], [W, 0]], [[W, 0], [W, H]], [[W, H], [0, H]], [[0, H], [0, 0]]].map(([a, b]) => cross(p, q, a, b)).filter((u) => u !== null);
        const u = Math.min(1, ...edges);
        points.push([p[0] + u * (q[0] - p[0]), p[1] + u * (q[1] - p[1])]);
        return { points, end: 'edge', angle };
      }
      points.push(q);
      p = q;
    }
    return { points, end: 'free', angle };
  }

  // One impact: radial cracks first, then concentric cracks between them.
  // reach: length of the radial cracks; rings: how far out the concentric cracks go; jog: chance that a stopped crack goes on, displaced, behind the earlier one.
  function impact(rnd, owner, centre, earlier, { count, reach, rings = 2, jog = 0, gap = 26 }) {
    const own = [], turn = rnd.between(0, 6.3);
    for (let i = 0; i < count; i++) {
      const angle = turn + ((i + rnd.between(-0.26, 0.26)) / count) * 2 * Math.PI;
      const g = grow(rnd, centre, angle, reach * rnd.between(0.75, 1.2), earlier, { own, wander: 0.011 });
      own.push({ owner, kind: 'radial', angle, ...g });
      if (g.end === 'crack' && g.hit.crack.owner !== owner && rnd() < jog) {
        const { from, to, at } = g.hit, l = dist(from, to) || 1, side = rnd.pick([-1, 1]) * rnd.between(7, 11);
        const along = [at[0] + ((to[0] - from[0]) / l) * side, at[1] + ((to[1] - from[1]) / l) * side];
        const foot = closest(along, [g.hit.crack], 6);
        if (!foot) continue;
        const start = [foot.at[0] + 0.6 * Math.cos(g.angle), foot.at[1] + 0.6 * Math.sin(g.angle)];
        const more = grow(rnd, start, g.angle, rnd.between(30, 70), [...earlier, ...own], { skip: 10, wander: 0.011 });
        if (more.points.length > 4 && ![1, 2, 3, 4].some((k) => firstHit(k > 1 ? more.points[k - 1] : start, more.points[k], [...earlier, ...own]))) own.push({ owner, kind: 'jog', angle: g.angle, start: foot.at, ...more, points: [foot.at, ...more.points.slice(1)], end: more.end });
      }
    }
    const radials = own.filter((c) => c.kind === 'radial');
    const at = (c, r) => c.points.find((p) => dist(p, centre) >= r);
    for (let ring = 1; ring <= rings; ring++) for (let i = 0; i < radials.length; i++) {
      if (rnd() < 0.12 + 0.13 * ring) continue; // rings are rarely complete
      const r = gap * (ring * 0.95 + 0.12 * ring * ring) * rnd.between(0.88, 1.12), a = at(radials[i], r), b = at(radials[(i + 1) % radials.length], r * rnd.between(0.93, 1.07));
      if (!a || !b || dist(a, b) > 2 * r) continue;
      const others = [...earlier, ...own.filter((c) => c !== radials[i] && c !== radials[(i + 1) % radials.length])];
      const inwards = (p, q) => [p[0] + (q[0] - p[0]) * 0.02, p[1] + (q[1] - p[1]) * 0.02];
      const hit = firstHit(inwards(a, b), inwards(b, a), others);
      if (!hit) { own.push({ owner, kind: 'concentric', points: [a, b], end: 'own' }); continue; }
      own.push({ owner, kind: 'concentric', points: [a, hit.at], end: 'crack', hit });
      const back = firstHit(inwards(b, a), inwards(a, b), others);
      own.push({ owner, kind: 'concentric', points: [b, back.at], end: 'crack', hit: back });
    }
    return own;
  }

  // Which impact is certainly earlier: directly, because its crack stopped another one, or through a third impact.
  function relations(n, stops) {
    const before = Array.from({ length: n }, () => Array(n).fill(false));
    for (const s of stops) before[s.earlier][s.later] = true;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (before[i][k] && before[k][j]) before[i][j] = true;
    return before;
  }

  // A pane with n impacts. Owners are numbered by their letter (0 = A), so the letters say nothing about the order.
  function sequence(rnd, n, { apart, jog }) {
    for (let attempt = 0; attempt < 400; attempt++) {
      const order = rnd.shuffle([...Array(n).keys()]), centres = [];
      for (let tries = 0; centres.length < n && tries < 200; tries++) {
        const p = [rnd.between(75, W - 75), rnd.between(75, H - 75)];
        if (centres.every((q) => dist(p, q) > [0, 0, 210, 180, 155][n])) centres.push(p);
      }
      if (centres.length < n) continue;
      centres.sort((a, b) => a[0] - b[0]); // letters run from left to right
      let cracks = [], stops = [];
      for (const owner of order) {
        const short = apart && rnd() < 0.6;
        let found = null;
        for (let k = 0; k < 12 && !found; k++) { // the same blow again, until the cracks can be read
          const all = [...cracks, ...impact(rnd, owner, centres[owner], cracks, { count: Math.round(rnd.between(7, n > 2 ? 9.4 : 11.4)), reach: short ? rnd.between(85, 135) : rnd.between(260, 700), jog })];
          const at = stopsOf(all);
          if (readable(all, at, centres)) found = [all, at];
        }
        if (!found) { cracks = null; break; }
        [cracks, stops] = found;
      }
      if (!cracks) continue;
      const before = relations(n, stops), pairs = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push({ a: i, b: j, answer: before[i][j] ? 'a' : before[j][i] ? 'b' : 'none' });
      const open = pairs.filter((p) => p.answer === 'none').length;
      if (apart ? open < 1 || open > pairs.length - (n > 2 ? 1 : 0) : open > (n > 3 ? 2 : 0)) continue;
      // At least two places where a direct relation can be seen.
      const counts = {};
      for (const s of stops) counts[`${s.earlier}${s.later}`] = (counts[`${s.earlier}${s.later}`] ?? 0) + 1;
      if (Object.values(counts).some((c) => c < 2)) continue;
      for (const p of pairs) {
        p.stops = stops.filter((s) => (s.earlier === p.a && s.later === p.b) || (s.earlier === p.b && s.later === p.a));
        if (p.answer !== 'none' && !p.stops.length) {
          const [x, y] = p.answer === 'a' ? [p.a, p.b] : [p.b, p.a];
          p.via = [...Array(n).keys()].find((k) => before[x][k] && before[k][y]);
        }
      }
      return { n, order, centres, cracks, stops, pairs, jogs: cracks.filter((c) => c.kind === 'jog').length };
    }
    throw new Error('no pane found');
  }
  const stopsOf = (cracks) => cracks.filter((c) => c.end === 'crack' && c.hit.crack.owner !== c.owner).map((c) => ({ earlier: c.hit.crack.owner, later: c.owner, at: c.hit.at }));
  // Refuses panes that cannot be read: loose ends almost touching another crack, stops next to an impact or near the end of a crack.
  function readable(cracks, stops, centres) {
    for (const c of cracks) if (c.end === 'edge' && closest(c.points.at(-1), cracks.filter((o) => o.owner !== c.owner), 8)) return false;
    for (const c of cracks) if (c.end === 'free' && closest(c.points.at(-1), cracks.filter((o) => o !== c && o.owner !== c.owner), 13)) return false;
    for (const s of stops) {
      if (centres.some((c) => dist(c, s.at) < 24)) return false;
      if (s.at[0] < 6 || s.at[1] < 6 || s.at[0] > W - 6 || s.at[1] > H - 6) return false;
    }
    for (const c of cracks) if (c.end === 'free' && stops.some((s) => dist(s.at, c.points.at(-1)) < 14)) return false;
    // Two stops on opposite sides of one earlier crack look like one crack that runs through.
    // The same goes for a stop where a crack of another impact begins or ends.
    for (const c of cracks) for (const p of c.end === 'crack' ? [c.points.at(-1), ...(c.kind === 'jog' ? [c.points[0]] : [])] : c.kind === 'jog' ? [c.points[0]] : [])
      for (const o of cracks) if (o.owner !== c.owner && (dist(p, o.points.at(-1)) < 6 || (o.kind !== 'radial' && dist(p, o.points[0]) < 6))) return false;
    const feet = [...stops.map((s) => s.at), ...cracks.filter((c) => c.kind === 'jog').map((c) => c.points[0])];
    for (let i = 0; i < feet.length; i++) for (let j = 0; j < i; j++) if (dist(feet[i], feet[j]) < 6) return false;
    return true;
  }

  // Curved cracks that start at the edge of the pane and branch, without a point of impact.
  function heat(rnd, starts) {
    const cracks = [];
    for (let s = 0; s < starts; s++) {
      const side = rnd.pick([0, 1, 2, 3]), u = rnd.between(0.2, 0.8);
      const from = [[u * W, 0.1], [W - 0.1, u * H], [u * W, H - 0.1], [0.1, u * H]][side], angle = [Math.PI / 2, Math.PI, -Math.PI / 2, 0][side];
      const wave = (start, dir, length, level) => {
        const points = [start], bend = rnd.between(0.03, 0.055) * rnd.pick([-1, 1]), period = rnd.between(110, 190), phase = rnd.between(0, 6.3);
        let p = start, a = dir;
        for (let gone = 0; gone < length; gone += STEP) {
          a += bend * Math.sin((gone / period) * 2 * Math.PI + phase);
          const q = [p[0] + STEP * Math.cos(a), p[1] + STEP * Math.sin(a)];
          const hit = gone > 10 && firstHit(p, q, cracks);
          if (hit) { points.push(hit.at); break; }
          points.push(q);
          if (!inside(q)) break;
          p = q;
        }
        cracks.push({ owner: 0, kind: 'heat', points });
        if (level < 2) for (let b = 0; b < 2 - level; b++) {
          const i = Math.floor(points.length * rnd.between(0.3, 0.75));
          if (i > 2 && i < points.length - 4) wave(points[i], Math.atan2(points[i + 1][1] - points[i][1], points[i + 1][0] - points[i][0]) + rnd.pick([-1, 1]) * rnd.between(0.5, 0.8), rnd.between(150, 420), level + 1);
        }
      };
      wave(from, angle + rnd.between(-0.3, 0.3), rnd.between(500, 900), 0);
    }
    return cracks;
  }
  return { W, H, random, dist, nearest, cross, closest, impact, sequence, heat, relations };
})();
if (typeof module !== 'undefined') globalThis.Fracture = Fracture;
