(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.scrollingElement;
  const pageTargets = Array.from(document.querySelectorAll('[data-reveal]'))
    .filter(element => !element.closest('dialog'));
  const stickyStage = document.querySelector('.prism-stage');
  const dialog = document.querySelector('#brief-dialog');
  const modalHeading = dialog.querySelector('.modal-top');
  const dialogTargets = Array.from(dialog.querySelectorAll('[data-reveal]'));
  const applied = new WeakMap();

  let frame = 0;
  let needsLayout = true;
  let pageBoxes = [];
  let viewport = 0;
  let maximumScroll = 0;

  function fadeProgress(distance, range, availableScroll) {
    const progress = Math.max(0, Math.min(1, distance / Math.max(1, Math.min(range, distance + availableScroll))));
    return progress * progress * (3 - 2 * progress);
  }

  function fadeRange(viewHeight, height) {
    return Math.min(viewHeight * .29, 248, Math.max(112, height * .68));
  }

  function measurePage(scrollY) {
    needsLayout = false;
    viewport = document.documentElement.clientHeight;
    maximumScroll = Math.max(0, root.scrollHeight - viewport);
    // The sticky film moves independently of its document coordinates.
    pageBoxes = pageTargets.filter(element => element !== stickyStage).map(element => {
      const box = element.getBoundingClientRect();
      return { element, top: box.top + scrollY, bottom: box.bottom + scrollY, range: fadeRange(viewport, box.height) };
    });
  }

  function record(changes, element, enterDistance, exitDistance, range, scroll, remaining) {
    const enter = fadeProgress(enterDistance, range, remaining);
    const exit = fadeProgress(exitDistance, range, scroll);
    const opacity = Math.min(enter, exit).toFixed(3);
    if (applied.get(element) !== opacity) changes.push([element, opacity]);
  }

  function update() {
    frame = 0;
    const changes = [];
    const scrollY = window.scrollY;
    if (needsLayout) measurePage(scrollY);
    const scroll = Math.max(0, scrollY);
    const remaining = Math.max(0, maximumScroll - scroll);

    for (const box of pageBoxes) {
      record(changes, box.element, viewport - box.top + scrollY, box.bottom - scrollY, box.range, scroll, remaining);
    }
    const stage = stickyStage.getBoundingClientRect();
    record(changes, stickyStage, viewport - stage.top, stage.bottom, fadeRange(viewport, stage.height), scroll, remaining);

    if (dialog.open) {
      const top = Math.max(0, modalHeading.getBoundingClientRect().bottom);
      const bottom = Math.min(viewport, dialog.getBoundingClientRect().bottom);
      const dialogScroll = dialog.scrollTop;
      const dialogRemaining = Math.max(0, dialog.scrollHeight - dialog.clientHeight - dialogScroll);
      for (const element of dialogTargets) {
        const box = element.getBoundingClientRect();
        record(changes, element, bottom - box.top, box.bottom - top, fadeRange(bottom - top, box.height), dialogScroll, dialogRemaining);
      }
    }

    for (const [element, opacity] of changes) {
      element.style.setProperty('--scroll-fade', opacity);
      applied.set(element, opacity);
    }
  }

  function queue() {
    if (!frame && !motion.matches && !document.hidden) frame = requestAnimationFrame(update);
  }

  function refresh() {
    needsLayout = true;
    queue();
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    needsLayout = true;
    document.documentElement.classList.toggle('scroll-fade-ready', !motion.matches);
    if (!motion.matches && !document.hidden) update();
  }

  window.addEventListener('scroll', queue, { passive: true, capture: true });
  window.addEventListener('resize', refresh, { passive: true });
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', refresh);
  motion.addEventListener('change', syncMotion);

  const resizes = new ResizeObserver(refresh);
  resizes.observe(document.body);
  resizes.observe(dialog);
  for (const element of pageTargets) resizes.observe(element);
  new MutationObserver(refresh).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  document.fonts?.ready.then(refresh);

  syncMotion();
})();
