'use strict';
const one = (s) => document.querySelector(s);
const all = (s) => Array.from(document.querySelectorAll(s));
const root = document.documentElement;
const mast = one('#mast');
const tour = one('#tour');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Header & menu ---------- */
function menu(open) {
  mast.classList.toggle('open', open);
  one('#menu').setAttribute('aria-expanded', String(open));
}
one('#menu').onclick = () => menu(!mast.classList.contains('open'));
document.addEventListener('click', e => {
  if (!e.target.closest('#mast') || e.target.closest('#mast a')) menu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && mast.classList.contains('open')) { menu(false); one('#menu').focus(); }
});
matchMedia('(max-width:1060px)').addEventListener('change', () => menu(false));

/* ---------- Scroll: header, hero parallax, photo parallax ---------- */
const hero = one('.hero');
const photos = all('.photo, .finale');
let ticking = false;
function onScroll() {
  ticking = false;
  const y = window.scrollY, h = window.innerHeight;
  mast.classList.toggle('dark', y > 45);
  if (reduce.matches) return;
  const p = Math.min(Math.max(y / (hero.offsetHeight || h), 0), 1);
  hero.style.setProperty('--p', p.toFixed(3));
  for (const s of photos) {
    const r = s.getBoundingClientRect();
    if (r.bottom < 0 || r.top > h) continue;
    const c = (r.top + r.height / 2 - h / 2) * -0.08;
    s.style.setProperty('--py', c.toFixed(1));
  }
}
window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, {passive:true});
window.addEventListener('resize', onScroll);
onScroll();

/* ---------- Language (English is written in the HTML) ---------- */
const translations = all('[data-ja]').map(el => [el, el.innerHTML]);
const labels = all('[data-label-ja]').map(el => [el, el.getAttribute('aria-label')]);
const images = all('[data-alt-ja]').map(el => [el, el.alt]);
const enTitle = document.title;
function applyLanguage(lang) {
  const ja = lang === 'ja';
  root.lang = lang;
  document.title = ja ? 'かさね酒造｜新潟・山あいの酒蔵' : enTitle;
  for (const [el, html] of translations) {
    if (ja) el.textContent = el.dataset.ja;
    else el.innerHTML = html;
  }
  labels.forEach(([el, en]) => el.setAttribute('aria-label', ja ? el.dataset.labelJa : en));
  images.forEach(([el, en]) => el.alt = ja ? el.dataset.altJa : en);
  all('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  playLabel();
}
function setLanguage(lang) {
  if (lang === root.lang) return;
  try { localStorage.setItem('kasane-lang', lang); } catch (e) {}
  root.classList.add('intro-seen');
  if (reduce.matches) return applyLanguage(lang);
  document.body.classList.add('switching');
  setTimeout(() => { applyLanguage(lang); requestAnimationFrame(() => document.body.classList.remove('switching')); }, 330);
}
all('[data-lang]').forEach(b => b.onclick = () => setLanguage(b.dataset.lang));

/* ---------- Opening film ----------
   映像は harvest.mp4（同じ名前で上書きすれば差し替え完了）。
   2本の <video> を交互に使い、終わり際をクロスフェードしてシームレスにループさせます。 */
const scenes = all('.scenes > *'), tracks = all('.tracks button'), play = one('#play');
const filmWrap = scenes[0];
const reelA = filmWrap.querySelector('video');
const reelB = reelA.cloneNode(false);
reelB.classList.remove('on');
reelB.removeAttribute('autoplay');
reelB.preload = 'auto';
filmWrap.appendChild(reelB);
const reels = [reelA, reelB];
let film = reelA;
const FADE = 1.4;
let fading = false;
reels.forEach(v => { v.muted = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.loop = true; });
let index = 0, timer, animate = !reduce.matches, cycling = false, visible = true, unavailable = false;

function crossfade() {
  if (fading || unavailable || !film.duration || reduce.matches) return;
  if (film.duration - film.currentTime > FADE) return;
  fading = true;
  const next = film === reelA ? reelB : reelA, prev = film;
  next.currentTime = 0;
  next.play().then(() => {
    next.classList.add('on'); prev.classList.remove('on');
    film = next;
    setTimeout(() => { prev.pause(); prev.currentTime = 0; fading = false; }, FADE * 1000 + 100);
  }).catch(() => { fading = false; });
}
reels.forEach(v => v.addEventListener('timeupdate', () => { if (v === film) crossfade(); }));

function playLabel() {
  if (!play) return;
  const ja = root.lang === 'ja';
  const movie = index === 0 && !cycling && !unavailable;
  const playing = movie ? animate && !film.paused : cycling;
  const title = movie
    ? (playing ? (ja ? '映像を一時停止' : 'Pause film') : (ja ? '映像を再生' : 'Play film'))
    : (playing ? (ja ? 'スライドを一時停止' : 'Pause slideshow') : (ja ? 'スライドを再生' : 'Play slideshow'));
  play.setAttribute('aria-pressed', String(playing));
  play.setAttribute('aria-label', title);
  play.title = title;
}
function syncPlayback() {
  clearTimeout(timer);
  const active = visible && !document.hidden;
  if (!unavailable) {
    if (active && index === 0 && (animate || cycling)) { if (film.paused) film.play().catch(playLabel); }
    else reels.forEach(v => v.pause());
  }
  if (cycling && active) timer = setTimeout(() => frame((index + 1) % scenes.length), index === 0 ? 10000 : 6000);
  playLabel();
}
function frame(n) {
  index = n;
  scenes.forEach((scene, i) => scene.classList.toggle('selected', i === n));
  tracks.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
  one('#current').textContent = String(n + 1).padStart(2, '0');
  syncPlayback();
}
function posterOnly() {
  if (unavailable) return;
  unavailable = true;
  const poster = new Image();
  poster.src = reelA.poster;
  poster.alt = '';
  poster.className = filmWrap.className;
  filmWrap.replaceWith(poster);
  scenes[0] = poster;
  playLabel();
}
reelA.addEventListener('error', posterOnly);
reels.forEach(v => { v.addEventListener('playing', playLabel); v.addEventListener('pause', playLabel); });
tracks.forEach((b, n) => b.onclick = () => { cycling = false; frame(n); });
play.onclick = () => {
  if (cycling) { cycling = false; animate = false; }
  else if (index === 0 && !unavailable) { animate = film.paused; }
  else { cycling = true; return frame((index + 1) % scenes.length); }
  syncPlayback();
};
reduce.addEventListener('change', () => { animate = !reduce.matches; cycling = false; syncPlayback(); });
document.addEventListener('visibilitychange', syncPlayback);
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; syncPlayback(); }).observe(hero);
}
syncPlayback();
/* オープニングは1回のセッションにつき1度だけ（2回目以降は短く） */
setTimeout(() => { try { sessionStorage.setItem('kasane-intro', '1'); } catch (e) {} }, 5200);

/* ---------- Reveal on scroll ---------- */
const reveals = all('[data-reveal]');
if ('IntersectionObserver' in window && !reduce.matches) {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, {rootMargin: '0px 0px -8% 0px', threshold: 0.12});
  reveals.forEach(el => io.observe(el));
} else reveals.forEach(el => el.classList.add('in'));

/* ---------- Craft steps ---------- */
const controls = all('.switch button'), steps = all('.steps p');
controls.forEach((button, i) => button.onclick = () => {
  controls.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
  steps.forEach((p, j) => p.hidden = j !== i);
});

/* ---------- Tour dialog ---------- */
one('#show-tour').onclick = () => tour.showModal();
one('#close-tour').onclick = () => tour.close();
tour.addEventListener('click', e => {
  if (e.target !== tour) return;
  const r = tour.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) tour.close();
});

if (root.lang === 'ja') applyLanguage('ja');
playLabel();
