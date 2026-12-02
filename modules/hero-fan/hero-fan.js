/**
 * hero-fan: pointer tilt/parallax, scroll spread and touch idle float for the three fanned phones.
 * Every value runs through core.js spring(), so changing direction mid-motion stays continuous.
 */
import { spring, reducedMotion } from '../../js/core.js';

const SIDE = { left: -1, right: 1 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));


/**
 * Hero bee: one inline mascot. Float + wing flutter run on a rAF clock; faces cross-fade on springs
 * (same params, so opacities always sum to ~1: never two faces at once); squash, hop and wiggle are
 * impulses on springs, so a new mood mid-motion carries the velocity on.
 */
const MOODS = ['happy', 'thinking', 'zen', 'celebrating'];
const CYCLE = ['happy', 'thinking', 'zen'];
const CYCLE_MS = 2500;
const WIGGLE_MS = 900;

function initBee(root) {
  const bee = root.querySelector('[data-hero-bee]');
  if (!bee) return () => {};
  const wings = bee.querySelector('[data-bee-part="wings"]');
  const wingL = bee.querySelector('.m-hero-fan__wing--l');
  const wingR = bee.querySelector('.m-hero-fan__wing--r');
  const cta = root.querySelector('a.btn--primary');
  const stage = root.querySelector('.m-hero-fan__stage');
  const unsubs = [];
  const springs = [];
  let timer = 0;
  let wiggleTimer = 0;
  let raf = 0;
  let visible = true;
  let io = null;
  let destroyed = false;

  const faces = {};
  MOODS.forEach((m) => {
    const el = bee.querySelector(`.m-hero-fan__face[data-mood="${m}"]`);
    if (!el) return;
    // Critically damped: no overshoot, and linear, so fading-in + fading-out sum to 1 at all times.
    const sp = spring({ value: m === 'happy' ? 1 : 0, stiffness: 240, damping: 32, precision: 0.002 });
    unsubs.push(sp.onUpdate((v) => { el.style.opacity = String(Math.min(1, Math.max(0, v))); }));
    springs.push(sp);
    faces[m] = sp;
  });
  const squash = spring({ stiffness: 320, damping: 13, precision: 0.002 }); // 0 = rest
  const hop = spring({ stiffness: 260, damping: 15, precision: 0.02 });       // px, negative = up
  const wig = spring({ stiffness: 420, damping: 9, precision: 0.02 });        // deg
  springs.push(squash, hop, wig);

  let t = 0;
  function render() {
    const lift = 4 + Math.sin(t * 1.75) * 3.5 - hop.value; // px above the ground
    const sq = squash.value;
    bee.style.setProperty('--m-hero-fan-lift', lift.toFixed(2));
    bee.style.transform = `translate3d(0, ${(-lift).toFixed(2)}px, 0) rotate(${wig.value.toFixed(2)}deg) scale(${(1 + sq * 0.18).toFixed(4)}, ${(1 - sq * 0.3).toFixed(4)})`;
    // Wing flutter: fast, small, slightly irregular; the wings beat harder while celebrating.
    const eager = faces.celebrating ? 1 + faces.celebrating.value * 0.8 : 1;
    const f = Math.sin(t * 24) * 0.6 + Math.sin(t * 15.5 + 1) * 0.4;
    if (wings) wings.style.transform = `scaleY(${(1 + f * 0.05 * eager).toFixed(4)})`;
    if (wingL) wingL.style.transform = `rotate(${(f * 3.5 * eager).toFixed(3)}deg)`;
    if (wingR) wingR.style.transform = `rotate(${(-f * 3.5 * eager).toFixed(3)}deg)`;
  }
  [squash, hop, wig].forEach((sp) => unsubs.push(sp.onUpdate(render)));

  const t0 = performance.now();
  const loop = (now) => {
    if (destroyed) return;
    if (visible) { t = (now - t0) / 1000; render(); }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); });
    io.observe(bee);
  }

  // Mood: CTA > bee click > pointer over phones > cycle. Re-evaluated on every input, never locked.
  const over = { cta: false, click: false, stage: false };
  let cycleIdx = 0;
  let mood = 'happy';
  const desired = () => (over.cta ? 'celebrating' : over.click ? 'happy' : over.stage ? 'thinking' : CYCLE[cycleIdx]);
  function apply() {
    const next = desired();
    if (next === mood) return;
    mood = next;
    bee.setAttribute('data-mood', next);
    MOODS.forEach((m) => { if (faces[m]) faces[m].set(m === next ? 1 : 0); });
    squash.set(squash.target, squash.velocity + 7);
    if (next === 'celebrating') hop.set(0, hop.velocity - 240);
  }
  function armCycle() {
    clearTimeout(timer);
    timer = setTimeout(() => { cycleIdx = (cycleIdx + 1) % CYCLE.length; apply(); armCycle(); }, CYCLE_MS);
  }
  function setOver(k, v) {
    if (over[k] === v) return;
    over[k] = v;
    const was = mood;
    apply();
    if (!v && mood !== was) armCycle(); // give the resumed face its full beat
  }
  armCycle();

  const listen = (el, type, fn) => { if (!el) return; el.addEventListener(type, fn); unsubs.push(() => el.removeEventListener(type, fn)); };
  const fine = (e) => e.pointerType !== 'touch';
  listen(stage, 'pointerenter', (e) => { if (fine(e)) setOver('stage', true); });
  listen(stage, 'pointerleave', () => setOver('stage', false));
  listen(stage, 'pointercancel', () => setOver('stage', false));
  let ctaHover = false;
  let ctaFocus = false;
  const syncCta = () => setOver('cta', ctaHover || ctaFocus);
  listen(cta, 'pointerenter', (e) => { if (fine(e)) { ctaHover = true; syncCta(); } });
  listen(cta, 'pointerleave', () => { ctaHover = false; syncCta(); });
  listen(cta, 'focus', () => { ctaFocus = true; syncCta(); });
  listen(cta, 'blur', () => { ctaFocus = false; syncCta(); });

  listen(bee, 'click', () => {
    wig.set(0, wig.velocity + (wig.value > 0 ? -1 : 1) * 700);
    squash.set(squash.target, squash.velocity + 5);
    over.click = true;
    apply();
    clearTimeout(wiggleTimer);
    wiggleTimer = setTimeout(() => { over.click = false; apply(); armCycle(); }, WIGGLE_MS);
  });

  return function destroyBee() {
    destroyed = true;
    clearTimeout(timer);
    clearTimeout(wiggleTimer);
    if (raf) cancelAnimationFrame(raf);
    if (io) io.disconnect();
    unsubs.forEach((u) => u());
    springs.forEach((s) => s.stop());
    bee.style.transform = '';
    bee.style.removeProperty('--m-hero-fan-lift');
    [wings, wingL, wingR].forEach((e) => { if (e) e.style.transform = ''; });
  };
}

export function init(root) {
  let destroyed = false;
  const noop = () => {};
  if (!root || reducedMotion()) return noop; // static fan + static happy bee: markup/CSS only

  const beeDestroy = initBee(root);
  const depths = [...root.querySelectorAll('.m-hero-fan__depth')];
  if (!depths.length) return beeDestroy;

  const coarse = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const unsubs = [];

  // One state record per phone: its own depth factor and its own pair of springs (lighter = lags more).
  const phones = depths.map((el) => {
    const slot = el.parentElement;
    const d = parseFloat(el.dataset.depth) || 1;
    const side = slot.classList.contains('m-hero-fan__slot--left') ? SIDE.left
      : slot.classList.contains('m-hero-fan__slot--right') ? SIDE.right : 0;
    const stiffness = 90 + d * 70; // far phones are softer, so they trail the near one
    const opts = { stiffness, damping: 20 + d * 4, mass: 1, precision: 0.001 };
    return { el, d, side, x: spring(opts), y: spring(opts), fy: 0 };
  });

  const scroll = spring({ stiffness: 90, damping: 20, precision: 0.0005 });

  function render(p) {
    const s = scroll.value;
    const tx = p.x.value * 22 * p.d + p.side * s * 56;
    const ty = p.y.value * 14 * p.d + p.fy - s * (p.side ? -10 : 18);
    const ry = p.x.value * 8 * p.d;
    const rx = -p.y.value * 6 * p.d;
    const rz = p.side * s * 3;
    p.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) rotate(${rz.toFixed(3)}deg)`;
  }
  const renderAll = () => phones.forEach(render);

  phones.forEach((p) => {
    unsubs.push(p.x.onUpdate(() => render(p)));
    unsubs.push(p.y.onUpdate(() => render(p)));
  });
  unsubs.push(scroll.onUpdate(renderAll));

  // Pointer: normalised position inside the hero drives every phone, scaled by its depth.
  function onMove(e) {
    if (e.pointerType === 'touch') return;
    const r = root.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    const ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    phones.forEach((p) => { p.x.set(nx); p.y.set(ny); });
  }
  function onLeave() { phones.forEach((p) => { p.x.set(0); p.y.set(0); }); }
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerleave', onLeave);
  root.addEventListener('pointercancel', onLeave);

  // Scroll: as the hero leaves, the side phones spread and the fan settles.
  function onScroll() {
    const r = root.getBoundingClientRect();
    scroll.set(clamp(-r.top / Math.max(1, r.height * 0.8), 0, 1));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Touch: slow idle float, 3px each way (6px peak to peak), only while the hero is on screen.
  let raf = 0;
  let visible = true;
  let io = null;
  if (coarse) {
    const t0 = performance.now();
    const loop = (now) => {
      if (destroyed) return;
      if (visible) {
        const t = (now - t0) / 1000;
        phones.forEach((p, i) => { p.fy = Math.sin((t / 7) * Math.PI * 2 + i * 1.7) * 3; });
        renderAll();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); });
      io.observe(root);
    }
  }

  return function destroy() {
    if (destroyed) return;
    destroyed = true;
    beeDestroy();
    root.removeEventListener('pointermove', onMove);
    root.removeEventListener('pointerleave', onLeave);
    root.removeEventListener('pointercancel', onLeave);
    window.removeEventListener('scroll', onScroll);
    if (raf) cancelAnimationFrame(raf);
    if (io) io.disconnect();
    unsubs.forEach((u) => u());
    phones.forEach((p) => { p.x.stop(); p.y.stop(); p.el.style.transform = ''; });
    scroll.stop();
  };
}
