import { spring, reducedMotion, onVisible } from '../../js/core.js';

const PROMPT = 'Dad needs to drive Emma to dance on Sunday at 5';
const ANNOUNCE = 'MIA suggests: Drive Emma to dance, Sunday 5:00 PM, Mark';

/**
 * Boots the scripted live demo. Returns destroy().
 * @param {HTMLElement} root
 * @returns {() => void}
 */
export function init(root) {
  const $ = (s) => root.querySelector(s);
  const input = $('[data-demo-input]');
  const composer = $('[data-demo-composer]');
  const card = $('[data-demo-card]');
  const toast = $('[data-demo-toast]');
  const live = $('[data-demo-live]');
  const replayBtn = $('[data-demo-replay]');
  const confirmBtn = $('[data-demo-confirm]');
  const editBtn = $('[data-demo-edit]');

  let gen = 0;
  let timers = new Set();
  let toastTimer = 0;
  let destroyed = false;

  // Card entrance: one spring (0..1, slight overshoot). Wiggle: second spring on x.
  const enter = spring({ value: 0, stiffness: 190, damping: 17, precision: 0.002 });
  const wiggle = spring({ value: 0, stiffness: 420, damping: 11, precision: 0.05 });
  const paint = () => {
    card.style.setProperty('--p', String(Math.max(0, enter.value)));
    card.style.setProperty('--wx', `${wiggle.value.toFixed(2)}px`);
  };
  const unsubs = [enter.onUpdate(paint), wiggle.onUpdate(paint)];

  const wait = (ms, g) => new Promise((resolve) => {
    const t = setTimeout(() => { timers.delete(t); resolve(g === gen); }, ms);
    timers.add(t);
  });
  const clearTimers = () => { timers.forEach(clearTimeout); timers.clear(); };

  const setPhase = (p) => { root.dataset.phase = p; };
  const setText = (t) => { input.textContent = t; };

  function hideToast() {
    clearTimeout(toastTimer);
    toast.dataset.show = 'false';
  }

  /** Cancels whatever is running and returns to empty. Springs keep velocity (interruptible). */
  function reset() {
    gen += 1;
    clearTimers();
    hideToast();
    wiggle.jump(0);
    setText('');
    live.textContent = '';
    composer.dataset.active = 'false';
    composer.dataset.sent = 'false';
    card.dataset.state = 'idle';
    setPhase('idle');
    enter.set(0);
    if (enter.value < 0.02) enter.jump(0);
  }

  function showFinal() {
    gen += 1;
    clearTimers();
    hideToast();
    enter.jump(1);
    wiggle.jump(0);
    setText(PROMPT);
    composer.dataset.active = 'false';
    composer.dataset.sent = 'true';
    card.dataset.state = 'proposal';
    setPhase('card');
    live.textContent = ANNOUNCE;
  }

  async function play() {
    reset();
    const g = gen;
    if (!(await wait(350, g))) return;
    composer.dataset.active = 'true';
    for (let i = 0; i < PROMPT.length; i++) {
      const ch = PROMPT[i];
      setText(PROMPT.slice(0, i + 1));
      // natural rhythm: per-char jitter, small breath after each word
      let d = 32 + Math.random() * 30;
      if (ch === ' ') d += 55 + Math.random() * 70;
      if (!(await wait(d, g))) return;
    }
    composer.dataset.active = 'false';
    composer.dataset.sent = 'true';
    if (!(await wait(180, g))) return;
    setPhase('thinking');
    if (!(await wait(800, g))) return;
    setPhase('card');
    card.dataset.state = 'proposal';
    enter.set(1);
    live.textContent = ANNOUNCE;
  }

  function replay() {
    if (reducedMotion()) { showFinal(); return; }
    play();
  }

  function confirm() {
    if (card.dataset.state !== 'proposal') return;
    card.dataset.state = 'done';
    // tiny settle pulse using the entrance spring's velocity
    enter.set(1, -2.2);
    toast.dataset.show = 'true';
    live.textContent = 'Confirmed. Mark has been notified';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 3800);
  }

  function edit() {
    if (reducedMotion() || card.dataset.state !== 'proposal') return;
    wiggle.set(0, 520);
  }

  confirmBtn.addEventListener('click', confirm);
  editBtn.addEventListener('click', edit);
  replayBtn.addEventListener('click', replay);

  // Start
  reset();
  let stopVisible = () => {};
  if (reducedMotion()) {
    showFinal();
  } else {
    stopVisible = onVisible(root, () => { if (!destroyed) play(); }, { threshold: 0.35, once: true });
  }

  return function destroy() {
    destroyed = true;
    gen += 1;
    clearTimers();
    clearTimeout(toastTimer);
    stopVisible();
    unsubs.forEach((u) => u());
    enter.stop();
    wiggle.stop();
    confirmBtn.removeEventListener('click', confirm);
    editBtn.removeEventListener('click', edit);
    replayBtn.removeEventListener('click', replay);
  };
}
