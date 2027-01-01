/* games/bank.js — Ready-made questions (assets/questions-ar.json) and the text-file import.
   Both the data file and this code are public with the site: no company information in them. */
(function () {
  const G = window.NosGames;
  const URL = 'assets/questions-ar.json';
  const CATEGORIES = {
    geography: 'Geography', history: 'History', science: 'Science',
    sport: 'Sport', culture: 'Arabic & culture', puzzles: 'Puzzles & math'
  };

  let loading = null;

  /* { category: [[question, correct, wrong, wrong, wrong], ...] } */
  function load() {
    if (!loading) {
      loading = fetch(URL)
        .then(res => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
        .catch(error => { loading = null; throw error; });
    }
    return loading;
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /* `count` questions from one category (or 'all') that are not in `exclude`, answers in random order. */
  function random(data, count, category, exclude) {
    const pool = category === 'all' ? [].concat(...Object.values(data)) : (data[category] || []);
    return shuffle(pool.filter(([text]) => !exclude.includes(text))).slice(0, count).map(([text, ...answers]) => {
      const options = shuffle(answers.slice());
      return { text, options, correct: options.indexOf(answers[0]), bank: true };
    });
  }

  /* One block per question, blank line between blocks:
     the question, then 2 to 4 answers, the correct one starting with * */
  function parse(source) {
    const questions = [];
    let skipped = 0;
    source.replace(/^\uFEFF/, '').split(/\n[ \t\r]*\n/).forEach(block => {
      const lines = block.split('\n').map(line => line.trim()).filter(Boolean);
      if (!lines.length) return;
      const [text, ...answers] = lines;
      const marked = answers.filter(answer => answer.startsWith('*'));
      const options = answers.map(answer => answer.replace(/^\*\s*/, ''));
      if (answers.length < 2 || answers.length > 4 || marked.length !== 1 || options.some(o => !o)) skipped += 1;
      else questions.push({ text, options, correct: answers.indexOf(marked[0]) });
    });
    return { questions, skipped };
  }

  G.bank = { categories: CATEGORIES, load, random, parse };
})();
