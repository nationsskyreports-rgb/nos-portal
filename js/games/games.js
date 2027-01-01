/* games/games.js — The Games tab: lobby, open rooms, and the room you are in.
   The host's browser is the referee: it applies actions and sends the state. */
(function () {
  const G = window.NosGames;
  const h = G.h;
  const room = G.room;

  let me = null;
  let hosted = null;   // { id, type, state, secret } when I run a room
  let view = null;     // { id, type, state } the room on screen
  let notice = '';
  let clock = null;    // host only: closes a timed question

  const root = () => document.getElementById('tab-games');
  const online = () => Array.from(new Set(room.people().map(p => p.name).concat(me)));
  const isMine = () => hosted && view && hosted.id === view.id;

  // Some games close a turn by themselves after a while; the host's browser does it.
  function schedule() {
    clearTimeout(clock);
    const left = hosted && G.types[hosted.type].timeLeft?.(hosted);
    if (left !== null && left !== undefined && left !== false) {
      clock = setTimeout(() => applyAsHost(me, { type: 'timeout' }), left);
    }
  }

  function showState(state) {
    view.state = state;
    // Each browser counts down from what is left, so device clocks do not matter.
    view.deadline = state.remaining ? Date.now() + state.remaining : null;
  }

  function publish() {
    hosted.state.remaining = G.types[hosted.type].timeLeft?.(hosted) ?? null;
    showState(hosted.state);
    room.send({ kind: 'state', id: hosted.id, state: hosted.state });
    schedule();
    render();
  }

  function react(emoji) {
    G.reactions.show(me, emoji);
    room.send({ kind: 'react', id: view.id, from: me, emoji });
  }

  function applyAsHost(from, action) {
    if (G.types[hosted.type].apply(hosted, from, action, online())) publish();
  }

  function send(action) {
    if (isMine()) applyAsHost(me, action);
    else if (view) room.send({ kind: 'action', id: view.id, from: me, action });
  }

  function hostRoom(type) {
    const id = room.tabId + '-' + Date.now().toString(36);
    hosted = Object.assign({ id, type }, G.types[type].create(me));
    view = { id, type, state: hosted.state };
    notice = '';
    room.announce({ name: me, room: { id, type } });
    render();
  }

  function joinRoom(id, type) {
    view = { id, type, state: null };
    notice = '';
    send({ type: 'hello' });
    render();
  }

  function leaveRoom() {
    if (isMine()) {
      room.send({ kind: 'closed', id: hosted.id });
      clearTimeout(clock);
      hosted = null;
      room.announce({ name: me, room: null });
    } else {
      send({ type: 'bye' });
    }
    view = null;
    render();
  }

  function roomClosed() {
    view = null;
    notice = 'The host closed the room.';
    render();
  }

  const handlers = {
    onStatus() {
      // After a reconnect, ask the host for the current state again.
      if (room.ready && view && !isMine()) send({ type: 'hello' });
      render();
    },
    onPeople() {
      G.notice.update(openRooms().filter(p => p.name !== me), onGamesTab());
      if (hosted) applyAsHost(me, { type: 'presence' });
      if (view && !isMine() && view.state && !room.people().some(p => p.room && p.room.id === view.id)) roomClosed();
      else render();
    },
    onMessage(message) {
      if (message.kind === 'react') {
        if (view && message.id === view.id) G.reactions.show(message.from, message.emoji);
      } else if (message.kind === 'action') {
        // Remote players can never act as the host.
        if (hosted && message.id === hosted.id && message.from !== hosted.state.host) {
          applyAsHost(message.from, message.action);
        }
      } else if (view && !isMine() && message.id === view.id) {
        if (message.kind === 'closed') roomClosed();
        else { showState(message.state); render(); }
      }
    }
  };

  // Rooms other people are hosting right now.
  const openRooms = () => room.people().filter(p => p.room && p.key !== room.tabId && G.types[p.room.type]);
  const onGamesTab = () => !!root()?.classList.contains('active');

  function lobby() {
    const open = openRooms();
    return [
      notice ? h('div', { class: 'games-status' }, notice) : null,
      h('div', { class: 'section-label' }, 'Open rooms'),
      open.length
        ? open.map(p => h('div', { class: 'games-card games-room' },
            h('i', { class: 'fas ' + G.types[p.room.type].icon }),
            h('div', null,
              h('b', null, G.types[p.room.type].title),
              h('span', { dir: 'auto' }, 'Hosted by ' + p.name)),
            G.button('Join', () => joinRoom(p.room.id, p.room.type))))
        : h('div', { class: 'games-card games-muted' }, 'No open rooms yet. Start one below.'),
      h('div', { class: 'section-label' }, 'Start a game'),
      h('div', { class: 'games-grid' }, Object.entries(G.types).map(([type, game]) =>
        h('button', { type: 'button', class: 'games-card games-pick', disabled: !room.ready, onclick: () => hostRoom(type) },
          h('i', { class: 'fas ' + game.icon }),
          h('b', null, game.title),
          h('span', null, game.hint))))
    ];
  }

  function roomScreen() {
    const game = G.types[view.type];
    return [
      h('div', { class: 'games-head' },
        h('div', null,
          h('b', null, game.title),
          view.state ? h('span', { dir: 'auto' }, 'Hosted by ' + view.state.host) : null),
        G.button(isMine() ? 'Close room' : 'Leave', leaveRoom, { class: 'action-btn games-btn c-danger' })),
      view.state
        ? game.render({
            state: view.state, me, isHost: !!isMine(), room: isMine() ? hosted : null,
            roomId: view.id, deadline: view.deadline, online: online(), send, render
          })
        : h('div', { class: 'games-status' }, 'Joining...'),
      view.state ? G.reactions.bar(react) : null
    ];
  }

  function render() {
    const container = root();
    if (!container || !me) return;

    // Keep the cursor where it is while the screen is redrawn.
    const active = document.activeElement;
    const key = active && container.contains(active) ? active.getAttribute('data-key') : null;
    const cursor = key ? [active.selectionStart, active.selectionEnd] : null;

    const children = [
      room.ready ? null : h('div', { class: 'games-status' }, 'Connecting...'),
      view ? roomScreen() : lobby()
    ].flat(Infinity).filter(Boolean);
    container.replaceChildren(h('div', { class: 'games-wrap' }, children));

    if (key) {
      const next = container.querySelector(`[data-key="${key}"]`);
      if (next) {
        next.focus({ preventScroll: true });
        // Selects and radios have no text cursor to restore.
        if (typeof cursor[0] === 'number') next.setSelectionRange(cursor[0], cursor[1]);
      }
    }
  }

  // Called once the dashboard is up, so room notices reach people on any tab.
  G.start = function start() {
    if (!sessionAgent) return;
    me = sessionAgent;
    if (!room.connected) {
      room.announce({ name: me, room: null });
      room.connect(handlers);
    }
  };

  G.open = function open() {
    G.start();
    G.notice.dismissAll();
    render();
  };

  G.close = function close() {
    if (hosted) room.send({ kind: 'closed', id: hosted.id });
    else if (view) send({ type: 'bye' });
    room.disconnect();
    G.notice.reset();
    G.reactions.stop();
    clearTimeout(clock);
    me = hosted = view = null;
    notice = '';
    const container = root();
    if (container) container.replaceChildren();
  };
})();
