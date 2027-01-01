/* games/picker.js — The room owner's "who is playing" list, used by every game. */
(function () {
  const G = window.NosGames;
  const h = G.h;

  /* names: people to offer; selected: names already playing; full: no seat left. */
  G.picker = function picker({ hint, names, me, selected, full, onToggle }) {
    return h('div', { class: 'games-card' },
      h('div', { class: 'games-card-title' }, 'Choose players'),
      h('div', { class: 'games-muted' }, hint),
      names.length
        ? h('div', { class: 'games-chips' }, names.map(name => {
            const on = selected.includes(name);
            return h('button', {
              type: 'button', class: 'games-chip games-pickable' + (on ? ' is-on' : ''), dir: 'auto',
              'aria-pressed': String(on), disabled: !on && !!full, onclick: () => onToggle(name)
            }, name === me ? `${name} (you)` : name);
          }))
        : h('div', { class: 'games-muted' }, 'Nobody else is online yet.'));
  };
})();
