/* games/dom.js — Tiny element builder. Text is always added as text, never as HTML. */
(function () {
  const G = window.NosGames = window.NosGames || { types: {} };

  G.h = function h(tag, props, ...children) {
    const el = document.createElement(tag);
    Object.entries(props || {}).forEach(([key, value]) => {
      if (value === null || value === undefined) return;
      if (key === 'class') el.className = value;
      else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
      else if (key in el) el[key] = value;
      else el.setAttribute(key, value);
    });
    children.flat().forEach(child => {
      if (child !== null && child !== undefined && child !== false) el.append(child);
    });
    return el;
  };

  G.button = function button(label, onclick, extra) {
    return G.h('button', Object.assign({ type: 'button', class: 'action-btn games-btn', onclick }, extra), label);
  };
})();
