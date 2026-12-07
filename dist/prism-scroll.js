(() => {
  const fold = document.querySelector('.prism-fold');
  const stage = fold.querySelector('.prism-stage');
  const video = fold.querySelector('.prism-video');
  const progressBar = fold.querySelector('.prism-progress span');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-aspect-ratio: 4/5)');
  const desktopFilm = 'assets/obsidian-desktop.mp4';
  const portraitFilm = 'assets/obsidian-portrait.mp4';
  const framesPerSecond = 60;
  const finalHold = 0.2;
  const responseTime = 25;
  const progressTime = 24;
  const hasFrameCallback = typeof video.requestVideoFrameCallback === 'function';

  let animation = 0;
  let frameCallback = 0;
  let lastTick = 0;
  let position;
  let velocity = 0;
  let lastFrame = 0;
  let displayedFrame = 0;
  let barPosition = 0;
  let pendingSeek;
  let start = 0;
  let trackHeight = 0;
  let stageHeight = 0;
  let source;
  let mediaUrl;
  let nativeSource = false;
  let nearby = false;
  let failed = false;

  function measure() {
    start = fold.getBoundingClientRect().top + window.scrollY;
    trackHeight = fold.offsetHeight;
    stageHeight = stage.offsetHeight;
    queueUpdate();
  }

  function queueUpdate() {
    if (!animation && lastFrame && !motion.matches && !document.hidden) {
      animation = requestAnimationFrame(update);
    }
  }

  function frameAt(time) {
    return Math.min(lastFrame, Math.max(0, Math.round(time * framesPerSecond)));
  }

  function setDisplayed(frame) {
    displayedFrame = frame;
    if (pendingSeek?.frame === frame) pendingSeek = undefined;
    queueUpdate();
  }

  function watchDisplay() {
    if (!hasFrameCallback || frameCallback || motion.matches || document.hidden || !lastFrame) return;
    frameCallback = video.requestVideoFrameCallback((_, metadata) => {
      frameCallback = 0;
      setDisplayed(frameAt(metadata.mediaTime));
    });
  }

  function update(now) {
    animation = 0;
    const y = window.scrollY - start;
    const range = (trackHeight - stageHeight) * (1 - finalHold);
    if (range <= 0 || y < -stageHeight - 128 || y > trackHeight + 128) {
      position = undefined;
      velocity = lastTick = 0;
      return;
    }

    const elapsed = lastTick ? Math.min(now - lastTick, 48) : 16;
    lastTick = now;
    const progress = Math.min(1, Math.max(0, y / range));
    const target = progress * lastFrame;
    if (position === undefined) position = target;
    const error = position - target;

    // A critically damped response eases both acceleration and braking without overshooting.
    if (error * velocity > 0) velocity = 0;
    const decay = Math.exp(-elapsed / responseTime);
    const drift = velocity + error / responseTime;
    position = target + (error + drift * elapsed) * decay;
    velocity = (velocity - drift * elapsed / responseTime) * decay;
    if (Math.abs(position - target) < 0.18) {
      position = target;
      velocity = 0;
    }

    // Give the compositor a chance to present each seek before scheduling another.
    if (pendingSeek?.settledAt !== undefined && now - pendingSeek.settledAt >= 17) {
      displayedFrame = pendingSeek.frame;
      pendingSeek = undefined;
    }
    const wanted = Math.round(position);
    if (!pendingSeek && !video.seeking && wanted !== displayedFrame) {
      pendingSeek = { frame: wanted };
      watchDisplay();
      video.currentTime = (wanted + 0.35) / framesPerSecond;
    }

    fold.classList.toggle('is-complete', progress === 1 && displayedFrame === lastFrame && !pendingSeek);
    if (barPosition !== displayedFrame) {
      barPosition += (displayedFrame - barPosition) * (1 - Math.exp(-elapsed / progressTime));
      if (Math.abs(displayedFrame - barPosition) < 0.05) barPosition = displayedFrame;
      progressBar.style.transform = 'scaleX(' + barPosition / lastFrame + ')';
    }

    if (position !== target || barPosition !== displayedFrame || pendingSeek?.settledAt !== undefined) queueUpdate();
    else lastTick = 0;
  }

  function stop() {
    cancelAnimationFrame(animation);
    animation = 0;
    if (frameCallback) video.cancelVideoFrameCallback(frameCallback);
    frameCallback = 0;
    position = undefined;
    velocity = lastTick = 0;
  }

  async function loadSource(url, buffered = false) {
    stop();
    pendingSeek = undefined;
    barPosition = displayedFrame = lastFrame = 0;
    progressBar.style.transform = 'scaleX(0)';
    fold.classList.remove('is-video-ready', 'is-complete');
    source = url;
    nativeSource = false;

    try {
      // Prefer native byte ranges. Reuse the response as a blob on hosts that send the whole file.
      const options = { priority: 'low' };
      if (!buffered) options.headers = { Range: 'bytes=0-0' };
      let response = await fetch(url, options);
      if (!response.ok && !buffered) response = await fetch(url, { priority: 'low' });
      if (!response.ok) throw new Error('Video could not be loaded');
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
      mediaUrl = undefined;
      nativeSource = response.status === 206;
      if (nativeSource) await response.body?.cancel();
      else mediaUrl = URL.createObjectURL(await response.blob());
      video.preload = 'auto';
      video.src = mediaUrl || url;
    } catch {
      recoverMedia();
    }
  }

  function syncMotion() {
    stop();
    fold.classList.toggle('is-scrubbing', !motion.matches && !failed);
    if (!motion.matches && nearby && !source) loadSource(portrait.matches ? portraitFilm : desktopFilm);
    measure();
  }

  video.addEventListener('loadedmetadata', () => {
    lastFrame = Math.max(0, Math.round(video.duration * framesPerSecond) - 1);
  });
  video.addEventListener('loadeddata', () => {
    fold.classList.add('is-video-ready');
    setDisplayed(frameAt(video.currentTime));
  });
  video.addEventListener('seeked', () => {
    if (!pendingSeek || !hasFrameCallback || motion.matches) {
      setDisplayed(pendingSeek?.frame ?? frameAt(video.currentTime));
      return;
    }
    pendingSeek.settledAt = performance.now();
    queueUpdate();
  });

  function recoverMedia() {
    if (nativeSource) loadSource(source, true);
    else if (source === portraitFilm) loadSource(desktopFilm);
    else {
      failed = true;
      pendingSeek = undefined;
      lastFrame = 0;
      stop();
      fold.classList.remove('is-scrubbing');
    }
  }

  video.addEventListener('error', recoverMedia);
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    nearby = true;
    observer.disconnect();
    syncMotion();
  }, { rootMargin: '680px 0px' });

  const layout = new ResizeObserver(measure);
  layout.observe(document.body);
  layout.observe(fold);
  layout.observe(stage);
  window.addEventListener('scroll', queueUpdate, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  window.addEventListener('pageshow', measure);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else measure();
  });
  motion.addEventListener('change', syncMotion);
  syncMotion();
  observer.observe(fold);
})();
