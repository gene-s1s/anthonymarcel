(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.scrollingElement;
  const settlingTime = 108;

  let frame = 0;
  let previousTime;
  let appliedY;
  let position;
  let target;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = undefined;
  }

  function step(now) {
    if (Math.abs(window.scrollY - appliedY) > 1) {
      stop();
      return;
    }

    const elapsed = previousTime === undefined ? 16 : Math.min(now - previousTime, 48);
    previousTime = now;
    position += (target - position) * (1 - Math.exp(-elapsed / settlingTime));
    const settled = Math.abs(target - position) <= 0.5;
    if (settled) position = target;

    window.scrollTo({ top: position, behavior: 'instant' });
    appliedY = window.scrollY;

    if (settled) stop();
    else frame = requestAnimationFrame(step);
  }

  function hasLocalScroll(event) {
    for (const element of event.composedPath()) {
      if (element === root || element === document.body) break;
      if (!(element instanceof HTMLElement) || element.scrollHeight <= element.clientHeight) continue;
      if (/^(auto|scroll|overlay)$/.test(getComputedStyle(element).overflowY)) return true;
    }
    return false;
  }

  function glide(event) {
    if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.shiftKey ||
        !event.deltaY || Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
        document.querySelector('dialog[open]') || hasLocalScroll(event)) {
      stop();
      return;
    }

    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? root.clientHeight : 1;
    const change = event.deltaY * unit;
    if (!frame || Math.abs(window.scrollY - appliedY) > 1) {
      stop();
      target = position = appliedY = window.scrollY;
    }

    // Let a reversal respond from the current position immediately.
    if ((target - position) * change < 0) target = position;

    const maximum = root.scrollHeight - root.clientHeight;
    const next = Math.min(maximum, Math.max(0, target + change));
    if (!frame && next === position) return;

    event.preventDefault();
    target = next;
    if (!frame) frame = requestAnimationFrame(step);
  }

  function syncMotion() {
    stop();
    if (reducedMotion.matches) window.removeEventListener('wheel', glide);
    else window.addEventListener('wheel', glide, { passive: false });
  }

  // Keep anchor navigation, focus, touch gestures, and browser scroll restoration native.
  window.addEventListener('pointerdown', stop, { passive: true });
  window.addEventListener('keydown', stop, { passive: true });
  window.addEventListener('hashchange', stop);
  window.addEventListener('pageshow', stop);
  window.addEventListener('resize', stop, { passive: true });
  reducedMotion.addEventListener('change', syncMotion);
  syncMotion();
})();
