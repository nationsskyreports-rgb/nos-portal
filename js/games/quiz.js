/* games/quiz.js — Live quiz. The host writes the questions and runs the room;
   the first correct answer on each question scores one point.
   Correct answers stay in the host's browser until the question is closed. */
(function () {
  const G = window.NosGames;
  const h = G.h;
  const STORE = 'nos-quiz-questions';

  const emptyDraft = () => ({ text: '', options: ['', '', '', ''], correct: 0 });
  let draft = emptyDraft();
  let draftError = '';
  let sourceNote = '';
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
    room.secret.fastest = null;
  }

  function reveal(room) {
    const s = room.state;
    s.phase = 'reveal';
    s.correct = room.secret.questions[s.index].correct;
    s.fastest = room.secret.fastest;
    if (s.fastest) s.scores[s.fastest] = (s.scores[s.fastest] || 0) + 1;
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
        players: [], picked: [], answered: [], correct: null, fastest: null, scores: {}
      },
      secret: { questions: loadQuestions(), fastest: null }
    };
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
      case 'start':
        if (!isHost || s.phase !== 'lobby' || !room.secret.questions.length) return false;
        s.total = room.secret.questions.length;
        showQuestion(room, 0);
        return true;
      case 'answer':
        if (isHost || s.phase !== 'question' || action.index !== s.index) return false;
        if (!s.players.includes(from) || !canPlay(s, from) || s.answered.includes(from)) return false;
        s.answered.push(from);
        if (action.choice === room.secret.questions[s.index].correct && !room.secret.fastest) {
          room.secret.fastest = from;
        }
        revealIfAllAnswered(room, online);
        return true;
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
  function scoreboard(s, me) {
    const rows = Object.entries(s.scores).filter(([name]) => canPlay(s, name)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (!rows.length) return null;
    return h('div', { class: 'games-card' },
      h('div', { class: 'games-card-title' }, 'Scores'),
      rows.map(([name, points]) => h('div', { class: 'games-score' + (name === me ? ' is-me' : '') },
        h('span', { dir: 'auto' }, name),
        h('b', null, String(points)))));
  }

  function joined(s) {
    const players = s.players.filter(name => canPlay(s, name));
    return h('div', { class: 'games-card' },
      h('div', { class: 'games-card-title' }, `Players joined (${players.length})`),
      players.length
        ? h('div', { class: 'games-chips' }, players.map(name => h('span', { class: 'games-chip', dir: 'auto' }, name)))
        : h('div', { class: 'games-muted' }, 'Waiting for teammates to join...'));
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
    function pickRandom() {
      const own = list.filter(q => !q.bank);
      const picked = G.bank.random(10, list.map(q => q.text));
      list.splice(0, list.length, ...own, ...picked);
      saveQuestions(list);
      sourceNote = `${picked.length} random questions ready.`;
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

    return [
      h('div', { class: 'games-card' },
        h('div', { class: 'games-card-title' }, `Your questions (${list.length})`),
        h('div', { class: 'games-sources' },
          G.button('Get 10 random questions', pickRandom),
          h('label', { class: 'action-btn games-btn' }, 'Import from a file',
            h('input', { type: 'file', class: 'games-file', accept: '.txt,text/plain', onchange: importFile }))),
        sourceNote ? h('div', { class: 'games-muted' }, sourceNote) : null,
        list.map((q, i) => h('div', { class: 'games-question-row' },
          h('div', { class: 'games-question-text' },
            h('b', { dir: 'auto' }, `${i + 1}. ${q.text}`),
            h('span', { dir: 'auto' }, q.options[q.correct])),
          G.button('Remove', () => { list.splice(i, 1); saveQuestions(list); ctx.render(); },
            { class: 'action-btn games-btn c-danger' }))),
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
        G.button('Add question', addQuestion)),
      G.button(`Start quiz (${list.length} questions)`, () => ctx.send({ type: 'start' }),
        { class: 'action-btn games-btn games-btn-main', disabled: !list.length })
    ];
  }

  function questionView(ctx) {
    const { state: s, me, isHost } = ctx;
    const key = `${ctx.roomId}:${s.round}:${s.index}`;
    const mine = myChoices[key];
    const answered = s.answered.includes(me) || mine !== undefined;
    const open = s.phase === 'question';
    const watching = !isHost && !canPlay(s, me);
    const hostCorrect = isHost ? ctx.room.secret.questions[s.index].correct : null;

    const options = s.question.options.map((text, i) => {
      let cls = 'games-answer';
      if (mine === i) cls += ' is-picked';
      if (!open && s.correct === i) cls += ' is-correct';
      if (!open && mine === i && s.correct !== i) cls += ' is-wrong';
      if (open && hostCorrect === i) cls += ' is-correct';
      return h('button', {
        type: 'button', class: cls, dir: 'auto', disabled: isHost || watching || !open || answered,
        onclick: () => { myChoices[key] = i; ctx.send({ type: 'answer', index: s.index, choice: i }); ctx.render(); }
      }, text);
    });

    let footer;
    if (open) {
      footer = [
        h('div', { class: 'games-status' }, isHost
          ? `${s.answered.length} of ${s.players.filter(name => canPlay(s, name)).length} answered`
          : watching ? 'You are watching.'
          : (answered ? 'Answer sent. Waiting for the others...' : 'Fastest correct answer wins the point.')),
        isHost ? G.button('Show answer', () => ctx.send({ type: 'reveal' }), { class: 'action-btn games-btn games-btn-main' }) : null
      ];
    } else {
      footer = [
        h('div', { class: 'games-status', dir: 'auto' }, s.fastest ? `${s.fastest} was fastest (+1)` : 'Nobody got it right.'),
        isHost ? G.button(s.index + 1 < s.total ? 'Next question' : 'Show final results',
          () => ctx.send({ type: 'next' }), { class: 'action-btn games-btn games-btn-main' }) : null,
        scoreboard(s, me)
      ];
    }

    return [
      h('div', { class: 'games-card' },
        h('div', { class: 'games-card-title' }, `Question ${s.index + 1} of ${s.total}`),
        h('div', { class: 'games-question', dir: 'auto' }, s.question.text),
        h('div', { class: 'games-answers' }, options)),
      footer
    ];
  }

  function endView(ctx) {
    const { state: s, me, isHost } = ctx;
    const names = Object.keys(s.scores).filter(name => canPlay(s, name));
    const best = Math.max(0, ...names.map(name => s.scores[name]));
    const winners = best ? names.filter(name => s.scores[name] === best) : [];
    return [
      h('div', { class: 'games-status games-winner', dir: 'auto' },
        winners.length ? `${winners.length > 1 ? 'Winners' : 'Winner'}: ${winners.join(', ')}` : 'No points this time.'),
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
      editor(ctx)
    ];
  }

  G.types.quiz = { title: 'Live Quiz', hint: 'You write the questions, the team races to answer.', icon: 'fa-bolt', create, apply, render };
})();
