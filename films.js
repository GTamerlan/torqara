/* Front-page film. The opening is a still image; the card in its corner opens the concept animation
   in its own window, with its own controls: play, scrub, full screen. Nothing loads until it is asked for. */
(() => {
  'use strict';
  const card = document.querySelector('.film-card');
  const dialog = document.querySelector('.film-player');
  const stage = dialog && dialog.querySelector('.film-stage');
  const video = stage && stage.querySelector('video');
  if (!card || !video) return;
  const upright = matchMedia('(orientation: portrait) and (max-width: 600px)');
  const small = matchMedia('(max-width: 1024px), (max-height: 600px)');
  const big = stage.querySelector('.film-big');
  const toggle = stage.querySelector('.film-toggle');
  const seek = stage.querySelector('.film-seek');
  const time = stage.querySelector('.film-time');
  const fullscreen = stage.querySelector('.film-fullscreen');
  const quiet = promise => { if (promise) promise.catch(() => {}); };
  const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  let cut = '', idle = 0, scrubbing = false, resume = false;

  // The film in both formats, the lighter first; the browser plays the first it can.
  // The upright cut on phones held upright, the 720 cut on small screens, the 1080 cut on the rest.
  function load() {
    const want = upright.matches ? video.dataset.portrait : small.matches ? video.dataset.small : video.dataset.landscape;
    if (want === cut) return;
    cut = want;
    dialog.classList.toggle('is-upright', want === video.dataset.portrait);
    if (want === video.dataset.portrait) video.poster = video.dataset.posterPortrait;
    video.replaceChildren(...['webm', 'mp4'].map(kind => {
      const source = document.createElement('source');
      source.src = want + '.' + kind;
      source.type = kind === 'webm' ? 'video/webm; codecs="vp9"' : 'video/mp4';
      return source;
    }));
    video.load();
  }

  const length = () => (isFinite(video.duration) && video.duration ? video.duration : Number(seek.max));
  function paint() {
    const total = length();
    const at = video.ended ? Math.round(total) : scrubbing ? Number(seek.value) : Math.min(video.currentTime, total);
    if (!scrubbing) seek.value = at;
    seek.style.setProperty('--at', (total ? at / total * 100 : 0) + '%');
    seek.setAttribute('aria-valuetext', clock(at) + ' of ' + clock(Math.round(total)));
    time.textContent = clock(at) + ' / ' + clock(Math.round(total));
  }
  function state() {
    const paused = video.paused || video.ended;
    stage.classList.toggle('is-paused', paused);
    toggle.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    wake();
  }
  // The controls step back after a moment without the pointer; any movement brings them back.
  function wake() {
    stage.classList.remove('is-idle');
    clearTimeout(idle);
    idle = setTimeout(() => { if (!video.paused && !stage.querySelector('.film-controls :focus-visible')) stage.classList.add('is-idle'); }, 2200);
  }
  function play() {
    if (video.ended) video.currentTime = 0;
    quiet(video.play());
  }
  const flip = () => (video.paused || video.ended ? play() : video.pause());
  const jump = seconds => { video.currentTime = Math.max(0, Math.min(length(), video.currentTime + seconds)); paint(); };

  video.addEventListener('loadedmetadata', () => { seek.max = video.duration; paint(); });
  ['play', 'playing', 'pause', 'ended'].forEach(name => video.addEventListener(name, state));
  video.addEventListener('timeupdate', paint);
  video.addEventListener('click', flip);
  big.addEventListener('click', play);
  toggle.addEventListener('click', flip);
  ['pointermove', 'pointerdown', 'focusin'].forEach(name => stage.addEventListener(name, wake));

  // Smooth line while playing: timeupdate alone fires only a few times a second.
  (function tick() { if (dialog.open && !video.paused) paint(); requestAnimationFrame(tick); })();

  seek.addEventListener('pointerdown', () => { scrubbing = true; resume = !video.paused; video.pause(); });
  seek.addEventListener('input', () => { video.currentTime = Number(seek.value); paint(); });
  const settle = () => { if (!scrubbing) return; scrubbing = false; if (resume) play(); };
  seek.addEventListener('pointerup', settle);
  seek.addEventListener('pointercancel', settle);
  seek.addEventListener('change', settle);

  // Full screen on the stage, so the controls come along; on iPhones only the video itself can go full screen.
  const inFull = () => document.fullscreenElement || document.webkitFullscreenElement;
  function full() {
    if (inFull()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const ask = stage.requestFullscreen || stage.webkitRequestFullscreen;
    if (ask) quiet(ask.call(stage));
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
  }
  if (!stage.requestFullscreen && !stage.webkitRequestFullscreen && !video.webkitEnterFullscreen) fullscreen.hidden = true;
  fullscreen.addEventListener('click', full);
  video.addEventListener('dblclick', full);
  const fullLabel = () => fullscreen.setAttribute('aria-label', inFull() ? 'Leave full screen' : 'Full screen');
  document.addEventListener('fullscreenchange', fullLabel);
  document.addEventListener('webkitfullscreenchange', fullLabel);

  // Keys, while the window is open: space or K plays and pauses, the arrows step five seconds, F is full screen.
  dialog.addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const onButton = event.target.closest('button');
    const key = event.key.toLowerCase();
    if ((key === ' ' && !onButton) || key === 'k') { event.preventDefault(); flip(); }
    else if (key === 'f') { event.preventDefault(); full(); }
    else if (key === 'arrowright') { event.preventDefault(); jump(5); }
    else if (key === 'arrowleft') { event.preventDefault(); jump(-5); }
    else return;
    wake();
  });

  card.addEventListener('click', () => {
    if (typeof dialog.showModal !== 'function') { location.href = video.dataset.small + '.mp4'; return; }
    load();
    dialog.showModal();
    try { video.currentTime = 0; } catch (error) {}
    paint();
    play();
    toggle.focus({ preventScroll: true });
  });
  dialog.querySelector('.film-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    video.pause();
    clearTimeout(idle);
    card.focus({ preventScroll: true });
  });
})();
