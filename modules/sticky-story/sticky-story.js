/**
 * sticky-story: the step nearest the viewport centre drives one spring (0..4).
 * Screen i has opacity max(0, 1 - |pos - i|), so cross-fades are continuous and interruptible.
 */
import { spring, reducedMotion } from '../../js/core.js';

export function init(root) {
  const steps = [...root.querySelectorAll('[data-step]')];
  const imgs = [...root.querySelectorAll('[data-stage-img]')];
  const dots = [...root.querySelectorAll('[data-progress] > *')];
  const mq = matchMedia('(min-width: 768px)');
  const sp = spring({ value: 0, stiffness: 120, damping: 20, mass: 1, precision: 0.002 });
  let active = -1;
  let raf = 0;

  const byName = {};
  imgs.forEach((im) => { byName[im.dataset.stageImg] = im; });
  const order = steps.map((s) => byName[s.dataset.screen]);

  function paint(pos) {
    if (!mq.matches) return;
    order.forEach((im, i) => {
      if (!im) return;
      const d = pos - i;
      const a = Math.abs(d);
      const op = Math.max(0, 1 - a);
      im.style.opacity = op.toFixed(3);
      im.style.transform = a < 0.001 ? '' : `translate3d(0, ${(d * -14).toFixed(2)}px, 0) scale(${(1 - 0.03 * Math.min(a, 1)).toFixed(4)})`;
      im.style.visibility = op > 0 ? '' : 'hidden';
    });
  }
  const off = sp.onUpdate(paint);

  function setActive(i, instant) {
    if (i === active) return;
    active = i;
    steps.forEach((s, k) => {
      const on = k === i;
      s.classList.toggle('is-active', on);
      if (on) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current');
    });
    dots.forEach((d, k) => d.classList.toggle('is-active', k === i));
    if (instant || reducedMotion() || !mq.matches) sp.jump(i); else sp.set(i);
  }

  function measure() {
    raf = 0;
    const mid = innerHeight / 2;
    let best = 0, bd = Infinity;
    steps.forEach((s, k) => {
      const r = s.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - mid);
      if (d < bd) { bd = d; best = k; }
    });
    setActive(best);
  }
  const queue = () => { if (!raf) raf = requestAnimationFrame(measure); };
  const onMq = () => { if (!mq.matches) { imgs.forEach((im) => { im.style.opacity = im.style.transform = im.style.visibility = ''; }); } else paint(sp.value); queue(); };

  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  mq.addEventListener('change', onMq);
  measure();
  sp.jump(Math.max(active, 0));
  paint(sp.value);

  return function destroy() {
    removeEventListener('scroll', queue);
    removeEventListener('resize', queue);
    mq.removeEventListener('change', onMq);
    if (raf) cancelAnimationFrame(raf);
    sp.stop(); off();
    imgs.forEach((im) => { im.style.opacity = im.style.transform = im.style.visibility = ''; });
  };
}
