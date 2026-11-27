// Game: Total Bluff (Fibbage-style). Write a fake answer, find the real one.
const { pipe, K, bad, toObj, shuffle, clean, display, norm, savePlayers, setPub } = require('../_lib');

const ROUND_OPTIONS = [3, 5, 7, 10];
const WRITE_SECS = 75;
const VOTE_SECS = 30;
const MAX_CUSTOM = 20;
const MAX_LIES = 7; // at most 7 lies + the truth on screen, however many players write one
const TRUTH_POINTS = 1000; // for picking the real answer
const FOOL_POINTS = 500;   // per player fooled by your lie
// Last round pays double.

// q uses ____ for the blank. a = the real answer. alts = other spellings that count as the truth.
const QUESTIONS = [
  // --- animals ---
  { cat: 'Animals',   q: 'The national animal of Scotland is the ____.', a: 'unicorn' },
  { cat: 'Animals',   q: 'A group of flamingos is called a ____.', a: 'flamboyance' },
  { cat: 'Animals',   q: 'Wombat poop is shaped like ____.', a: 'cubes', alts: ['cube'] },
  { cat: 'Animals',   q: 'Sharks were swimming around before ____ even existed.', a: 'trees', alts: ['tree'] },
  { cat: 'Animals',   q: 'Octopuses have ____ hearts.', a: 'three', alts: ['3'] },
  { cat: 'Animals',   q: 'In dry weather, a snail can sleep for up to ____.', a: '3 years', alts: ['three years', '3 yrs'] },
  { cat: 'Animals',   q: 'A group of crows is called a ____.', a: 'murder', alts: ['murder of crows'] },
  { cat: 'Animals',   q: 'Sea otters hold hands while they sleep so they don\'t ____.', a: 'drift apart', alts: ['float apart', 'drift away', 'float away', 'get separated', 'separate'] },
  { cat: 'Animals',   q: 'Honey bees can recognize human ____.', a: 'faces', alts: ['face'] },
  // --- history ---
  { cat: 'History',   q: 'In 1932, Australia lost a "war" against ____.', a: 'emus', alts: ['emu'] },
  { cat: 'History',   q: 'The shortest war in history, Britain vs. Zanzibar in 1896, lasted about ____.', a: '38 minutes', alts: ['38 mins', '40 minutes', '45 minutes'] },
  { cat: 'History',   q: 'Cleopatra lived closer in time to the ____ than to the building of the Great Pyramid.', a: 'moon landing', alts: ['first moon landing', 'apollo 11'] },
  { cat: 'History',   q: 'Oxford University is older than the ____ Empire.', a: 'Aztec' },
  { cat: 'History',   q: 'In 1807, Napoleon was attacked by a swarm of ____.', a: 'rabbits', alts: ['rabbit', 'bunnies'] },
  { cat: 'History',   q: 'The Great Fire of London in 1666 had only ____ officially recorded deaths.', a: 'six', alts: ['6'] },
  { cat: 'History',   q: 'Abraham Lincoln was inducted into the National ____ Hall of Fame.', a: 'Wrestling' },
  { cat: 'History',   q: 'The Eiffel Tower was originally meant to be torn down after ____.', a: '20 years', alts: ['twenty years', '20'] },
  { cat: 'History',   q: 'At the first modern Olympics in 1896, winners received a ____ medal.', a: 'silver', alts: ['silver medal'] },
  // --- tech & business ---
  { cat: 'Tech',      q: 'Before it was called Google, the search engine was named ____.', a: 'BackRub', alts: ['back rub'] },
  { cat: 'Tech',      q: 'The very first item ever sold on eBay was a broken ____.', a: 'laser pointer', alts: ['laser'] },
  { cat: 'Tech',      q: 'In 1999, NASA lost a $125 million Mars orbiter because one team used ____ while another used metric.', a: 'imperial units', alts: ['imperial', 'english units', 'us customary units', 'inches', 'feet and pounds'] },
  { cat: 'Tech',      q: 'The first computer "bug", found in 1947, was an actual ____.', a: 'moth' },
  { cat: 'Tech',      q: 'The first webcam was invented to watch a ____ at Cambridge University.', a: 'coffee pot', alts: ['coffee machine', 'coffeepot', 'pot of coffee', 'coffee maker'] },
  { cat: 'Tech',      q: 'The very first text message, sent in 1992, said "____".', a: 'Merry Christmas', alts: ['merry xmas', 'happy christmas'] },
  { cat: 'Business',  q: 'Nintendo was founded in 1889 as a company that made ____.', a: 'playing cards', alts: ['cards', 'hanafuda', 'hanafuda cards'] },
  { cat: 'Business',  q: 'The first product ever scanned with a barcode in a store was a pack of ____.', a: 'chewing gum', alts: ['gum', 'wrigleys gum', 'wrigleys', 'juicy fruit'] },
  { cat: 'Business',  q: 'LEGO is the world\'s largest manufacturer of ____.', a: 'tires', alts: ['tyres', 'tire', 'tyre'] },
  { cat: 'Business',  q: 'Bubble wrap was originally invented to be ____.', a: 'wallpaper', alts: ['textured wallpaper', 'wall paper', 'wall covering'] },
  // --- food ---
  { cat: 'Food',      q: 'Technically, bananas are classified as ____.', a: 'berries', alts: ['berry'] },
  { cat: 'Food',      q: 'Hawaiian pizza was invented in ____.', a: 'Canada' },
  { cat: 'Food',      q: 'In the 1830s, tomato ketchup was sold as a ____.', a: 'medicine', alts: ['cure', 'tonic', 'medication'] },
  { cat: 'Food',      q: 'The first domesticated carrots were mostly ____ in color.', a: 'purple', alts: ['violet'] },
  { cat: 'Food',      q: 'Peanuts aren\'t actually nuts. They\'re ____.', a: 'legumes', alts: ['legume', 'beans', 'bean'] },
  { cat: 'Food',      q: 'Cashews grow attached to the bottom of a fruit called a cashew ____.', a: 'apple' },
  { cat: 'Food',      q: 'Fortune cookies were actually invented in ____.', a: 'California', alts: ['america', 'the united states', 'usa', 'us', 'san francisco', 'los angeles'] },
  // --- science & space ---
  { cat: 'Space',     q: 'On Venus, a day is longer than its ____.', a: 'year' },
  { cat: 'Space',     q: 'A year on Mercury lasts only ____ Earth days.', a: '88', alts: ['88 days', 'eighty eight'] },
  { cat: 'Space',     q: 'Saturn is so light for its size that it would ____ in water.', a: 'float', alts: ['floats'] },
  { cat: 'Science',   q: 'On hot summer days, the Eiffel Tower grows about 15 cm taller because of ____.', a: 'heat', alts: ['thermal expansion', 'hot weather', 'warm weather', 'the sun'] },
  // --- weird & culture ---
  { cat: 'Weird',     q: 'When Frisbee inventor Walter Morrison died, his family turned his ashes into ____.', a: 'Frisbees' },
  { cat: 'Weird Laws', q: 'In Switzerland, it is illegal to own just one ____, because they get lonely.', a: 'guinea pig', alts: ['guineapig'] },
  { cat: 'Culture',   q: 'A hugely popular Christmas dinner tradition in Japan is eating ____.', a: 'KFC', alts: ['kentucky fried chicken', 'fried chicken'] },
  { cat: 'Culture',   q: 'The Mona Lisa famously has no ____.', a: 'eyebrows', alts: ['eyebrow'] },
  { cat: 'Sports',    q: 'Tug of war was an Olympic event. The last time was in ____.', a: '1920' },
  // --- geography ---
  { cat: 'Geography', q: 'Iceland is famous for having zero ____.', a: 'mosquitoes', alts: ['mosquito'] },
  { cat: 'Geography', q: 'Australia is wider than the ____.', a: 'Moon' },
  { cat: 'Geography', q: 'The only letter that does not appear in any US state name is ____.', a: 'Q', alts: ['the letter q'] },
  { cat: 'Geography', q: 'Russia spans ____ time zones.', a: '11', alts: ['eleven'] },
  // --- words ---
  { cat: 'Words',     q: 'The dot over a lowercase "i" is called a ____.', a: 'tittle' },
  { cat: 'Words',     q: 'The Hawaiian alphabet has only ____ letters.', a: '13', alts: ['thirteen'] },
  { cat: 'Words',     q: 'The word "quarantine" comes from the Italian for "____ days".', a: 'forty', alts: ['40'] },
  { cat: 'Words',     q: 'The word "nerd" first appeared in a book by ____.', a: 'Dr. Seuss', alts: ['seuss', 'theodor geisel', 'dr seuss'] },
  { cat: 'Words',     q: 'The word "robot" comes from a Czech word meaning "____".', a: 'forced labor', alts: ['forced labour', 'slave labor', 'slave labour', 'labor', 'labour', 'drudgery', 'servitude', 'work'] },
  // --- more animals ---
  { cat: 'Animals',   q: 'A group of owls is called a ____.', a: 'parliament', alts: ['parliament of owls'] },
  { cat: 'Animals',   q: 'Hippo sweat is red-orange and works as a natural ____.', a: 'sunscreen', alts: ['sun screen', 'sunblock', 'sun block'] },
  { cat: 'Animals',   q: 'Cats are unable to taste ____.', a: 'sweetness', alts: ['sweet', 'sweet things', 'sugar'] },
  { cat: 'Animals',   q: 'A group of jellyfish is called a ____.', a: 'smack', alts: ['bloom', 'swarm'] },
  { cat: 'Animals',   q: 'Butterflies taste with their ____.', a: 'feet', alts: ['foot'] },
  { cat: 'Animals',   q: 'A group of ferrets is called a ____.', a: 'business', alts: ['business of ferrets'] },
  { cat: 'Animals',   q: 'Crocodiles are the only reptiles that cannot stick out their ____.', a: 'tongues', alts: ['tongue'] },
  { cat: 'Animals',   q: 'Gentoo penguins propose to their mates with a ____.', a: 'pebble', alts: ['pebbles', 'stone', 'rock'] },
  { cat: 'Animals',   q: 'A group of vultures feeding is called a ____.', a: 'wake', alts: ['wake of vultures'] },
  // --- more history ---
  { cat: 'History',   q: 'The "Hundred Years\' War" between England and France actually lasted ____ years.', a: '116', alts: ['116 years', 'one hundred sixteen'] },
  { cat: 'History',   q: 'Despite what movies show, Vikings never wore helmets with ____.', a: 'horns', alts: ['horn'] },
  { cat: 'History',   q: 'The Roman emperor Caligula reportedly planned to make his horse a ____.', a: 'consul', alts: ['consul of rome'] },
  { cat: 'History',   q: 'The first emperor of Rome was ____.', a: 'Augustus', alts: ['octavian', 'caesar augustus', 'augustus caesar'] },
  { cat: 'History',   q: 'The Titanic\'s older sister ship was named the RMS ____.', a: 'Olympic' },
  { cat: 'History',   q: 'Cleopatra\'s native language was ____.', a: 'Greek', alts: ['ancient greek', 'koine greek'] },
  { cat: 'History',   q: 'When it was first built, the Statue of Liberty was a shiny ____ color.', a: 'copper', alts: ['brown', 'copper brown', 'reddish brown', 'bronze'] },
  // --- more tech & business ---
  { cat: 'Tech',      q: 'The first domain name ever registered, symbolics.com, was registered in ____.', a: '1985' },
  { cat: 'Tech',      q: 'The first video ever uploaded to YouTube was titled "____".', a: 'Me at the zoo' },
  { cat: 'Tech',      q: 'The Firefox browser was originally named ____.', a: 'Phoenix', alts: ['firebird'] },
  { cat: 'Tech',      q: 'Amazon was originally called ____.', a: 'Cadabra', alts: ['cadabra.com'] },
  { cat: 'Business',  q: 'Pepsi was originally called "____".', a: 'Brad\'s Drink', alts: ['brads drink'] },
  { cat: 'Business',  q: 'Colonel Sanders\' real first name was ____.', a: 'Harland', alts: ['harland sanders'] },
  { cat: 'Business',  q: 'Domino\'s Pizza was originally named ____.', a: 'DomiNick\'s', alts: ['dominicks'] },
  { cat: 'Business',  q: 'The name "Adidas" comes from its founder Adolf "____" Dassler.', a: 'Adi', alts: ['adi dassler'] },
  { cat: 'Business',  q: 'The name "LEGO" comes from the Danish words meaning "____".', a: 'play well', alts: ['play good', 'to play well', 'leg godt'] },
  { cat: 'Business',  q: 'The Starbucks logo is a twin-tailed ____.', a: 'siren', alts: ['mermaid', 'twin tailed mermaid'] },
  // --- more food & science ---
  { cat: 'Food',      q: 'For thousands of years, chocolate was only consumed as a bitter ____.', a: 'drink', alts: ['beverage'] },
  { cat: 'Food',      q: 'Apples belong to the same plant family as ____.', a: 'roses', alts: ['rose', 'the rose family', 'rose family'] },
  { cat: 'Food',      q: 'Archaeologists say honey never ____.', a: 'spoils', alts: ['goes bad', 'expires', 'go bad', 'rots', 'spoil'] },
  { cat: 'Food',      q: 'Scientifically speaking, a tomato is a ____.', a: 'fruit', alts: ['berry', 'fruits'] },
  { cat: 'Science',   q: 'Hot water can sometimes freeze faster than cold water. This is called the ____ effect.', a: 'Mpemba', alts: ['mpemba effect'] },
  { cat: 'Science',   q: 'Bananas are slightly ____.', a: 'radioactive', alts: ['radioactivity'] },
  { cat: 'Space',     q: 'A day on Mars is called a ____.', a: 'sol', alts: ['sols'] },
  // --- more geography ---
  { cat: 'Geography', q: 'The Dead Sea is so salty that it is impossible to ____ in it.', a: 'sink', alts: ['drown', 'go under', 'dive'] },
  { cat: 'Geography', q: 'Canada has more ____ than any other country in the world.', a: 'lakes', alts: ['lake'] },
  { cat: 'Geography', q: 'The only national flag that is not a rectangle or square belongs to ____.', a: 'Nepal' },
  { cat: 'Geography', q: 'There are more pyramids in ____ than in Egypt.', a: 'Sudan', alts: ['nubia'] },
  { cat: 'Geography', q: 'Finland hosts a world championship in wife ____.', a: 'carrying', alts: ['wife carrying'] },
  // --- more words ---
  { cat: 'Words',     q: 'The word "mortgage" literally means "death ____".', a: 'pledge', alts: ['promise', 'contract', 'oath'] },
  { cat: 'Words',     q: 'The word "muscle" comes from the Latin for "little ____".', a: 'mouse', alts: ['mice'] },
  { cat: 'Words',     q: 'The word "salary" comes from the Latin word for ____.', a: 'salt' },
  { cat: 'Words',     q: 'The word "candidate" comes from the Latin for "dressed in ____".', a: 'white', alts: ['bright white', 'shining white'] },
  { cat: 'Words',     q: 'The word "tsunami" is Japanese for "harbor ____".', a: 'wave', alts: ['waves'] },
  { cat: 'Words',     q: 'The word "karaoke" means "empty ____" in Japanese.', a: 'orchestra' },
  // --- more culture, sports & weird ---
  { cat: 'Culture',   q: 'In Japan, the number ____ is considered unlucky because it sounds like the word for "death".', a: 'four', alts: ['4'] },
  { cat: 'Culture',   q: 'In Thailand, it is considered very rude to point your ____ at someone.', a: 'feet', alts: ['foot'] },
  { cat: 'Culture',   q: 'The Eiffel Tower is repainted every ____ years.', a: '7', alts: ['seven', '7 years'] },
  { cat: 'Culture',   q: 'The artist Salvador Dali once showed up to give a lecture wearing a ____.', a: 'diving suit', alts: ['deep sea diving suit', 'diving bell', 'scuba suit'] },
  { cat: 'Sports',    q: 'An Olympic gold medal is actually made mostly of ____.', a: 'silver', alts: ['sterling silver'] },
  { cat: 'Sports',    q: 'The Olympic motto is "Faster, Higher, ____".', a: 'Stronger', alts: ['strong'] },
  { cat: 'Sports',    q: 'The first basketball games were played with a ____ basket.', a: 'peach', alts: ['peaches', 'peach basket'] },
  { cat: 'Weird',     q: 'In Iceland, a beloved Christmas Eve tradition is giving and reading ____.', a: 'books', alts: ['book'] },
  { cat: 'Weird',     q: 'Every year in England, people race down a steep hill chasing a rolling ____.', a: 'cheese', alts: ['wheel of cheese', 'cheeses'] },
  { cat: 'Weird',     q: 'La Tomatina, a famous festival in Spain, is a giant food fight using ____.', a: 'tomatoes', alts: ['tomato'] },
];

const A = (c, r) => K.h(c, `a:${r}`);
const V = (c, r) => K.h(c, `v:${r}`);

function startRound(meta, round) {
  let Q;
  const ci = meta.ci || 0;
  if ((meta.custom || []).length > ci) {
    // host-written questions are asked first, in order
    Q = { ...meta.custom[ci], cat: 'Your question' };
    meta.ci = ci + 1;
  } else {
    const pool = QUESTIONS.map((_, i) => i).filter((i) => !meta.used.includes(i));
    const idx = pool[Math.floor(Math.random() * pool.length)];
    meta.used.push(idx);
    Q = QUESTIONS[idx];
  }
  Object.assign(meta, {
    phase: 'answering', round, prompt: Q.q, cat: Q.cat, truth: Q.a, alts: Q.alts || [],
    order: [], tally: null, deadline: Date.now() + WRITE_SECS * 1000,
  });
}

async function toResults(ctx) {
  const { code, meta, players } = ctx;
  const votes = toObj((await pipe([['HGETALL', V(code, meta.round)]]))[0]);
  const mult = meta.round === meta.totalRounds ? 2 : 1;

  const voters = meta.order.map(() => []);
  for (const [voter, idx] of Object.entries(votes)) {
    const e = meta.order[+idx];
    if (!e || !players[voter] || e.au.includes(voter)) continue;
    voters[+idx].push(voter);
  }

  const gains = {};
  const add = (pid, n) => (gains[pid] = (gains[pid] || 0) + n);
  meta.order.forEach((e, i) => {
    if (e.truth) {
      voters[i].forEach((v) => { add(v, TRUTH_POINTS * mult); setPub(players[v], { found: ((players[v].pub || {}).found || 0) + 1 }); });
    } else {
      e.au.forEach((a) => {
        if (!players[a] || !voters[i].length) return;
        add(a, FOOL_POINTS * mult * voters[i].length);
        setPub(players[a], { fooled: ((players[a].pub || {}).fooled || 0) + voters[i].length });
      });
    }
  });

  const pub = (pid) => ({ id: pid, name: players[pid].name, av: players[pid].av });
  const entries = meta.order.map((e, i) => ({
    text: e.t, truth: e.truth,
    authors: e.au.filter((a) => players[a]).map(pub),
    voters: voters[i].map(pub),
  }));
  // lies first (fewest fooled first, for drama), the truth last
  entries.sort((a, b) => (a.truth - b.truth) || (a.voters.length - b.voters.length));

  Object.keys(gains).forEach((pid) => { players[pid].score += gains[pid]; });
  await savePlayers(code, players, Object.keys(gains));
  meta.tally = { entries, gains, mult };
  meta.phase = 'results';
  meta.deadline = 0;
}

module.exports = {
  id: 'bluff',
  min: 3,

  initMeta: () => ({ prompt: '', cat: '', truth: '', alts: [], used: [], custom: [], ci: 0, order: [], tally: null }),

  async start(ctx, opts) {
    ctx.meta.totalRounds = ROUND_OPTIONS.includes(+opts.rounds) ? +opts.rounds : 5;
    startRound(ctx.meta, 1);
  },

  // Host-only, lobby-only: replace the list of host-written questions.
  async host(ctx, b) {
    if (b.type !== 'setq') throw bad('Unknown host action');
    if (ctx.meta.phase !== 'lobby') throw bad('The game already started');
    const list = (Array.isArray(b.questions) ? b.questions : []).slice(0, MAX_CUSTOM).map((x) => ({
      q: clean(x && x.q, 160),
      a: clean(x && x.a, 40),
      alts: (Array.isArray(x && x.alts) ? x.alts : []).map((s) => clean(s, 40)).filter(Boolean).slice(0, 8),
    })).filter((x) => x.q && x.a);
    ctx.meta.custom = list;
    ctx.meta.ci = 0;
    ctx.dirty = true;
    return { ok: true, count: list.length };
  },

  stateCmds: ({ code, meta }) => [['HGETALL', A(code, meta.round)], ['HGETALL', V(code, meta.round)]],

  view(ctx, res, out) {
    const { meta, me } = ctx;
    const ans = toObj(res[0]), votes = toObj(res[1]);
    out.prompt = meta.prompt; out.cat = meta.cat;
    out.players.forEach((p) => { p.answered = p.id in ans; p.voted = p.id in votes; });
    out.me = me && { id: me, answered: me in ans, voted: me in votes, myAnswer: ans[me] || '' };
    if (meta.phase === 'voting') {
      out.choices = meta.order.map((e, i) => ({ i, text: e.t, mine: !!me && e.au.includes(me) }));
      if (me) out.me.dropped = me in ans && !out.choices.some((c) => c.mine); // wrote a lie that was not picked this round
    }
    if (meta.phase === 'results') out.tally = meta.tally;
  },

  // Submit (or replace) your fake answer, or vote.
  async act(ctx, b) {
    const { code, meta, pid } = ctx;
    if (b.type === 'answer') {
      if (meta.phase !== 'answering') throw bad('Not accepting lies right now');
      const text = clean(b.text, 40);
      const n = norm(text);
      if (!n) throw bad('Write something!');
      if ([meta.truth, ...meta.alts].some((t) => norm(t) === n)) throw bad('Too close to the truth! Make up something else.');
      await pipe([['HSET', A(code, meta.round), pid, text], ['EXPIRE', A(code, meta.round), 6 * 3600]]);
      return { ok: true };
    }
    if (b.type === 'vote') {
      if (meta.phase !== 'voting') throw bad('Not voting right now');
      const target = meta.order[+b.choice];
      if (!target) throw bad('Invalid choice');
      if (target.au.includes(pid)) throw bad("That's your own lie!");
      await pipe([['HSET', V(code, meta.round), pid, String(+b.choice)], ['EXPIRE', V(code, meta.round), 6 * 3600]]);
      return { ok: true };
    }
    throw bad('Unknown action');
  },

  async advance(ctx) {
    const { code, meta, players } = ctx;
    if (meta.phase === 'answering') {
      const ans = toObj((await pipe([['HGETALL', A(code, meta.round)]]))[0]);
      const groups = new Map(); // identical lies are merged and share authors
      for (const [pid, t] of Object.entries(ans)) {
        const k = norm(t);
        if (!players[pid] || !k) continue;
        if (!groups.has(k)) groups.set(k, { t: display(t), truth: false, au: [] });
        groups.get(k).au.push(pid);
      }
      const truth = { t: display(meta.truth), truth: true, au: [] };
      // With big groups only MAX_LIES lies go on screen. Players whose lies were shown least often so far get priority.
      let entries = [...groups.values()];
      if (entries.length > MAX_LIES) {
        const seen = (e) => Math.min(...e.au.map((a) => (players[a].pub || {}).shown || 0));
        entries = shuffle(entries).sort((a, b) => seen(a) - seen(b)).slice(0, MAX_LIES);
        const ids = [...new Set(entries.flatMap((e) => e.au))];
        ids.forEach((a) => setPub(players[a], { shown: ((players[a].pub || {}).shown || 0) + 1 }));
        await savePlayers(code, players, ids);
      }
      if (!entries.length) {
        meta.order = [truth];
        await toResults(ctx);
      } else {
        meta.order = shuffle([...entries, truth]);
        meta.phase = 'voting';
        meta.deadline = Date.now() + VOTE_SECS * 1000;
      }
    } else if (meta.phase === 'voting') {
      await toResults(ctx);
    } else if (meta.phase === 'results') {
      if (meta.round < meta.totalRounds) startRound(meta, meta.round + 1);
      else { meta.phase = 'final'; meta.deadline = 0; }
    }
  },
};

module.exports.QUESTIONS = QUESTIONS;
