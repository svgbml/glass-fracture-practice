// node --test    (only invented data)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'fracture', 'exercise', 'draw', 'text']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');

const codes = (mode, level, n, from = 0) => Array.from({ length: n }, (_, i) => `${mode}${level}-${String(from + i).padStart(4, '0')}`);

// Reads the drawn lines only, the way a person does: whose crack ends on whose crack?
function readOrder(ex) {
  const n = ex.centres.length, before = Array.from({ length: n }, () => Array(n).fill(false));
  for (const c of ex.cracks) for (const p of c.kind === 'radial' ? [c.points.at(-1)] : [c.points[0], c.points.at(-1)])
    for (const o of ex.cracks) if (o.owner !== c.owner) for (let i = 1; i < o.points.length; i++)
      if (Fracture.dist(p, Fracture.nearest(p, o.points[i - 1], o.points[i])) < 1) before[o.owner][c.owner] = true;
  for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (before[i][r] && before[r][j]) before[i][j] = true;
  return before;
}
for (const level of [1, 2, 3]) test(`sequence, level ${level}: the drawn cracks give exactly the answers of the key`, () => {
  const seen = { a: 0, b: 0, none: 0 };
  for (const code of codes('S', level, [150, 100, 40][level - 1])) {
    const ex = Exercise.build(code), read = readOrder(ex);
    assert.equal(ex.centres.length, level + 1);
    for (const p of ex.pairs) {
      assert.ok(!(read[p.a][p.b] && read[p.b][p.a]), `${code}: contradiction`);
      assert.equal(p.answer, read[p.a][p.b] ? 'a' : read[p.b][p.a] ? 'b' : 'none', code);
      if (p.answer !== 'none') assert.equal(p.answer === 'a', ex.order.indexOf(p.a) < ex.order.indexOf(p.b), `${code}: not the real order`);
      if (p.answer !== 'none' && !p.stops.length) assert.ok(p.via !== undefined, code);
      seen[p.answer]++;
    }
    // No crack runs through a crack of another impact.
    for (const c of ex.cracks) for (const o of ex.cracks) if (o.owner !== c.owner) for (let i = 1; i < c.points.length; i++) for (let j = 1; j < o.points.length; j++) {
      const u = Fracture.cross(c.points[i - 1], c.points[i], o.points[j - 1], o.points[j]);
      if (u === null) continue;
      const at = [0, 1].map((k) => c.points[i - 1][k] + u * (c.points[i][k] - c.points[i - 1][k]));
      const ends = [c.points[0], c.points.at(-1), o.points[0], o.points.at(-1)];
      assert.ok(ends.some((e) => Fracture.dist(e, at) < 1), `${code}: cracks cross`);
    }
  }
  assert.ok(Object.values(seen).every((k) => k > 10), JSON.stringify(seen));
});

test('crack edge: the drawn marks stand at right angles on the side that the rule needs', () => {
  const reasons = {};
  for (const code of [1, 2, 3].flatMap((l) => codes('E', l, 150))) {
    const ex = Exercise.build(code);
    reasons[ex.why] = (reasons[ex.why] ?? 0) + 1;
    assert.equal(ex.answer === 'unknown', ex.why !== 'rule', code);
    if (ex.level === 1) assert.equal(ex.why, 'rule');
    if (ex.glass === 'tempered') continue;
    // The slope of a drawn mark at its two ends.
    const svg = Draw.edge(ex, String, false), d = /class="rib" [^>]*d="M([^"]+)"/.exec(svg)[1].split('L').map((p) => p.split(' ').map(Number));
    const slope = (p, q) => Math.abs((q[0] - p[0]) / (q[1] - p[1] || 1e-9));
    assert.ok(slope(d[0], d[1]) < 0.2 && slope(d.at(-2), d.at(-1)) > 3, code);
    const square = (d[0][1] < d.at(-1)[1]) ? ex.top : Exercise.other[ex.top]; // the side with the right angles
    assert.equal(ex.force, ex.kind === 'radial' ? Exercise.other[square] : square, code);
    // The kind follows from the drawing: a radial edge points at the impact, a concentric edge runs around it.
    const [p, q] = [ex.spot[0], ex.spot.at(-1)], m = [0, 1].map((k) => (p[k] + q[k]) / 2 - ex.centre[k]), v = [q[0] - p[0], q[1] - p[1]];
    const along = Math.abs(m[0] * v[0] + m[1] * v[1]) / Math.hypot(...m) / Math.hypot(...v);
    assert.ok(ex.kind === 'radial' ? along > 0.7 : along < 0.7, `${code}: ${ex.kind} ${along}`);
  }
  assert.deepEqual(Object.keys(reasons).sort(), ['far', 'laminated', 'loose', 'rule', 'small', 'tempered']);
});

test('cause: the hole is widest where the projectile left, and short on the side it came from', () => {
  const seen = {};
  for (const code of [1, 2, 3].flatMap((l) => codes('C', l, 150))) {
    const ex = Exercise.build(code);
    seen[ex.lost ? 'lost' : ex.what] = (seen[ex.lost ? 'lost' : ex.what] ?? 0) + 1;
    assert.equal(ex.side, ex.what === 'high' && !ex.lost ? ex.force : 'unknown', code);
    Draw.pane(ex);
    if (ex.side === 'unknown') continue;
    const [left, right] = [...Draw.section(ex, String, false).matchAll(/class="flank" d="M([^"]+)"/g)].map((m) => m[1].split('L').map((p) => p.split(' ').map(Number)));
    const width = (i) => right.at(i)[0] - left.at(i)[0];
    assert.equal(ex.side, width(0) < width(-1) ? ex.top : Exercise.other[ex.top], code);
    const flare = [left, right].map((s) => Math.abs(s[0][0] - s.at(-1)[0]));
    const angle = flare[0] < flare[1] / 2 ? 'left' : flare[1] < flare[0] / 2 ? 'right' : 'straight';
    assert.equal(angle, ex.angle ?? 'straight', code);
  }
  assert.deepEqual(Object.keys(seen).sort(), ['heat', 'high', 'lost', 'low']);
});

test('codes: the same code gives the same exercise, a wrong code is refused', () => {
  for (const code of ['S3-0012', 'E3-0100', 'C3-0100']) assert.deepEqual(Exercise.build(code), Exercise.build(code));
  assert.equal(Exercise.parse(' s2 4821 ').code, 'S2-4821');
  for (const bad of ['', 'S4-0001', 'Q1-0001', 'S1-001', 'S1-00010']) assert.equal(Exercise.parse(bad), null);
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html') + ['files', 'hint'].map((id) => ` id="${id}"`).join(''); // this tool opens no files, so it leaves those two out
  for (const [, id] of (read('app.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
