// Both takes are in the same frame of the credited, vertically stacked comparison.
// Use a single decoding clock so the two sides stay aligned through seeks.
const $ = s => document.querySelector(s);
const film = $('.stage video'), canvas = $('canvas'), ctx = canvas.getContext('2d');
const wipe = $('#wipe'), seek = $('#seek'), play = $('#play'), sound = $('#sound');
const still = new Image();
const shots = [...document.querySelectorAll('.shots button')];
const icon = play.querySelector('path');
let raf = 0, touched = false;
function draw() {
  const img = film.readyState >= 2 ? film : still;
  if (img === still && !still.naturalWidth) return;
  const w = Math.round(canvas.width * wipe.value / 100);
  if (w) ctx.drawImage(img, 0,68,w,608,0,0,w,608);
  if (w<1080) ctx.drawImage(img,w,744,1080-w,608,w,0,1080-w,608);
}
function tick() {
  const frame = Math.min(239, Math.floor(film.currentTime * 24 + .001));
  if (!film.seeking) {
    draw();
    seek.value = frame;
    $('#timer').textContent = [Math.floor(frame/24),frame%24].map(n=>String(n).padStart(2,'0')).join(':');
    shots.forEach((s,i)=>s.setAttribute('aria-pressed',String(i===(frame<48?0:frame<96?1:frame<192?2:3))));
  }
  cancelAnimationFrame(raf);
  if (!film.paused) raf = requestAnimationFrame(tick);
}
function state() {
  play.title = film.paused ? 'Play comparison' : 'Pause comparison';
  play.setAttribute('aria-label',play.title);
  icon.setAttribute('d',film.paused?'M4 2v16l13-8z':'M4 3h4v14H4zM12 3h4v14h-4z');
  tick();
}
function jump(frame) {
  if (!touched) { film.preload = "auto"; film.load(); }
  touched = true;
  film.currentTime = frame/24;
  if (film.readyState < 2) $('#status').textContent = 'Loading film…';
}
function fail() { $('#status').textContent='Use the full video link to watch.'; }
film.onplaying = film.onpause = film.onended = state;
film.onseeked = film.onloadeddata = () => {$('#status').textContent='Drag the divider or pick a shot.'; tick()};
film.onerror = fail;
play.onclick = () => {
  if (!film.paused) {film.pause();return;}
  if (!touched || film.ended) jump(0);
  film.play().then(state).catch(fail);
};
sound.onclick = () => {
  film.muted = !film.muted;
  sound.classList.toggle('muted',film.muted);
  sound.title = film.muted?'Unmute sound':'Mute sound';
  sound.setAttribute('aria-label',sound.title);
};
seek.oninput = () => jump(+seek.value);
shots.forEach(s=>s.onclick=()=>{film.pause();jump(+s.dataset.frame)});
wipe.oninput = () => {
  $('.stage').style.setProperty('--pos',wipe.value+'%');
  draw();
};
still.onload = draw;
still.src = 'compare.jpg';
