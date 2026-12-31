/* games/notice.js — Tells people who are elsewhere in the portal that a room opened.
   Uses the portal's own toast. */
(function () {
  const G = window.NosGames;
  const SHOW_MS = 15000;
  const seen = new Set();      // room ids already announced
  const toasts = new Map();    // room id -> toast on screen

  function drop(id) {
    dismissToast(toasts.get(id));
    toasts.delete(id);
  }

  function goToGames() {
    switchTab('tab-games', document.querySelector('.tab-btn[onclick*="tab-games"]'), 8);
  }

  function show(person) {
    // Names arrive over the network and showToast renders HTML, so escape them.
    const safeName = G.h('span', null, person.name).innerHTML;
    // A hidden browser tab keeps the notice until the person comes back.
    const toast = showToast('🎮', 'Team game',
      `${safeName} opened a ${G.types[person.room.type].title} room. Tap to open Games.`,
      'info', document.hidden ? 0 : SHOW_MS);
    if (!toast) return;
    toast.style.cursor = 'pointer';
    toast.addEventListener('click', event => {
      if (!event.target.closest('.nos-toast-close')) goToGames();
    });
    toasts.set(person.room.id, toast);
  }

  G.notice = {
    update(rooms, onGamesTab) {
      const open = new Set(rooms.map(person => person.room.id));
      Array.from(toasts.keys()).filter(id => !open.has(id)).forEach(drop);
      rooms.forEach(person => {
        if (seen.has(person.room.id)) return;
        seen.add(person.room.id);
        if (!onGamesTab) show(person);
      });
    },
    dismissAll() {
      Array.from(toasts.keys()).forEach(drop);
    },
    reset() {
      this.dismissAll();
      seen.clear();
    }
  };
})();
