/* games/quiz.js — Live quiz. The host prepares the questions and runs the room.
   Correct answers stay in the host's browser until the question is closed. */
(function () {
  const G = window.NosGames;
  const h = G.h;
  const STORE = 'nos-quiz-questions';
  const LETTERS = ['A', 'B', 'C', 'D'];
  const TIMES = [[10, '10 seconds'], [20, '20 seconds'], [30, '30 seconds'], [60, '60 seconds'], [0, 'No limit']];
  const MODES = [['fastest', 'Fastest correct only: 1 point'], ['all', 'Every correct answer: 3, 2, then 1']];
  const MEDALS = ['🥇', '🥈', '🥉'];

  const emptyDraft = () => ({ text: '', options: ['', '', '', ''], correct: 0 });
  let draft = emptyDraft();
  let draftError = '';
  let sourceNote = '';
  let pick = { category: 'all', count: 10 };
  const myChoices = {};

  function loadQuestions() {
    try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { return []; }
  }
  function saveQuestions(list) {
    try { localStorage.setItem(STORE, JSON.stringify(list)); } catch (e) {}
  }

  // Nobody picked means everyone who joins plays.
  const canPlay = (s, name) => !s.picked.length || s.picked.includes(name);

  /* ── Rules (run on the host only) ── */
  function showQuestion(room, index) {
    const s = room.state;
    const q = room.secret.questions[index];
    s.phase = 'question';
    s.index = index;
    s.question = { text: q.text, options: q.options };
    s.answered = [];
    s.correct = null;
    s.fastest = null;
    s.counts = null;
    s.gains = {};
    room.secret.choices = {};
    room.secret.right = [];
    room.secret.deadline = s.settings.seconds ? Date.now() + s.settings.seconds * 1000 : null;
  }

  function reveal(room) {
    const s = room.state;
    const { choices, right } = room.secret;
    s.phase = 'reveal';
    s.correct = room.secret.questions[s.index].correct;
    s.fastest = right[0] || null;
    s.counts = s.question.options.map((_, i) => Object.values(choices).filter(c => c === i).length);
    s.gains = {};
    (s.settings.mode === 'all' ? right : right.slice(0, 1)).forEach((name, place) => {
      const points = s.settings.mode === 'all' ? Math.max(1, 3 - place) : 1;
      s.gains[name] = points;
      s.scores[name] = (s.scores[name] || 0) + points;
    });
    room.secret.deadline = null;
  }

  function revealIfAllAnswered(room, online) {
    const s = room.state;
    if (s.phase !== 'question') return false;
    const playing = s.players.filter(name => online.includes(name) && canPlay(s, name));
    if (!playing.length || !playing.every(name => s.answered.includes(name))) return false;
    reveal(room);
    return true;
  }

  function create(host) {
    return {
      state: {
        host, phase: 'lobby', round: 0, index: 0, total: 0, question: null,
        players: [], picked: [], answered: [], correct: null, fastest: null, counts: null,
        gains: {}, scores: {}, settings: { seconds: 20, mode: 'fastest' }, remaining: null
      },
      secret: { questions: loadQuestions(), choices: {}, right: [], deadline: null }
    };
  }

  /* Milliseconds until the open question closes by itself, or null. */
  function timeLeft(room) {
    if (room.state.phase !== 'question' || !room.secret.deadline) return null;
    return Math.max(0, room.secret.deadline - Date.now());
  }

  function apply(room, from, action, online) {
    const s = room.state;
    const isHost = from === s.host;
    switch (action.type) {
      case 'hello':
        if (isHost) return false;
        if (!s.players.includes(from)) s.players.push(from);
        if (!(from in s.scores)) s.scores[from] = 0;
        return true;
      case 'bye':
        s.players = s.players.filter(name => name !== from);
        revealIfAllAnswered(room, online);
        return true;
      case 'presence':
        return revealIfAllAnswered(room, online);
      case 'pick':
        if (!isHost || s.phase !== 'lobby' || action.name === s.host) return false;
        s.picked = s.picked.includes(action.name)
          ? s.picked.filter(name => name !== action.name)
          : s.picked.concat(action.name);
        return true;
      case 'settings': {
        if (!isHost || s.phase !== 'lobby') return false;
        const next = Object.assign({}, s.settings, action.settings);
        if (!TIMES.some(([v]) => v === next.seconds) || !MODES.some(([v]) => v === next.mode)) return false;
        s.settings = next;
        return true;
      }
      case 'start':
        if (!isHost || s.phase !== 'lobby' || !room.secret.questions.length) return false;
        s.total = room.secret.questions.length;
        showQuestion(room, 0);
        return true;
      case 'answer':
        if (isHost || s.phase !== 'question' || action.index !== s.index) return false;
        if (!s.players.includes(from) || !canPlay(s, from) || s.answered.includes(from)) return false;
        // A late answer closes the question instead (a hidden host tab can delay the timer).
        if (room.secret.deadline && Date.now() > room.secret.deadline + 1000) { reveal(room); return true; }
        s.answered.push(from);
        room.secret.choices[from] = action.choice;
        if (action.choice === room.secret.questions[s.index].correct) room.secret.right.push(from);
        revealIfAllAnswered(room, online);
        return true;
      case 'timeout':
      case 'reveal':
        if (!isHost || s.phase !== 'question') return false;
        reveal(room);
        return true;
      case 'next':
        if (!isHost || s.phase !== 'reveal') return false;
        if (s.index + 1 < s.total) showQuestion(room, s.index + 1);
        else s.phase = 'end';
        return true;
      case 'again':
        if (!isHost || s.phase !== 'end') return false;
        s.phase = 'lobby';
        s.round += 1;
        Object.keys(s.scores).forEach(name => { s.scores[name] = 0; });
        return true;
      default:
        return false;
    }
  }

  /* ── Views ── */
  const ranking = s => Object.entries(s.scores)
    .filter(([name]) => canPlay(s, name))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  function scoreboard(s, me) {
    const rows = ranking(s);
    if (!rows.length) return null;
    return h('div', { class: 'games-card' },
      h('div', { class: 'games-card-title' }, 'Scores'),
      rows.map(([name, points]) => h('div', { class: 'games-score' + (name === me ? ' is-me' : '') },
        h('span', { dir: 'auto' }, name),
        h('span', null,
          s.phase === 'reveal' && s.gains[name] ? h('em', null, `+${s.gains[name]} `) : null,
          h('b', null, String(points))))));
  }

  function joined(s) {
    const players = s.players.filter(name => canPlay(s, name));
    return h('div', { class: 'games-card' },
      h('div', { class: 'games-card-title' }, `Players joined (${players.length})`),
      players.length
        ? h('div', { class: 'games-chips' }, players.map(name => h('span', { class: 'games-chip', dir: 'auto' }, name)))
        : h('div', { class: 'games-muted' }, 'Waiting for teammates to join...'));
  }

  function select(label, key, value, choices, onchange) {
    const field = h('select', { class: 'form-input', 'data-key': key, onchange: e => onchange(e.target.value) },
      choices.map(([v, text]) => h('option', { value: String(v) }, text)));
    field.value = String(value);
    return h('label', { class: 'games-field' }, h('span', null, label), field);
  }

  function settingsCard(ctx) {
    const { settings } = ctx.state;
    const set = change => ctx.send({ type: 'settings', settings: change });
    return h('div', { class: 'games-card' },
      h('div', { class: 'games-card-title' }, 'Game settings'),
      h('div', { class: 'games-fields' },
        select('Time per question', 'q-time', settings.seconds, TIMES, v => set({ seconds: Number(v) })),
        select('Scoring', 'q-mode', settings.mode, MODES, v => set({ mode: v }))));
  }

  function editor(ctx) {
    const list = ctx.room.secret.questions;

    function addQuestion() {
      const text = draft.text.trim();
      const filled = draft.options
        .map((value, i) => ({ value: value.trim(), isCorrect: i === draft.correct }))
        .filter(option => option.value);
      const correct = filled.findIndex(option => option.isCorrect);
      if (!text) draftError = 'Write the question first.';
      else if (filled.length < 2) draftError = 'Add at least two answers.';
      else if (correct < 0) draftError = 'Mark one of the filled answers as correct.';
      else {
        list.push({ text, options: filled.map(option => option.value), correct });
        saveQuestions(list);
        draft = emptyDraft();
        draftError = '';
      }
      ctx.render();
    }

    // Replaces the last random set; typed and imported questions stay.
    async function pickRandom() {
      try {
        const data = await G.bank.load();
        const own = list.filter(q => !q.bank);
        const picked = G.bank.random(data, pick.count, pick.category, list.map(q => q.text));
        list.splice(0, list.length, ...own, ...picked);
        saveQuestions(list);
        sourceNote = `${picked.length} random questions ready.`;
      } catch (e) {
        sourceNote = 'Could not load the questions. Check your internet and try again.';
      }
      ctx.render();
    }

    async function importFile(event) {
      const file = event.target.files[0];
      if (!file) return;
      const { questions, skipped } = G.bank.parse(await file.text());
      list.push(...questions);
      saveQuestions(list);
      sourceNote = `${questions.length} questions imported.` +
        (skipped ? ` ${skipped} skipped: each needs 2 to 4 answers and one marked with *.` : '');
      ctx.render();
    }

    const categories = [['all', 'All categories']].concat(Object.entries(G.bank.categories));

    return [
      h('div', { class: 'games-card' },
        h('div', { class: 'games-card-title' }, 'Ready-made Arabic questions'),
        h('div', { class: 'games-fields' },
          select('Category', 'q-category', pick.category, categories, v => { pick.category = v; }),
          select('How many', 'q-count', pick.count, [[5, '5'], [10, '10'], [15, '15'], [20, '20']], v => { pick.count = Number(v); })),
        h('div', { class: 'games-sources' },
          G.button('Get random questions', pickRandom),
          h('label', { class: 'action-btn games-btn' }, 'Import from a file',
            h('input', { type: 'file', class: 'games-file', accept: '.txt,text/plain', onchange: importFile }))),
        sourceNote ? h('div', { class: 'games-muted' }, sourceNote) : null),
      G.button(`Start quiz (${list.length} questions)`, () => ctx.send({ type: 'start' }),
        { class: 'action-btn games-btn games-btn-main', disabled: !list.length }),
      h('div', { class: 'games-card' },
        h('div', { class: 'games-card-title' }, `Your questions (${list.length})`),
        list.map((q, i) => h('div', { class: 'games-question-row' },
          h('div', { class: 'games-question-text', dir: 'auto' },
            h('b', null, q.text),
            h('span', null, q.options[q.correct])),
          G.button('Remove', () => { list.splice(i, 1); saveQuestions(list); ctx.render(); },
            { class: 'action-btn games-btn c-danger' }))),
        list.length
          ? G.button('Remove all', () => { list.splice(0, list.length); saveQuestions(list); sourceNote = ''; ctx.render(); },
              { class: 'action-btn games-btn c-danger' })
          : null),
      h('div', { class: 'games-card' },
        h('div', { class: 'games-card-title' }, 'Write your own'),
        h('textarea', {
          class: 'form-input', rows: 2, placeholder: 'Question', dir: 'auto', value: draft.text,
          'data-key': 'q-text', oninput: e => { draft.text = e.target.value; }
        }),
        draft.options.map((value, i) => h('div', { class: 'games-option-row' },
          h('input', {
            type: 'radio', name: 'games-correct', checked: draft.correct === i, title: 'Correct answer',
            onchange: () => { draft.correct = i; }
          }),
          h('input', {
            class: 'form-input', placeholder: `Answer ${i + 1}${i > 1 ? ' (optional)' : ''}`, dir: 'auto', value,
            'data-key': 'q-option-' + i, oninput: e => { draft.options[i] = e.target.value; }
          }))),
        h('div', { class: 'games-muted' }, 'Tick the circle next to the correct answer.'),
        draftError ? h('div', { class: 'games-error' }, draftError) : null,
        G.button('Add question', addQuestion))
    ];
  }

  function questionView(ctx) {
    const { state: s, me, isHost } = ctx;
    const key = `${ctx.roomId}:${s.round}:${s.index}`;
    const mine = myChoices[key];
    const answered = s.answered.includes(me) || mine !== undefined;
    const open = s.phase === 'question';
    const watching = !isHost && !canPlay(s, me);
    const playing = s.players.filter(name => canPlay(s, name)).length;
    const hostCorrect = isHost ? ctx.room.secret.questions[s.index].correct : null;

    const options = s.question.options.map((text, i) => {
      let cls = 'games-answer';
      if (mine === i) cls += ' is-picked';
      if (!open && s.correct === i) cls += ' is-correct';
      if (!open && mine === i && s.correct !== i) cls += ' is-wrong';
      if (open && hostCorrect === i) cls += ' is-correct';
      return h('button', {
        type: 'button', class: cls, disabled: isHost || watching || !open || answered,
        onclick: () => { myChoices[key] = i; ctx.send({ type: 'answer', index: s.index, choice: i }); ctx.render(); }
      },
        h('i', null, LETTERS[i]),
        h('span', { dir: 'auto' }, text),
        !open && s.counts ? h('em', { title: 'People who chose this' }, `× ${s.counts[i]}`) : null);
    });

    let footer;
    if (open) {
      footer = [
        h('div', { class: 'games-status' }, isHost
          ? `${s.answered.length} of ${playing} answered`
          : watching ? 'You are watching.'
          : answered ? `Answer sent. ${s.answered.length} of ${playing} answered.`
          : s.settings.mode === 'all' ? 'Be quick: the first correct answers get more points.' : 'Fastest correct answer wins the point.'),
        isHost ? G.button('Show answer', () => ctx.send({ type: 'reveal' }), { class: 'action-btn games-btn games-btn-main' }) : null
      ];
    } else {
      const result = s.gains[me] ? `Correct! +${s.gains[me]}`
        : mine === s.correct ? 'Correct, but someone was faster.'
        : s.fastest ? `${s.fastest} was fastest` : 'Nobody got it right.';
      footer = [
        h('div', { class: 'games-status', dir: 'auto' }, result),
        s.fastest && s.gains[me] && s.fastest !== me ? h('div', { class: 'games-muted games-center', dir: 'auto' }, `${s.fastest} was fastest`) : null,
        isHost ? G.button(s.index + 1 < s.total ? 'Next question' : 'Show final results',
          () => ctx.send({ type: 'next' }), { class: 'action-btn games-btn games-btn-main' }) : null,
        scoreboard(s, me)
      ];
    }

    return [
      h('div', { class: 'games-card' },
        h('div', { class: 'games-card-title' }, `Question ${s.index + 1} of ${s.total}`),
        open && ctx.deadline ? G.timer(ctx.deadline, s.settings.seconds) : null,
        h('div', { class: 'games-question', dir: 'auto' }, s.question.text),
        // The first strong letter of the question sets the order of the answers.
        h('div', { class: 'games-answers', dir: /[\u0590-\u08FF]/.test(s.question.text) ? 'rtl' : 'ltr' }, options)),
      footer
    ];
  }

  function endView(ctx) {
    const { state: s, me, isHost } = ctx;
    const rows = ranking(s);
    // Equal scores share a place.
    const levels = Array.from(new Set(rows.map(([, points]) => points).filter(points => points > 0))).slice(0, 3);
    return [
      h('div', { class: 'games-status games-winner' }, levels.length ? 'Final results' : 'No points this time.'),
      levels.length
        ? h('div', { class: 'games-card' }, levels.map((points, place) =>
            h('div', { class: 'games-podium place-' + place },
              h('i', null, MEDALS[place]),
              h('span', { dir: 'auto' }, rows.filter(row => row[1] === points).map(row => row[0]).join(', ')),
              h('b', null, String(points)))))
        : null,
      scoreboard(s, me),
      isHost ? G.button('Play again', () => ctx.send({ type: 'again' }), { class: 'action-btn games-btn games-btn-main' }) : null
    ];
  }

  function render(ctx) {
    const s = ctx.state;
    if (s.phase === 'question' || s.phase === 'reveal') return questionView(ctx);
    if (s.phase === 'end') return endView(ctx);
    if (!ctx.isHost) {
      return [
        h('div', { class: 'games-status' }, canPlay(s, ctx.me)
          ? 'You are in. Waiting for the host to start...'
          : 'You are watching. Waiting for the host to start...'),
        h('div', { class: 'games-muted games-center' },
          (s.settings.seconds ? `${s.settings.seconds} seconds per question. ` : 'No time limit. ') +
          (s.settings.mode === 'all' ? 'Every correct answer scores.' : 'Only the fastest correct answer scores.')),
        joined(s)
      ];
    }
    // Picked people stay listed even if they drop offline, so they can be removed.
    const names = Array.from(new Set(ctx.online.concat(s.picked))).filter(name => name !== s.host).sort();
    return [
      G.picker({
        hint: 'Nobody picked: everyone who joins plays.', names, me: ctx.me, selected: s.picked,
        onToggle: name => ctx.send({ type: 'pick', name })
      }),
      joined(s),
      settingsCard(ctx),
      editor(ctx)
    ];
  }

  G.types.quiz = {
    title: 'Live Quiz', hint: 'Arabic questions, a timer and a podium.', icon: 'fa-bolt',
    create, apply, render, timeLeft
  };
})();
