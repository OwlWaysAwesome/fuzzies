// Unified Lenis smooth scrolling with directional magnetic stopping zones
// synced directly to the main animation loop (zero double-rAF lag).
import Lenis from './lenis.js';
import { clamp, progress } from './stage.js';

const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInOutQuint = (t) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);

export function createScroll({ getSpace, isStill, isTest, isDragging, onScroll, onWake }) {
  let lenis = null;
  let locked = false;
  let touching = false;
  let touchMoved = false;
  let touchStartY = 0;
  let userScrolled = false;
  let snapping = false;
  let lastInputAt = 0;
  let lastDir = 0;
  let touchLastY = 0;
  let touchVelocity = 0;
  let touchLastAt = 0;

  function setup() {
    if (isTest() || isStill()) {
      destroy();
      return;
    }
    if (lenis) {
      lenis.resize();
      return;
    }
    lenis = new Lenis({
      autoRaf: false,
      lerp: 0.058,
      smoothWheel: true,
      wheelMultiplier: 0.62,
      touchMultiplier: 1.05,
      syncTouch: false,
      overscroll: false,
    });
    lenis.on('virtual-scroll', ({ deltaY }) => {
      if (locked || isStill() || Math.abs(deltaY) < 0.01) return;
      lastInputAt = performance.now();
      lastDir = Math.sign(deltaY);
      userScrolled = true;
      snapping = false;
      onWake();
    });
    lenis.on('scroll', () => {
      onScroll();
    });
    if (locked) lenis.stop();
  }

  function destroy() {
    if (!lenis) return;
    lenis.destroy();
    lenis = null;
    snapping = false;
    userScrolled = false;
  }

  function resize() {
    if (isTest() || isStill()) {
      destroy();
      return;
    }
    if (!lenis) setup();
    else lenis.resize();
  }

  function lock(next) {
    locked = !!next;
    if (!lenis) return;
    if (locked) {
      snapping = false;
      userScrolled = false;
      lenis.stop();
    } else {
      lenis.start();
    }
  }

  // Prevent background page wheel scrolling while a modal lock is active,
  // while still allowing scrollable modal contents on short screens.
  addEventListener(
    'wheel',
    (e) => {
      if (!locked) return;
      const dialog = e.target.closest?.('dialog[open]');
      if (dialog && dialog.scrollHeight > dialog.clientHeight + 1) return;
      e.preventDefault();
    },
    { passive: false },
  );

  function jumpTo(y, { immediate = false, duration = 1.55 } = {}) {
    snapping = false;
    userScrolled = false;
    if (!lenis || isStill()) {
      scrollTo({ top: y, behavior: 'instant' });
      onWake();
      return;
    }
    if (immediate) {
      lenis.scrollTo(y, { immediate: true, force: true });
      onWake();
      return;
    }
    lenis.scrollTo(y, {
      duration,
      easing: easeInOutQuint,
      lock: false,
    });
    onWake();
  }

  function settleToZone(now) {
    if (!lenis || snapping || touching || locked || isDragging() || !userScrolled) return;
    const space = getSpace();
    if (!space || !space.marks.length) return;
    const idleMs = now - lastInputAt;
    const rawVel = lenis.velocity;
    const vel = Math.abs(rawVel);
    const rem = Math.abs(lenis.targetScroll - lenis.animatedScroll);

    const currentY = lenis.animatedScroll;
    const q = progress(currentY, space);
    const maxIdx = space.marks.length - 1;
    const base = clamp(Math.floor(q), 0, maxIdx);
    const frac = q - base;

    let targetIdx = Math.round(q);
    if (lastDir > 0) {
      targetIdx = frac >= 0.24 ? Math.min(maxIdx, base + 1) : base;
    } else if (lastDir < 0) {
      targetIdx = frac <= 0.76 ? base : Math.min(maxIdx, base + 1);
    }

    const targetY = space.marks[targetIdx].top;
    const deltaToTarget = targetY - currentY;
    const dist = Math.abs(deltaToTarget);
    const sameDirection = Math.sign(deltaToTarget) === Math.sign(rawVel) || vel < 0.25;

    // Blend seamlessly out of existing forward glide when continuing into a stopping zone;
    // wait for lower velocity when rebounding back from a tiny nudge.
    const isTouchTail = touchMoved && Math.abs(touchVelocity) < 0.12 && idleMs >= 160;
    const isWheelTail =
      !touchMoved &&
      (sameDirection ? idleMs >= 160 && vel < 3.0 && rem < 95 : idleMs >= 210 && vel < 1.2 && rem < 32);
    if (!isTouchTail && !isWheelTail) return;

    userScrolled = false;
    touchMoved = false;

    if (dist <= 1.5) return;
    snapping = true;
    const duration = clamp(0.85 + (dist / Math.max(1, space.h)) * 0.85, 0.9, 2.35);
    lenis.scrollTo(targetY, {
      duration,
      easing: easeOutCubic,
      lock: false,
      onComplete: () => {
        snapping = false;
      },
    });
  }

  function tick(now) {
    if (!lenis) return scrollY;
    lenis.raf(now);
    settleToZone(now);
    return lenis.animatedScroll;
  }

  function stepZone(delta) {
    const space = getSpace();
    if (!space || !space.marks.length || locked) return false;
    const currentY = lenis ? lenis.animatedScroll : scrollY;
    const q = progress(currentY, space);
    const maxIdx = space.marks.length - 1;
    const currentIdx = Math.round(q);
    const targetIdx = clamp(currentIdx + delta, 0, maxIdx);
    jumpTo(space.marks[targetIdx].top, { duration: 1.35 });
    return true;
  }

  // Track native mobile touch swipes so stopping zones settle cleanly after lift.
  addEventListener(
    'touchstart',
    (e) => {
      if (!lenis || locked || e.touches.length !== 1) return;
      touching = true;
      touchMoved = false;
      snapping = false;
      touchStartY = touchLastY = e.touches[0].clientY;
      touchVelocity = 0;
      touchLastAt = performance.now();
    },
    { passive: true },
  );
  addEventListener(
    'touchmove',
    (e) => {
      if (!touching || !lenis || locked || e.touches.length !== 1) return;
      const y = e.touches[0].clientY;
      const now = performance.now();
      const dy = touchLastY - y;
      const dt = Math.max(1, now - touchLastAt);
      if (Math.abs(y - touchStartY) > 10) {
        touchMoved = true;
        userScrolled = true;
        if (Math.abs(dy) > 0.5) lastDir = Math.sign(dy);
      }
      touchVelocity = dy / dt;
      touchLastY = y;
      touchLastAt = now;
      lastInputAt = now;
    },
    { passive: true },
  );
  const endTouch = () => {
    if (!touching) return;
    touching = false;
    lastInputAt = performance.now();
    if (touchMoved) onWake();
  };
  addEventListener('touchend', endTouch, { passive: true });
  addEventListener('touchcancel', endTouch, { passive: true });

  // Native momentum after touchend updates scrollY, so keep touch velocity fresh.
  let prevNativeY = scrollY;
  let prevNativeAt = performance.now();
  addEventListener(
    'scroll',
    () => {
      if (!touchMoved || touching) {
        prevNativeY = scrollY;
        prevNativeAt = performance.now();
        return;
      }
      const now = performance.now();
      const dy = scrollY - prevNativeY;
      const dt = Math.max(1, now - prevNativeAt);
      touchVelocity = dy / dt;
      if (Math.abs(dy) > 0.5) lastDir = Math.sign(dy);
      prevNativeY = scrollY;
      prevNativeAt = now;
      lastInputAt = now;
    },
    { passive: true },
  );

  // Smooth anchor links (#playground, #feel, #maker, #crew, #home) via Lenis.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const hash = link.getAttribute('href');
    if (!hash || hash.length < 2) return;
    const space = getSpace();
    if (!space) return;
    const target = space.marks.find((m) => '#' + m.id === hash);
    if (!target) return;
    e.preventDefault();
    jumpTo(target.top, { duration: 1.55 });
    try {
      history.replaceState(null, '', hash);
    } catch {
      // Ignore history restrictions on file:// URLs.
    }
  });

  // PageDown / PageUp / Home / End navigate cleanly between stopping zones.
  addEventListener('keydown', (e) => {
    if (locked || isTest() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('input,textarea,select,dialog')) return;
    const space = getSpace();
    if (!space) return;
    if (e.key === 'PageDown') {
      e.preventDefault();
      stepZone(1);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      stepZone(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      jumpTo(space.marks[0].top, { duration: 1.5 });
    } else if (e.key === 'End') {
      e.preventDefault();
      jumpTo(space.marks[space.marks.length - 1].top, { duration: 1.5 });
    }
  });

  return {
    setup,
    destroy,
    resize,
    lock,
    jumpTo,
    tick,
    get active() {
      return !!lenis;
    },
    get scroll() {
      return lenis ? lenis.animatedScroll : scrollY;
    },
    get velocity() {
      return lenis ? lenis.velocity : 0;
    },
    get isSnapping() {
      return snapping;
    },
  };
}
