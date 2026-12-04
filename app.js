const get = id => document.getElementById(id);
const roll = get('roll'), pages = [...roll.querySelectorAll('section')];
const readingPanes = pages.map(page => page.querySelector(".reading-pane"));
const buttons = [...document.querySelectorAll('nav button')];
const starts = [0, 24, 60, 104, 133, 205, 250, 285];
const driveFiles = ['waythere.mp4', 'DTottawa.mp4', 'driveToCU.mp4', 'PathToLib.mp4', 'driveToCU.mp4', 'video_20261028_223742.mp4', 'wayback.mp4'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const introFilm = get('intro-film'), drive = get('drive'), film = get('film');
const sceneFilms = pages.map(page => page.querySelector('.scene-film'));
sceneFilms.forEach(video => {
  if (!video) return;
  const spread = video.parentElement;
  // The original paper fills the spread until a frame of footage is available.
  const artwork = spread.querySelector(':scope > img');
  if (artwork) spread.style.backgroundImage = 'url("' + artwork.src + '")';
  video.onloadeddata = () => spread.classList.add('has-frame');
  video.onerror = () => spread.classList.remove('has-frame');
});
const dialog = get('clip-dialog');
const soundtrack = get('soundtrack'), music = get('music');
soundtrack.volume = .22;
let musicEnabled = false;
function syncMusic() {
  if (musicEnabled && driving && !document.hidden && !dialog.open) {
    soundtrack.play().catch(() => {
      musicEnabled = false;
      music.setAttribute('aria-pressed', 'false');
    });
  } else {
    soundtrack.pause();
  }
}
music.onclick = () => {
  musicEnabled = !musicEnabled;
  music.setAttribute('aria-pressed', String(musicEnabled));
  if (musicEnabled && !driving) {
    soundtrack.play().catch(() => {
      musicEnabled = false;
      music.setAttribute('aria-pressed', 'false');
    });
  } else {
    syncMusic();
  }
};
let chapter = 0, elapsed = 0, playing = false, target = null;
let driving = false;
let readingFrame = 0;
let last = performance.now(), currentFile = '', revealed = false;
const effects = mountPaperEffects({onBrush: () => playback(false,true), onUncover: uncover});
function uncover() {
  revealed = true; effects.clearSnow(); get('receipt-tab').hidden = false;
  get('clear').hidden = true; get('lunch').hidden = false;
}
function note(open) {
  get('angie').hidden = !open;
  if (!open) get('community-study').open = false;
  get('tab').setAttribute('aria-expanded', String(open));
}
function syncVideo(video, active) {
  if (active) video.play().catch(() => {});
  else video.pause();
}
function syncDrive() {
  const file = driveFiles[chapter];
  if (file !== currentFile) { currentFile = file; drive.src = 'media/' + file; }
  sceneFilms.forEach((video, i) => {
    if (!video) return;
    if (i !== chapter) {
      video.pause();
      return;
    }
    const source = video.getAttribute('data-scene-src') || 'media/' + file;
    if (video.getAttribute('src') !== source) {
      video.parentElement.classList.remove('has-frame');
      video.preload = 'auto';
      video.src = source;
    }
    syncVideo(video, driving);
  });
  syncVideo(drive, driving);
  syncVideo(introFilm, driving && chapter === 0);
  renderTransport();
  drive.parentElement.classList.toggle('moving', driving);
}
function renderClock() {
  get('progress').value = elapsed;
  get('clock').textContent = Math.floor(elapsed / 60) + ':' + String(Math.floor(elapsed % 60)).padStart(2,'0') + ' / 4:45';
}
function startReadingScroll() {
  cancelAnimationFrame(readingFrame);
  if (!playing || reduced.matches) return;
  const pane = readingPanes[chapter];
  let startTime = performance.now();
  let startTop = pane.scrollTop;
  let endTop = pane.scrollHeight - pane.clientHeight;
  // Keep the last lines on screen briefly before the next chapter.
  const endTime = startTime + Math.max(0, starts[chapter + 1] - elapsed - 1.5) * 1000;
  function advance(now) {
    if (!playing || reduced.matches) return;
    const bottom = pane.scrollHeight - pane.clientHeight;
    if (bottom !== endTop) {
      // The snow reveal or a resize can change the reading area's length.
      startTop = pane.scrollTop;
      startTime = now;
      endTop = bottom;
    }
    const progress = Math.min(1, Math.max(0, (now - startTime) / Math.max(1, endTime - startTime)));
    pane.scrollTop = startTop + (endTop - startTop) * progress;
    readingFrame = requestAnimationFrame(advance);
  }
  readingFrame = requestAnimationFrame(advance);
}
function playback(value, keepDrive = false) {
  driving = value || (keepDrive && driving);
  playing = value; last = performance.now();
  renderTransport();
  syncDrive();
  syncMusic();
  startReadingScroll();
}
function select(i) {
  chapter = i;
  buttons.forEach((button, n) => {
    if (n === i) button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
  });
  get('prev').disabled = i === 0; get('next').disabled = i === pages.length - 1;
  syncDrive();
}
function go(i, manual = true) {
  if (i < 0 || i >= pages.length) return;
  if (manual) playback(false,true);
  target = i; elapsed = starts[i]; select(i); renderClock();
  readingPanes[i].scrollTop = 0;
  startReadingScroll();
  roll.scrollTo({left:i * roll.clientWidth, behavior:reduced.matches ? 'instant' : 'smooth'});
}
function onScroll() {
  const offset = roll.scrollLeft / roll.clientWidth;
  if (target !== null && Math.abs(offset - target) > .025) return;
  target = null;
  const i = Math.max(0, Math.min(pages.length - 1, Math.round(offset)));
  if (i !== chapter) { elapsed = starts[i]; select(i); renderClock(); }
}
roll.addEventListener('scroll', onScroll, {passive:true});
for (const event of ['wheel','pointerdown']) roll.addEventListener(event, () => {
  target = null; if (playing) playback(false,true);
}, {passive:true});
buttons.forEach((button,i) => button.onclick = () => go(i));
get('prev').onclick = () => go(chapter - 1);
get('next').onclick = () => go(chapter + 1);
roll.onkeydown = e => {
  if (e.target.closest('.reading-pane') &&
      ['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key) &&
      !e.target.closest('button, summary, a')) {
    if (playing) playback(false,true);
    return;
  }
  if (e.target !== roll) return;
  if (['ArrowLeft','ArrowRight'].includes(e.key)) {e.preventDefault();go(chapter + (e.key === 'ArrowRight' ? 1 : -1));}
};
window.addEventListener('resize', () => {target = chapter;roll.scrollTo({left:chapter * roll.clientWidth,behavior:'instant'});});
function renderTransport() {
  get('play').disabled = playing || elapsed >= 285;
  get('pause').disabled = !driving && soundtrack.paused;
}
soundtrack.onplay = soundtrack.onpause = renderTransport;
get('play').onclick = () => playback(true);
get('pause').onclick = () => playback(false);
get('replay').onclick = () => {
  note(false); revealed = false;
  get('timetable').open = false; setReceipt(false); get('receipt-tab').hidden = true;
  get('clear').hidden = false; get('lunch').hidden = true; effects.resetSnow();
  for (const media of [introFilm, drive, soundtrack, ...sceneFilms.filter(Boolean)]) {
    if (media.readyState) media.currentTime = 0;
  }
  go(0,false);
  playback(true);
};
const introPlay = get('intro-play');
introPlay.onclick = () => {
  driving = true;
  syncDrive();
};
introFilm.onplaying = () => {
  introFilm.classList.add('ready');
  introPlay.hidden = true;
};
introFilm.onpause = () => { introPlay.hidden = false; };
introFilm.onerror = () => introFilm.classList.remove('ready');
get('clear').onclick = () => {playback(false,true);uncover();};
function setReceipt(open) {
  get('receipt').hidden = !open;
  get('receipt-tab').setAttribute('aria-expanded', String(open));
}
get('receipt-tab').onclick = () => {
  playback(false,true);
  const open = get('receipt').hidden;
  setReceipt(open);
  if (open) get('receipt').focus();
};
get('receipt-fold').onclick = () => {setReceipt(false); get('receipt-tab').focus();};

const timetable = get('timetable');
const handle = timetable.querySelector('summary');
let pullStart = null, pulledOpen = false;
handle.onpointerdown = e => {
  pullStart = e.clientX; pulledOpen = false;
  handle.setPointerCapture(e.pointerId);
};
handle.onpointermove = e => {
  if (pullStart !== null && e.clientX - pullStart > 32) {
    timetable.open = true; pulledOpen = true;
  }
};
handle.onpointerup = handle.onpointercancel = () => {pullStart = null;};
handle.onclick = e => {
  playback(false,true);
  if (pulledOpen) e.preventDefault();
  pulledOpen = false;
};
get('community-study').querySelector('summary').onclick = () => playback(false,true);
const tab = get('tab');
let peelStart, dragged = false;
tab.onpointerdown = e => {peelStart = e.clientY;dragged = false;tab.setPointerCapture(e.pointerId);};
tab.onpointermove = e => {
  if (peelStart == null) return;
  const amount = Math.max(0, Math.min(1,(e.clientY - peelStart) / 42));
  tab.style.transform = 'translateY(' + amount * 8 + 'px) rotate(' + amount * 8 + 'deg)';
  if (amount > .65) {dragged = true;note(true);}
};
tab.onpointerup = tab.onpointercancel = () => {peelStart = null;tab.style.transform = '';};
tab.onclick = () => {playback(false,true);if (!dragged) note(get('angie').hidden);dragged = false;};
get('fold').onclick = () => {note(false);tab.focus();};
document.querySelectorAll('[data-film]').forEach(button => {
  button.onclick = () => {
    playback(false); film.src = 'media/' + button.dataset.film;
    get('filmTitle').textContent = button.textContent; dialog.showModal();syncVideo(film,true);
  };
});
get('dismiss').onclick = () => dialog.close();
dialog.onclose = () => {film.pause();film.removeAttribute('src');film.load();};
document.addEventListener('visibilitychange', () => {if (document.hidden) playback(false);});
select(0);
const opening = get('opening'), openDiary = get('open-diary');
const diarySurfaces = document.querySelectorAll('body > header, #roll, body > footer');
diarySurfaces.forEach(surface => { surface.inert = true; });
opening.hidden = false;
openDiary.focus();
openDiary.onclick = () => {
  openDiary.disabled = true;
  musicEnabled = true;
  music.setAttribute('aria-pressed', 'true');
  playback(true);
  const revealDiary = () => {
    opening.hidden = true;
    diarySurfaces.forEach(surface => { surface.inert = false; });
    get('pause').focus({preventScroll:true});
  };
  if (reduced.matches) revealDiary();
  else turnDiaryCover(opening, revealDiary);
};
setInterval(() => {
  if (!playing) return;
  const now = performance.now(), before = elapsed - starts[chapter];
  elapsed = Math.min(285,elapsed + (now - last)/1000); last = now;
  const t = elapsed - starts[chapter];
  if (chapter === 4 && t > 24 && !revealed) uncover();
  if (chapter === 5 && before < 28 && t >= 28) note(true);
  if (elapsed >= 285) playback(false);
  else if (elapsed >= starts[chapter + 1]) go(chapter + 1,false);
  renderClock();
},160);