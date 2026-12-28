'use strict';
// The screen. kit.js supplies $, el, t, num, recall, remember and start.
const OWN = 'ABCD';
let mode = recall('mode', 'S'), level = recall('level', 1), ex = null, answer = null, message = null;
let glass = null; // where the loupe is, in units of the pane

function open(code) {
  ({ mode, level } = Exercise.parse(code));
  remember('mode', mode); remember('level', level);
  ex = Exercise.build(code);
  answer = mode === 'S' ? { pairs: ex.pairs.map(() => null), done: false, seen: 0 } : {};
  message = null; glass = null;
  render();
}
const fresh = () => open(Exercise.newCode(mode, level));
function record(what, right) {
  const all = recall('results', {}), r = (all[what] ??= [0, 0]);
  r[0]++; if (right) r[1]++;
  remember('results', all);
}

// ---------- the loupe ----------
const useLoupe = () => recall('loupe', true);
function moveLoupe(p) {
  glass = p && useLoupe() ? { x: Math.max(0, Math.min(Draw.W, p.x)), y: Math.max(0, Math.min(Draw.H, p.y)), up: p.up } : null;
  const g = $('pane').querySelector('.loupe');
  if (!g) return;
  g.style.display = glass ? '' : 'none';
  if (!glass) return;
  const scale = Draw.W / $('pane').clientWidth, r = 84 * scale, zoom = Math.max(2.6, 3 * scale); // the same size on every screen
  const cx = glass.x, cy = glass.up ? glass.y - r - 24 * scale : glass.y;
  for (const c of g.querySelectorAll('circle')) { c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', r); }
  g.querySelector('use').setAttribute('transform', `translate(${cx - glass.x * zoom} ${cy - glass.y * zoom}) scale(${zoom})`);
}
function pointed(e) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('pane').getScreenCTM().inverse());
  moveLoupe({ x: p.x, y: p.y, up: e.pointerType === 'touch' });
}
$('pane').onpointermove = pointed;
$('pane').onpointerdown = pointed;
$('pane').onpointerleave = () => moveLoupe(null);
$('pane').onblur = () => moveLoupe(null);
$('pane').onkeydown = (e) => {
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (e.key === 'Escape') moveLoupe(null);
  if (!step) return;
  e.preventDefault();
  const from = glass ?? { x: Draw.W / 2, y: Draw.H / 2 }, far = e.shiftKey ? 40 : 10;
  moveLoupe({ x: from.x + step[0] * far, y: from.y + step[1] * far });
};
$('loupe').onchange = () => { remember('loupe', $('loupe').checked); moveLoupe(null); };

// ---------- the questions ----------
const cell = (...kids) => el('div', { className: 'cell' }, ...kids.flat().filter(Boolean));
const say = (text, className = '') => el('p', { className }, text);
const button = (text, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, text);
const low = (side) => t(side === 'out' ? 'lowOut' : 'lowIn');
// Buttons of which one is right; after answering they show which.
function choices(label, list, given, right, pick) {
  const done = given !== undefined;
  return el('div', { className: 'answers', role: 'group', ariaLabel: label }, ...list.map(([k, text]) => button(text, () => pick(k), { disabled: done, className: !done ? '' : k === right ? 'right' : k === given ? 'wrong' : '' })));
}
// One question with its answer buttons and, afterwards, the explanation.
function question(key, title, list, right, what, why, before) {
  const given = answer[key];
  return cell(el('h2', {}, title), before,
    choices(title, list, given, right, (k) => { answer[key] = k; record(typeof what === 'function' ? what() : what, k === right); render(); }),
    given !== undefined && [say(given === right ? t('right') : t('wrongWas', { a: list.find(([k]) => k === right)[1] }), given === right ? 'good' : 'bad'), ...why.filter(Boolean).map((x) => say(x))]);
}
const sideList = () => [['out', t('out')], ['in', t('in')], ['unknown', t('unknown')]];

function formS() {
  const { pairs, done } = answer;
  const rows = ex.pairs.map((p, i) => {
    const [x, y] = [OWN[p.a], OWN[p.b]], list = [['a', t('first', { x })], ['b', t('first', { x: y })], ['none', t('unknown')]], name = t('pair', { x, y });
    const group = el('div', { className: 'answers', role: 'group', ariaLabel: name }, ...list.map(([k, text]) => {
      const b = button(text, () => { pairs[i] = k; render(); }, { disabled: done, className: !done ? '' : k === p.answer ? 'right' : k === pairs[i] ? 'wrong' : '' });
      if (!done) b.setAttribute('aria-pressed', pairs[i] === k);
      return b;
    }));
    if (!done) return el('div', { className: 'pair' }, el('h3', {}, name), group);
    const [first, second] = p.answer === 'b' ? [y, x] : [x, y];
    const why = p.answer === 'none' ? t(ex.n > 2 ? 'whyNone' : 'whyNone2') : p.stops.length ? t('whyStops', { x: first, y: second, n: p.stops.length }) : t('whyVia', { x: first, y: second, z: OWN[p.via] });
    const show = button(t(answer.seen === i ? 'shown' : 'show'), () => { answer.seen = i; render(); }, { className: 'show' });
    show.setAttribute('aria-pressed', answer.seen === i);
    return el('div', { className: 'pair' }, el('h3', {}, name), group, say(why), show);
  });
  const n = ex.pairs.filter((p, i) => p.answer === pairs[i]).length;
  const check = button(t('check'), () => {
    answer.done = true;
    answer.seen = Math.max(0, ex.pairs.findIndex((p) => p.stops.length)); // start with a pair where there is something to see
    ex.pairs.forEach((p, i) => record(p.answer === 'none' ? 'orderNone' : 'order', p.answer === pairs[i]));
    render();
  }, { className: 'act', disabled: pairs.includes(null) });
  const box = cell(el('h2', {}, t('askOrder')), done ? say(t('scoreS', { n: num(n), total: num(ex.pairs.length) }), n === ex.pairs.length ? 'good' : 'bad') : say(t('orderHow'), 'dim'),
    el('div', { className: 'pairs' }, ...rows), !done && check, done && ex.jogs > 0 && say(t('whyJog')));
  box.classList.add('wide');
  return [box];
}
function formE() {
  const facts = el('ul', { className: 'facts' }, el('li', {}, t('glass_' + ex.glass)), el('li', {}, t(ex.why === 'small' ? 'fact_small' : ex.why === 'loose' ? 'fact_loose' : 'fact_normal')));
  const out = [cell(el('h2', {}, t('facts')), facts)];
  if (ex.kind) out.push(question('kind', t('askKind'), ['radial', 'concentric'].map((k) => [k, t('k_' + k)]), ex.kind, 'kind', [t('kindWhy_' + ex.kind)]));
  if (!ex.kind || answer.kind) {
    const why = ex.why === 'rule' ? [t('whySide_' + ex.kind, { start: low(ex.start), force: low(ex.force) }), ex.hackle && t('whyHackle')] : [t('whySide_' + ex.why)];
    out.push(question('side', t('askForce'), sideList(), ex.answer, ex.answer === 'unknown' ? 'sideNone' : 'side', why));
  }
  return out;
}
function formC() {
  const kind = ex.lost ? 'lost' : ex.what;
  const out = [question('what', t('askCause'), ['high', 'low', 'heat'].map((k) => [k, t('w_' + k)]), ex.what, 'cause', [t('whyCause_' + kind)])];
  if (answer.what) out.push(question('side', t('askSideCause'), sideList(), ex.side, 'entry', [ex.side === 'unknown' ? t('whyEntry_' + kind) : t('whyEntry', { force: low(ex.force) })], say(t('causeHint_' + kind), 'dim')));
  if (answer.side && ex.angle) out.push(question('angle', t('askAngle'), ['left', 'straight', 'right'].map((k) => [k, t('a_' + k)]), ex.angle, 'angle', [t('whyAngle_' + ex.angle)]));
  return out;
}

// ---------- drawing ----------
const sideName = (s) => (s === 'force' ? t('force') : ex.why === 'loose' ? t(s === ex.top ? 'side1' : 'side2') : t(s));
function drawPane() {
  const { art, marks } = Draw.pane(ex, mode === 'S' && answer.done ? ex.pairs[answer.seen] : null, innerWidth < 600 ? 1.7 : 1);
  $('pane').innerHTML = `<g id="art"><rect class="glass" width="${Draw.W}" height="${Draw.H}"/>${art}</g>${marks}
    <g class="loupe" style="display:none"><clipPath id="lens"><circle/></clipPath><circle class="glass"/><g clip-path="url(#lens)"><use href="#art"/></g><circle class="ring"/></g>`;
  moveLoupe(glass);
}
function drawSide() {
  const edge = mode === 'E', section = mode === 'C' && answer.what && ex.what === 'high';
  $('sideBox').hidden = !edge && !section;
  $('window').classList.toggle('two', !!(edge || section));
  if (!edge && !section) return $('sideView').replaceChildren();
  $('sideName').textContent = t(edge ? 'edgeTitle' : 'sectionTitle');
  $('sideView').ariaLabel = t(edge ? 'edgeLabel' : 'sectionLabel');
  $('sideView').innerHTML = edge ? Draw.edge(ex, sideName, !!answer.side) : Draw.section(ex, sideName, !!answer.side && (!ex.angle || !!answer.angle));
}

function renderResults() {
  const all = recall('results', {}), rows = ['order', 'orderNone', 'kind', 'side', 'sideNone', 'cause', 'entry', 'angle'].filter((k) => all[k]);
  $('results').replaceChildren(...(rows.length ? rows.map((k) => el('tr', {}, el('th', { scope: 'row' }, t('r_' + k)), el('td', {}, t('ofTotal', { n: num(all[k][1]), total: num(all[k][0]) })))) : [el('tr', {}, el('td', {}, t('noResults')))]));
  $('clear').hidden = !rows.length;
  showProgress($('results'), rows.map((k) => [...bothNames('r_' + k), all[k][1], all[k][0]]));
}
function render() {
  document.querySelectorAll('#modes button').forEach((b) => b.setAttribute('aria-current', b.dataset.mode === mode));
  document.querySelectorAll('#levels input').forEach((i) => { i.checked = Number(i.value) === level; });
  for (const k of ['rules', 'sources']) $(k).replaceChildren(...TEXT[lang][k].map((x) => el('li', {}, ...(Array.isArray(x) ? [el('a', { href: x[1], target: '_blank', rel: 'noreferrer' }, x[0])] : [x]))));
  $('loupe').checked = useLoupe();
  $('status').textContent = message ? t(message) : '';
  renderResults();
  if (!ex) return;
  $('code').value = ex.code;
  $('paneName').textContent = t('pane_' + mode, { n: ex.n });
  $('pane').ariaLabel = t('paneLabel');
  drawPane();
  drawSide();
  const held = document.activeElement?.closest('#task') && [...$('task').querySelectorAll('button')].indexOf(document.activeElement);
  $('task').replaceChildren(...{ S: formS, E: formE, C: formC }[mode]());
  if (typeof held === 'number' && held >= 0) { // the form is built again after every answer: keep the keyboard where it was
    const list = [...$('task').querySelectorAll('button')];
    (list.slice(held).find((b) => !b.disabled) ?? $('next')).focus({ preventScroll: true });
  }
}

document.querySelectorAll('#modes button').forEach((b) => { b.onclick = () => { if (b.dataset.mode !== mode) open(Exercise.newCode(b.dataset.mode, level)); }; });
document.querySelectorAll('#levels input').forEach((i) => { i.onchange = () => open(Exercise.newCode(mode, Number(i.value))); });
$('codeForm').onsubmit = (e) => {
  e.preventDefault();
  const c = Exercise.parse($('code').value);
  if (c) open(c.code); else { message = 'badCode'; $('status').textContent = t(message); }
};
$('next').onclick = () => { fresh(); if ($('window').getBoundingClientRect().top < 0) $('window').scrollIntoView(); };
start();
$('clear').onclick = () => { remember('results', {}); render(); };
fresh();
