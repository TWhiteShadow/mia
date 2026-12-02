/**
 * persona-switcher: ARIA tablist driving a phone of Today screens.
 * One spring (screen position) and one livelier spring (pill) follow the selected index.
 * Both are interruptible: a new selection only retargets, velocity carries over.
 */
import { spring, reducedMotion } from '../../js/core.js';

/** @param {HTMLElement} root @returns {() => void} destroy */
export function init(root) {
  if (!root) return () => {};
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const imgs = [...root.querySelectorAll('.phone img')];
  const pill = root.querySelector('.m-persona-switcher__pill');
  const list = root.querySelector('[role="tablist"]');
  const panel = root.querySelector('[role="tabpanel"]');
  const caption = root.querySelector('[data-persona-caption]');
  const n = tabs.length;
  if (!n) return () => {};

  let index = Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
  const screenSpring = spring({ value: index, stiffness: 170, damping: 24 });
  const pillSpring = spring({ value: index, stiffness: 320, damping: 24 });
  let capAnim = null;
  const cleanups = [];

  /* Screens: slide + cross-fade by signed distance to the spring position. */
  function paintScreens(pos) {
    imgs.forEach((im, i) => {
      const d = i - pos;
      const a = Math.abs(d);
      if (a >= 1) { im.style.opacity = '0'; im.style.transform = ''; return; }
      const ease = 1 - a;
      im.style.opacity = String(Math.min(1, ease * 1.6));
      im.style.transform = `translate3d(${(d * 16).toFixed(2)}%,0,0) scale(${(1 - a * 0.05).toFixed(4)})`;
    });
  }

  /* Pill: interpolate the geometry of neighbouring tabs. */
  let rects = [];
  function measure() {
    rects = tabs.map((t) => ({ x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight }));
    paintPill(pillSpring.value);
  }
  function paintPill(pos) {
    if (!pill || !rects.length) return;
    const p = Math.min(n - 1, Math.max(0, pos));
    const i = Math.min(n - 2 < 0 ? 0 : n - 2, Math.floor(p));
    const f = p - i;
    const a = rects[i], b = rects[Math.min(n - 1, i + 1)];
    const lerp = (k) => a[k] + (b[k] - a[k]) * f;
    pill.style.width = `${lerp('w')}px`;
    pill.style.height = `${lerp('h')}px`;
    pill.style.transform = `translate3d(${lerp('x')}px,${lerp('y')}px,0)`;
  }
  cleanups.push(screenSpring.onUpdate(paintScreens));
  cleanups.push(pillSpring.onUpdate(paintPill));

  function setCaption(text, dir) {
    if (!caption) return;
    if (caption.textContent === text) return;
    caption.textContent = text;
    if (capAnim) capAnim.cancel();
    if (reducedMotion() || !caption.animate) return;
    capAnim = caption.animate(
      [{ opacity: 0, transform: `translate3d(${dir * 12}px,0,0)` }, { opacity: 1, transform: 'none' }],
      { duration: 520, easing: getComputedStyle(root).getPropertyValue('--ease-spring') || 'ease-out' },
    );
  }

  function select(next, { focus = false } = {}) {
    next = (next + n) % n;
    const prev = index;
    tabs.forEach((t, i) => {
      t.setAttribute('aria-selected', String(i === next));
      t.tabIndex = i === next ? 0 : -1;
    });
    imgs.forEach((im, i) => { if (i === next) im.removeAttribute('aria-hidden'); else im.setAttribute('aria-hidden', 'true'); });
    if (panel) panel.setAttribute('aria-labelledby', tabs[next].id);
    if (focus) tabs[next].focus();
    index = next;
    setCaption(tabs[next].dataset.caption || '', next >= prev ? 1 : -1);
    if (reducedMotion()) {
      screenSpring.jump(next);
      pillSpring.jump(next);
    } else {
      screenSpring.set(next);
      pillSpring.set(next);
    }
  }

  tabs.forEach((t, i) => {
    const onClick = () => select(i);
    t.addEventListener('click', onClick);
    cleanups.push(() => t.removeEventListener('click', onClick));
  });
  const onKey = (e) => {
    const cur = tabs.indexOf(document.activeElement) >= 0 ? tabs.indexOf(document.activeElement) : index;
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = cur + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = cur - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = n - 1;
    if (next === null) return;
    e.preventDefault();
    select(next, { focus: true });
  };
  list.addEventListener('keydown', onKey);
  cleanups.push(() => list.removeEventListener('keydown', onKey));

  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(measure);
    ro.observe(list);
    cleanups.push(() => ro.disconnect());
  }
  window.addEventListener('resize', measure);
  cleanups.push(() => window.removeEventListener('resize', measure));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  paintScreens(index);
  measure();

  return function destroy() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    screenSpring.stop();
    pillSpring.stop();
    if (capAnim) capAnim.cancel();
  };
}
