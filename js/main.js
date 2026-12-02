// Page composition: boots each module on its root, adds reveal-on-scroll and anchor scrolling.
document.documentElement.classList.add('page-js');

import { onVisible, reducedMotion } from './core.js';

const MODULES = {
  'hero-fan': () => import('../modules/hero-fan/hero-fan.js'),
  'sticky-story': () => import('../modules/sticky-story/sticky-story.js'),
  'live-demo': () => import('../modules/live-demo/live-demo.js'),
  'persona-switcher': () => import('../modules/persona-switcher/persona-switcher.js'),
};

for (const [id, load] of Object.entries(MODULES)) {
  const root = document.querySelector(`[data-module="${id}"]`);
  if (!root) continue;
  load().then((m) => { if (m && typeof m.init === 'function') m.init(root); })
    .catch((err) => console.warn(`module ${id} failed`, err));
}

// Reveal on scroll: static sections only. Content stays visible without JS or with reduced motion.
const reduce = reducedMotion();
for (const id of ['problem', 'features', 'trust', 'download']) {
  const el = document.getElementById(id);
  if (!el) continue;
  if (reduce) continue;
  el.setAttribute('data-reveal', '');
  onVisible(el, () => el.classList.add('is-in'), { threshold: 0.08, once: true });
}

// Smooth in-page anchors (instant under reduced motion), closing the mobile menu.
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  const hash = a.getAttribute('href');
  const toggle = document.querySelector('.s-nav__toggle');
  if (toggle) toggle.setAttribute('aria-expanded', 'false');
  const target = hash.length > 1 ? document.getElementById(hash.slice(1)) : document.getElementById('top');
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  history.replaceState(null, '', hash);
});
