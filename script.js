'use strict';
const one = (s) => document.querySelector(s);
const all = (s) => Array.from(document.querySelectorAll(s));
const mast = one('#mast');
const tour = one('#tour');
function menu(open) {
  mast.classList.toggle('open', open);
  one('#menu').setAttribute('aria-expanded', String(open));
}
function onScroll() { mast.classList.toggle('dark', window.scrollY > 45); }
window.addEventListener('scroll', onScroll, {passive:true});
onScroll();
one('#menu').onclick = () => menu(!mast.classList.contains('open'));
document.addEventListener('click', e => {
  if (!e.target.closest('#mast') || e.target.closest('#mast a')) menu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && mast.classList.contains('open')) {
    menu(false);
    one('#menu').focus();
  }
});
window.matchMedia('(max-width:1060px)').addEventListener('change',()=>menu(false));

// The English text lives in the HTML. Keep copies so switching back preserves emphasis.
const translations = all('[data-ja]').map(el=>[el,el.innerHTML]);
const labels = all('[data-label-ja]').map(el=>[el,el.getAttribute('aria-label')]);
const images = all('[data-alt-ja]').map(el=>[el,el.alt]);
const enTitle = document.title;
function language(lang) {
  const ja = lang === 'ja';
  document.documentElement.lang = lang;
  document.title = ja ? 'かさね酒造｜新潟の山あいの酒蔵' : enTitle;
  for (const [el,html] of translations) {
    if (ja) el.textContent = el.dataset.ja;
    else el.innerHTML = html;
  }
  labels.forEach(([el,en])=>el.setAttribute('aria-label', ja ? el.dataset.labelJa : en));
  images.forEach(([el,en])=>el.alt = ja ? el.dataset.altJa : en);
  all('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));
  playLabel();
}
all('[data-lang]').forEach(b=>b.onclick=()=>language(b.dataset.lang));

// Play the rice field until a visitor selects a photograph.
// On the stills, the same button starts a tour of all three scenes.
const scenes=all('.scenes > *'), tracks=all('.tracks button'), play=one('#play');
const film=scenes[0], reduce=matchMedia('(prefers-reduced-motion: reduce)');
let index=0, timer, animate=!reduce.matches, cycling=false, visible=true, unavailable=false;
film.muted=true;
function playLabel() {
  const ja=document.documentElement.lang==='ja';
  const movie=index===0 && !cycling && !unavailable;
  const playing=movie ? animate && !film.paused : cycling;
  const title=movie
    ? (playing ? (ja?'映像を一時停止':'Pause film') : (ja?'映像を再生':'Play film'))
    : (playing ? (ja?'スライドを一時停止':'Pause slideshow') : (ja?'スライドを再生':'Play slideshow'));
  play.setAttribute('aria-pressed',String(playing));
  play.setAttribute('aria-label',title);
  play.title=title;
}
function syncPlayback() {
  clearTimeout(timer);
  const active=visible && !document.hidden;
  if (active && index===0 && !unavailable && (animate || cycling)) {
    if(film.paused) film.play().catch(playLabel);
  } else film.pause();
  if (cycling && active) timer=setTimeout(()=>frame((index+1)%scenes.length),index===0 ? 10000 : 6000);
  playLabel();
}
function frame(n) {
  index=n;
  scenes.forEach((scene,i)=>scene.classList.toggle('selected',i===n));
  tracks.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
  one('#current').textContent=String(n+1).padStart(2,'0');
  syncPlayback();
}
function posterOnly() {
  if (unavailable) return;
  unavailable=true;
  const poster=new Image();
  poster.src=film.poster;
  poster.alt='';
  poster.className=film.className;
  film.replaceWith(poster);
  scenes[0]=poster;
  playLabel();
}
film.addEventListener('error',posterOnly);
if(film.error) posterOnly();
film.addEventListener('playing',playLabel);
film.addEventListener('pause',playLabel);
tracks.forEach((b,n)=>b.onclick=()=>{
  cycling=false;
  frame(n);
});
play.onclick=()=>{
  if (cycling) {
    cycling=false;
    animate=false;
  } else if (index===0 && !unavailable) {
    animate=film.paused;
  } else {
    cycling=true;
    return frame((index+1)%scenes.length);
  }
  syncPlayback();
};
reduce.addEventListener('change',()=>{
  animate=!reduce.matches;
  cycling=false;
  syncPlayback();
});
document.addEventListener('visibilitychange',syncPlayback);
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    syncPlayback();
  }).observe(one('.hero'));
}
syncPlayback();

const controls=all('.switch button'), steps=all('.steps p');
controls.forEach((button,index)=>button.onclick=()=>{
  controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  steps.forEach((p,i)=>p.hidden=i!==index);
});
one('#show-tour').onclick=()=>tour.showModal();
one('#close-tour').onclick=()=>tour.close();
tour.addEventListener('click',e=>{
  if(e.target!==tour) return;
  const r=tour.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)tour.close();
});
playLabel();
