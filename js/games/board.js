/* games/board.js — XO and Connect 4: two players, everyone else watches. */
(function () {
  const G = window.NosGames;
  const h = G.h;

  function findLine(cells, w, rows, need, index) {
    const player = cells[index];
    const x = index % w;
    const y = Math.floor(index / w);
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const line = [index];
      for (const sign of [1, -1]) {
        let cx = x + dx * sign;
        let cy = y + dy * sign;
        while (cx >= 0 && cx < w && cy >= 0 && cy < rows && cells[cy * w + cx] === player) {
          line.push(cy * w + cx);
          cx += dx * sign;
          cy += dy * sign;
        }
      }
      if (line.length >= need) return line;
    }
    return null;
  }

  // A game with moves on the board and no result yet.
  const inProgress = s => s.winner === null && s.cells.some(cell => cell !== null);
  // Someone in a seat has gone offline.
  const someoneAway = (s, online) => s.seats.some(name => name && !online.includes(name));

  /* sizes: [{ id, label, w, rows, need }], the first one is the default. */
  function boardGame({ title, hint, icon, kind, sizes, gravity, marks }) {
    const sizeOf = s => sizes.find(size => size.id === s.size) || sizes[0];

    function reset(s) {
      s.cells = Array(sizeOf(s).w * sizeOf(s).rows).fill(null);
      s.turn = s.starter;
      s.winner = null;
      s.line = [];
      s.last = null;
    }

    function create(host) {
      // chosen: the owner picked the players, so seats are no longer first come.
      const state = { host, seats: [host, null], starter: 0, chosen: false, size: sizes[0].id, wins: {}, draws: 0 };
      reset(state);
      return { state, secret: null };
    }

    function apply(room, from, action, online) {
      const s = room.state;
      switch (action.type) {
        case 'hello':
        case 'presence':
          return true;
        case 'bye': {
          const seat = s.seats.indexOf(from);
          if (seat < 0 || from === s.host) return false;
          s.seats[seat] = null;
          reset(s);
          return true;
        }
        case 'sit':
          if (s.chosen || s.seats.includes(from) || from === s.host) return false;
          if (s.seats[1] && online.includes(s.seats[1])) return false;
          s.seats[1] = from;
          reset(s);
          return true;
        case 'pick': {
          if (from !== s.host || (inProgress(s) && !someoneAway(s, online))) return false;
          const seat = s.seats.indexOf(action.name);
          if (seat >= 0) {
            s.seats[seat] = null;
          } else {
            const free = s.seats.indexOf(null);
            if (free < 0) return false;
            s.seats[free] = action.name;
          }
          s.chosen = true;
          reset(s);
          return true;
        }
        case 'size':
          if (from !== s.host || inProgress(s) || !sizes.some(size => size.id === action.size)) return false;
          s.size = action.size;
          reset(s);
          return true;
        case 'move': {
          if (s.winner !== null || !s.seats[0] || !s.seats[1] || s.seats[s.turn] !== from) return false;
          const { w, rows, need } = sizeOf(s);
          let index = action.cell;
          if (!Number.isInteger(index) || index < 0) return false;
          if (gravity) {
            if (index >= w) return false;
            let row = rows - 1;
            while (row >= 0 && s.cells[row * w + action.cell] !== null) row -= 1;
            if (row < 0) return false;
            index = row * w + action.cell;
          } else if (index >= w * rows || s.cells[index] !== null) {
            return false;
          }
          s.cells[index] = s.turn;
          s.last = index;
          const line = findLine(s.cells, w, rows, need, index);
          if (line) {
            s.winner = s.turn;
            s.line = line;
            s.wins[from] = (s.wins[from] || 0) + 1;
          } else if (s.cells.every(cell => cell !== null)) {
            s.winner = 'draw';
            s.draws += 1;
          } else {
            s.turn = 1 - s.turn;
          }
          return true;
        }
        case 'again':
          if (s.winner === null || !s.seats.includes(from)) return false;
          s.starter = 1 - s.starter;
          reset(s);
          return true;
        default:
          return false;
      }
    }

    function score(s) {
      const names = Array.from(new Set(s.seats.filter(Boolean).concat(Object.keys(s.wins))));
      if (!Object.keys(s.wins).length && !s.draws) return null;
      return h('div', { class: 'games-series' },
        names.map(name => h('span', { dir: 'auto' }, `${name}: `, h('b', null, String(s.wins[name] || 0)))),
        s.draws ? h('span', null, 'Draws: ', h('b', null, String(s.draws))) : null);
    }

    function render(ctx) {
      const { state: s, me, isHost, online } = ctx;
      const { w } = sizeOf(s);
      const seat = s.seats.indexOf(me);
      const full = !!(s.seats[0] && s.seats[1]);
      const away = someoneAway(s, online);
      const myTurn = full && s.winner === null && seat === s.turn;

      let status;
      if (away) status = `${s.seats.find(name => name && !online.includes(name))} left the game.`;
      else if (!full && s.chosen) status = isHost ? 'Pick two players.' : 'Waiting for the host to pick players.';
      else if (!full) status = isHost ? 'Waiting for a teammate to sit down...' : 'A seat is free.';
      else if (s.winner === 'draw') status = 'Draw.';
      else if (s.winner !== null) status = s.winner === seat ? 'You win!' : `${s.seats[s.winner]} wins!`;
      else if (myTurn) status = 'Your turn';
      else status = `${s.seats[s.turn]}'s turn`;

      const cells = s.cells.map((value, i) => h('button', {
        type: 'button',
        class: 'games-cell' + (value === null ? '' : ' p' + value) +
          (s.line.includes(i) ? ' is-win' : '') + (s.last === i ? ' is-last' : ''),
        disabled: !myTurn || (!gravity && value !== null),
        'aria-label': `Row ${Math.floor(i / w) + 1}, column ${i % w + 1}${value === null ? '' : ', ' + s.seats[value]}`,
        onclick: () => ctx.send({ type: 'move', cell: gravity ? i % w : i })
      }, value === null ? '' : marks[value]));

      const sizePicker = isHost && sizes.length > 1 && !inProgress(s)
        ? h('div', { class: 'games-chips games-center-row' }, sizes.map(size => h('button', {
            type: 'button', class: 'games-chip games-pickable' + (s.size === size.id ? ' is-on' : ''),
            'aria-pressed': String(s.size === size.id), onclick: () => ctx.send({ type: 'size', size: size.id })
          }, size.label)))
        : null;

      return [
        h('div', { class: 'games-versus' }, [0, 1].map(n =>
          h('div', { class: 'games-player p' + n + (full && s.winner === null && s.turn === n ? ' is-turn' : '') },
            h('i', null, marks[n] || ''),
            h('span', { dir: 'auto' }, s.seats[n] || 'Empty seat')))),
        score(s),
        h('div', { class: 'games-status' + (s.winner !== null ? ' games-winner' : ''), dir: 'auto' }, status),
        isHost && (!inProgress(s) || away)
          ? G.picker({
              hint: 'Pick two players. Everyone else watches.',
              names: Array.from(new Set(online.concat(s.seats.filter(Boolean)))).sort(),
              me, selected: s.seats.filter(Boolean), full,
              onToggle: name => ctx.send({ type: 'pick', name })
            })
          : null,
        sizePicker,
        (!full || away) && !isHost && !s.chosen && seat < 0
          ? G.button(`Play against ${s.host}`, () => ctx.send({ type: 'sit' }), { class: 'action-btn games-btn games-btn-main' })
          : null,
        h('div', {
          class: `games-board games-board-${kind}` + (w > 3 && !gravity ? ' is-big' : ''),
          style: `grid-template-columns:repeat(${w},1fr)`
        }, cells),
        s.winner !== null && seat >= 0
          ? G.button('Play again', () => ctx.send({ type: 'again' }), { class: 'action-btn games-btn games-btn-main' })
          : null,
        seat < 0 && (full || s.chosen) ? h('div', { class: 'games-muted games-center' }, 'You are watching.') : null
      ];
    }

    return { title, hint, icon, create, apply, render };
  }

  G.types.xo = boardGame({
    title: 'XO', hint: '3×3 or 5×5, with a running score.', icon: 'fa-hashtag', kind: 'xo',
    sizes: [
      { id: 3, label: '3 × 3', w: 3, rows: 3, need: 3 },
      { id: 5, label: '5 × 5 (4 in a row)', w: 5, rows: 5, need: 4 }
    ],
    gravity: false, marks: ['X', 'O']
  });
  G.types.connect4 = boardGame({
    title: 'Connect 4', hint: 'Line up four discs, with a running score.', icon: 'fa-circle-dot', kind: 'c4',
    sizes: [{ id: 7, label: '7 × 6', w: 7, rows: 6, need: 4 }],
    gravity: true, marks: ['', '']
  });
})();
