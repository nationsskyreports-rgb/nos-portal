/* games/live.js — The parts of a room that move by themselves: countdown and reactions. */
(function () {
  const G = window.NosGames;
  const h = G.h;
  const REACTIONS = ['👏', '😂', '🔥', '😮', '❤️', '😢'];
  const GAP_MS = 700;          // one reaction per person in this time
  const lastFrom = new Map();

  let ticker = null;

  function tick() {
    document.querySelectorAll('#tab-games .games-timer').forEach(paint);
  }

  function paint(timer) {
    const left = Math.max(0, Number(timer.dataset.deadline) - Date.now());
    timer.querySelector('b').textContent = Math.ceil(left / 1000) + 's';
    timer.querySelector('i').style.width = Math.min(100, left / Number(timer.dataset.total) * 100) + '%';
    timer.classList.toggle('is-low', left <= 5000);
  }

  G.timer = function timer(deadline, seconds) {
    const el = h('div', { class: 'games-timer', 'data-deadline': deadline, 'data-total': seconds * 1000 },
      h('div', null, h('i', null)), h('b', null));
    paint(el);
    if (!ticker) ticker = setInterval(tick, 250);
    return el;
  };

  /* Floats an emoji with the sender's name over the screen for a moment. */
  function show(name, emoji) {
    if (!REACTIONS.includes(emoji)) return;
    const now = Date.now();
    if (now - (lastFrom.get(name) || 0) < GAP_MS) return;
    lastFrom.set(name, now);
    if (document.querySelectorAll('.games-float').length >= 20) return;
    const el = h('div', { class: 'games-float', style: `left:${10 + Math.random() * 70}%` },
      h('b', null, emoji), h('span', { dir: 'auto' }, String(name)));
    document.body.append(el);
    setTimeout(() => el.remove(), 2500);
  }

  G.reactions = {
    show,
    bar(onPick) {
      return h('div', { class: 'games-reactions' }, REACTIONS.map(emoji =>
        h('button', { type: 'button', 'aria-label': 'React ' + emoji, onclick: () => onPick(emoji) }, emoji)));
    },
    stop() {
      clearInterval(ticker);
      ticker = null;
      lastFrom.clear();
      document.querySelectorAll('.games-float').forEach(el => el.remove());
    }
  };
})();
