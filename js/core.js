/**
 * MIA landing core helpers: interruptible spring, reduced-motion check, visibility observer.
 * @module core
 */

/** @returns {boolean} true when the user asks for reduced motion. */
export function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Damped spring on requestAnimationFrame (semi-implicit Euler, fixed 1/240s substeps).
 * set() mid-flight only changes the target: position and velocity carry over, so motion is interruptible.
 * @param {{from?: number, value?: number, stiffness?: number, damping?: number, mass?: number, precision?: number}} [opts]
 * @returns {{set(target:number, velocity?:number):void, jump(v:number):void, stop():void, onUpdate(cb:(v:number)=>void):()=>void, readonly value:number, readonly velocity:number, readonly target:number}}
 */
export function spring(opts = {}) {
  const { stiffness = 170, damping = 24, mass = 1, precision = 0.01 } = opts;
  let x = opts.from ?? opts.value ?? 0;
  let target = x;
  let v = 0;
  let raf = 0;
  let last = 0;
  const subs = new Set();
  const STEP = 1 / 240;

  const emit = () => subs.forEach((cb) => cb(x));
  function frame(now) {
    let dt = Math.min((now - last) / 1000, 0.064);
    last = now;
    while (dt > 0) {
      const h = Math.min(dt, STEP);
      const a = (-stiffness * (x - target) - damping * v) / mass;
      v += a * h;
      x += v * h;
      dt -= h;
    }
    if (Math.abs(x - target) < precision && Math.abs(v) < precision) {
      x = target; v = 0; raf = 0; emit(); return;
    }
    emit();
    raf = requestAnimationFrame(frame);
  }
  function run() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  return {
    set(t, velocity) {
      target = t;
      if (typeof velocity === 'number') v = velocity;
      run();
    },
    jump(val) { x = target = val; v = 0; if (raf) cancelAnimationFrame(raf); raf = 0; emit(); },
    stop() { if (raf) cancelAnimationFrame(raf); raf = 0; },
    onUpdate(cb) { subs.add(cb); return () => subs.delete(cb); },
    get value() { return x; },
    get velocity() { return v; },
    get target() { return target; },
  };
}

/**
 * Calls cb when el intersects the viewport. Returns an unsubscribe function.
 * @param {Element} el
 * @param {(entry: IntersectionObserverEntry) => void} cb
 * @param {{threshold?: number, rootMargin?: string, once?: boolean}} [opts]
 * @returns {() => void}
 */
export function onVisible(el, cb, opts = {}) {
  const { threshold = 0.2, rootMargin = '0px', once = false } = opts;
  if (typeof IntersectionObserver !== 'function') { cb(null); return () => {}; }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { cb(e); if (once) io.disconnect(); }
    }
  }, { threshold, rootMargin });
  io.observe(el);
  return () => io.disconnect();
}
