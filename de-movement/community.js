(() => {
  const $ = id => document.getElementById(id);
  const duration = $('duration'), clock = $('clock'), start = $('start'), pause = $('pause'), status = $('timer-status');
  const valid = new Set([1,3,5,6,8,10]);
  let remaining = 300000, endsAt = null, interval = null, paused = false;
  function display() {
    const seconds = Math.ceil(remaining / 1000);
    clock.textContent = String(Math.floor(seconds / 60)).padStart(2,'0') + ':' + String(seconds % 60).padStart(2,'0');
    start.disabled = endsAt !== null;
    pause.disabled = endsAt === null;
    start.textContent = paused ? 'Resume' : 'Start';
  }
  function stop() { clearInterval(interval); interval = null; endsAt = null; }
  function setDuration(message) { stop(); paused = false; remaining = Number(duration.value) * 60000; display(); status.textContent = message; }
  function tick() {
    if (endsAt === null) return;
    remaining = Math.max(0, endsAt - performance.now());
    if (!remaining) { stop(); paused = false; status.textContent = 'Time’s up.'; }
    display();
  }
  start.addEventListener('click', () => {
    if (endsAt !== null) return;
    if (!remaining) remaining = Number(duration.value) * 60000;
    endsAt = performance.now() + remaining;
    status.textContent = paused ? 'Timer resumed.' : 'Timer started.';
    paused = false; display(); interval = setInterval(tick, 200);
  });
  pause.addEventListener('click', () => {
    tick();
    if (endsAt === null) return;
    stop(); paused = true; display(); status.textContent = 'Timer paused.';
  });
  $('reset').addEventListener('click', () => setDuration('Timer reset.'));
  duration.addEventListener('change', () => setDuration('Timer set. Press Start when ready.'));
  for (const button of document.querySelectorAll('[data-minutes]')) {
    button.addEventListener('click', () => {
      const minutes = Number(button.dataset.minutes);
      if (!valid.has(minutes)) return;
      duration.value = String(minutes);
      setDuration(minutes + '-minute timer set. Press Start when ready.');
      $('workout-timer').focus();
    });
  }
  document.addEventListener('visibilitychange', tick);
})();
