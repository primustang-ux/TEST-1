// Game: Last One Standing (trivia elimination). Everyone starts with hearts; wrong or missing answers cost one.
const { pipe, K, bad, toObj, shuffle, savePlayers, setPub } = require('../_lib');

const LIFE_OPTIONS = [1, 2, 3, 5];
const SECS = { 1: 15, 2: 18, 3: 22 };
const REVEAL_SECS = 8;
const MAX_QUESTIONS = 36;

// a = correct answer, w = three wrong answers, d = difficulty 1 (easy) .. 3 (hard)
const BANK = [
  // ---- easy ----
  { c: 'Geography', d: 1, q: 'What is the capital of France?', a: 'Paris', w: ['Lyon', 'Marseille', 'Nice'] },
  { c: 'Space', d: 1, q: 'Which planet is known as the Red Planet?', a: 'Mars', w: ['Venus', 'Jupiter', 'Mercury'] },
  { c: 'Animals', d: 1, q: 'What is the largest mammal in the world?', a: 'Blue whale', w: ['African elephant', 'Giraffe', 'Hippopotamus'] },
  { c: 'Food', d: 1, q: 'Which fruit is the main ingredient of guacamole?', a: 'Avocado', w: ['Mango', 'Papaya', 'Kiwi'] },
  { c: 'Geography', d: 1, q: 'On which continent is Egypt?', a: 'Africa', w: ['Asia', 'Europe', 'South America'] },
  { c: 'Science', d: 1, q: 'Which gas do plants absorb from the air for photosynthesis?', a: 'Carbon dioxide', w: ['Oxygen', 'Nitrogen', 'Helium'] },
  { c: 'Movies', d: 1, q: 'In Disney\'s "Frozen", what is the name of the snowman?', a: 'Olaf', w: ['Sven', 'Kristoff', 'Hans'] },
  { c: 'History', d: 1, q: 'Which ancient civilization built the pyramids of Giza?', a: 'The Egyptians', w: ['The Romans', 'The Mayans', 'The Greeks'] },
  { c: 'Sports', d: 1, q: 'How many players from one team are on the field in a soccer match?', a: '11', w: ['9', '10', '12'] },
  { c: 'Geography', d: 1, q: 'What is the largest ocean on Earth?', a: 'Pacific Ocean', w: ['Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean'] },
  { c: 'Animals', d: 1, q: 'How many legs does a spider have?', a: '8', w: ['6', '10', '12'] },
  { c: 'Music', d: 1, q: 'How many strings does a standard guitar have?', a: '6', w: ['4', '5', '7'] },
  { c: 'Geography', d: 1, q: 'Which country is famous for kangaroos?', a: 'Australia', w: ['New Zealand', 'South Africa', 'Brazil'] },
  { c: 'Food', d: 1, q: 'What is the main ingredient in traditional hummus?', a: 'Chickpeas', w: ['Lentils', 'Black beans', 'Peanuts'] },
  { c: 'History', d: 1, q: 'Who was the first person to walk on the Moon?', a: 'Neil Armstrong', w: ['Buzz Aldrin', 'Yuri Gagarin', 'John Glenn'] },
  { c: 'History', d: 1, q: 'Who was the first President of the United States?', a: 'George Washington', w: ['Thomas Jefferson', 'John Adams', 'Abraham Lincoln'] },
  { c: 'Sports', d: 1, q: 'The Wimbledon championships are held in which sport?', a: 'Tennis', w: ['Golf', 'Cricket', 'Rugby'] },
  { c: 'Sports', d: 1, q: 'How many rings are on the Olympic flag?', a: '5', w: ['4', '6', '7'] },
  { c: 'Movies', d: 1, q: 'Which school does Harry Potter attend?', a: 'Hogwarts', w: ['Beauxbatons', 'Durmstrang', 'Ilvermorny'] },
  { c: 'History', d: 1, q: 'Which country gifted the Statue of Liberty to the United States?', a: 'France', w: ['England', 'Spain', 'Italy'] },
  // ---- medium ----
  { c: 'Geography', d: 2, q: 'What is the capital of Australia?', a: 'Canberra', w: ['Sydney', 'Melbourne', 'Perth'] },
  { c: 'Science', d: 2, q: 'What is the chemical symbol for gold?', a: 'Au', w: ['Ag', 'Gd', 'Go'] },
  { c: 'Geography', d: 2, q: 'Which is the longest river in Africa?', a: 'The Nile', w: ['The Congo', 'The Niger', 'The Zambezi'] },
  { c: 'Literature', d: 2, q: 'Who wrote "Romeo and Juliet"?', a: 'William Shakespeare', w: ['Charles Dickens', 'Jane Austen', 'Christopher Marlowe'] },
  { c: 'History', d: 2, q: 'In which year did World War II end?', a: '1945', w: ['1939', '1943', '1950'] },
  { c: 'Science', d: 2, q: 'What is the hardest natural substance on Earth?', a: 'Diamond', w: ['Quartz', 'Steel', 'Topaz'] },
  { c: 'Geography', d: 2, q: 'In which country is Mount Kilimanjaro?', a: 'Tanzania', w: ['Kenya', 'Uganda', 'Ethiopia'] },
  { c: 'Art', d: 2, q: 'Who painted "The Starry Night"?', a: 'Vincent van Gogh', w: ['Claude Monet', 'Pablo Picasso', 'Salvador Dali'] },
  { c: 'Science', d: 2, q: 'How many bones are in the adult human body?', a: '206', w: ['186', '212', '256'] },
  { c: 'Geography', d: 2, q: 'What is the smallest country in the world by area?', a: 'Vatican City', w: ['Monaco', 'San Marino', 'Liechtenstein'] },
  { c: 'Food', d: 2, q: 'Which country does Parmigiano-Reggiano cheese come from?', a: 'Italy', w: ['France', 'Spain', 'Switzerland'] },
  { c: 'Space', d: 2, q: 'Which is the closest star to Earth after the Sun?', a: 'Proxima Centauri', w: ['Sirius', 'Polaris', 'Vega'] },
  { c: 'Movies', d: 2, q: 'Which movie features the line "I\'ll be back"?', a: 'The Terminator', w: ['Predator', 'RoboCop', 'Die Hard'] },
  { c: 'Science', d: 2, q: 'What is the powerhouse of the cell?', a: 'Mitochondria', w: ['Nucleus', 'Ribosome', 'Golgi apparatus'] },
  { c: 'Animals', d: 2, q: 'How many hearts does an octopus have?', a: '3', w: ['1', '2', '4'] },
  { c: 'Tech', d: 2, q: 'What does "HTTP" stand for?', a: 'HyperText Transfer Protocol', w: ['HyperText Transmission Program', 'High Tech Transfer Protocol', 'Hyperlink Text Transfer Process'] },
  { c: 'Music', d: 2, q: 'Which band released the album "Abbey Road"?', a: 'The Beatles', w: ['The Rolling Stones', 'Pink Floyd', 'Led Zeppelin'] },
  { c: 'Geography', d: 2, q: 'What is the capital of Canada?', a: 'Ottawa', w: ['Toronto', 'Vancouver', 'Montreal'] },
  { c: 'Language', d: 2, q: 'Which language has the most native speakers in the world?', a: 'Mandarin Chinese', w: ['English', 'Spanish', 'Hindi'] },
  { c: 'History', d: 2, q: 'In which year did the Berlin Wall fall?', a: '1989', w: ['1991', '1985', '1979'] },
  { c: 'Animals', d: 2, q: 'What type of animal is a Komodo dragon?', a: 'Lizard', w: ['Snake', 'Crocodile', 'Dinosaur'] },
  // ---- hard ----
  { c: 'Science', d: 3, q: 'What is the most abundant gas in Earth\'s atmosphere?', a: 'Nitrogen', w: ['Oxygen', 'Carbon dioxide', 'Argon'] },
  { c: 'History', d: 3, q: 'In which year did the Titanic sink?', a: '1912', w: ['1905', '1915', '1921'] },
  { c: 'Geography', d: 3, q: 'Which country has the most islands in the world?', a: 'Sweden', w: ['Norway', 'Indonesia', 'Canada'] },
  { c: 'Science', d: 3, q: 'Roughly how fast does light travel in a vacuum?', a: '300,000 km per second', w: ['30,000 km per second', '150,000 km per second', '3,000,000 km per second'] },
  { c: 'History', d: 3, q: 'Who was the first woman to win a Nobel Prize?', a: 'Marie Curie', w: ['Rosalind Franklin', 'Mother Teresa', 'Florence Nightingale'] },
  { c: 'Geography', d: 3, q: 'What is the capital of Turkey?', a: 'Ankara', w: ['Istanbul', 'Izmir', 'Bursa'] },
  { c: 'Science', d: 3, q: 'Which chemical element has the atomic number 1?', a: 'Hydrogen', w: ['Helium', 'Lithium', 'Oxygen'] },
  { c: 'Literature', d: 3, q: 'Who wrote the novel "1984"?', a: 'George Orwell', w: ['Aldous Huxley', 'Ray Bradbury', 'H. G. Wells'] },
  { c: 'Art', d: 3, q: 'Which artist painted "The Persistence of Memory" with its melting clocks?', a: 'Salvador Dali', w: ['Rene Magritte', 'Joan Miro', 'Max Ernst'] },
  { c: 'Music', d: 3, q: 'Which composer wrote the "Moonlight Sonata"?', a: 'Ludwig van Beethoven', w: ['Wolfgang Mozart', 'Frederic Chopin', 'Johann Sebastian Bach'] },
  { c: 'History', d: 3, q: 'Which of the Seven Wonders of the Ancient World stood in Alexandria?', a: 'The Lighthouse (Pharos)', w: ['The Hanging Gardens', 'The Colossus', 'The Temple of Artemis'] },
  { c: 'Geography', d: 3, q: 'Which is the deepest lake in the world?', a: 'Lake Baikal', w: ['Lake Superior', 'Lake Tanganyika', 'Lake Victoria'] },
  { c: 'Science', d: 3, q: 'What is the scientific study of fungi called?', a: 'Mycology', w: ['Virology', 'Botany', 'Entomology'] },
  { c: 'Space', d: 3, q: 'Which planet in our solar system has the shortest day?', a: 'Jupiter', w: ['Saturn', 'Mercury', 'Earth'] },
  { c: 'History', d: 3, q: 'In which year did the French Revolution begin?', a: '1789', w: ['1776', '1799', '1815'] },
  { c: 'Food', d: 3, q: 'Which spice is generally the most expensive by weight?', a: 'Saffron', w: ['Vanilla', 'Cardamom', 'Cinnamon'] },
  { c: 'Geography', d: 3, q: 'Which river flows through Baghdad?', a: 'The Tigris', w: ['The Euphrates', 'The Nile', 'The Jordan'] },
  { c: 'Tech', d: 3, q: 'Who is credited with inventing the World Wide Web?', a: 'Tim Berners-Lee', w: ['Bill Gates', 'Steve Jobs', 'Vint Cerf'] },
  { c: 'Animals', d: 3, q: 'Which is the only mammal capable of true flight?', a: 'The bat', w: ['The flying squirrel', 'The sugar glider', 'The colugo'] },
  { c: 'Science', d: 3, q: 'What is the chemical symbol for sodium?', a: 'Na', w: ['So', 'Sd', 'Nm'] },
  { c: 'Geography', d: 3, q: 'Which US state has the longest coastline?', a: 'Alaska', w: ['Florida', 'California', 'Hawaii'] },
  { c: 'Art', d: 3, q: 'Who painted the ceiling of the Sistine Chapel?', a: 'Michelangelo', w: ['Raphael', 'Leonardo da Vinci', 'Donatello'] },
  { c: 'Science', d: 3, q: 'At sea level, at what temperature does water boil in Fahrenheit?', a: '212 F', w: ['100 F', '180 F', '250 F'] },
  { c: 'Geography', d: 3, q: 'Which is the largest hot desert in the world?', a: 'The Sahara', w: ['The Gobi', 'The Arabian Desert', 'The Kalahari'] },
  // ---- more easy ----
  { c: 'Animals', d: 1, q: 'Which animal is known as the "King of the Jungle"?', a: 'Lion', w: ['Tiger', 'Elephant', 'Gorilla'] },
  { c: 'Geography', d: 1, q: 'Which country is shaped like a boot?', a: 'Italy', w: ['Spain', 'Greece', 'Japan'] },
  { c: 'Space', d: 1, q: 'What is the name of the galaxy our solar system is in?', a: 'The Milky Way', w: ['Andromeda', 'Whirlpool', 'Sombrero'] },
  { c: 'Food', d: 1, q: 'Which vegetable is famous for making people cry when it is cut?', a: 'Onion', w: ['Carrot', 'Potato', 'Cucumber'] },
  { c: 'Geography', d: 1, q: 'What is the capital of Japan?', a: 'Tokyo', w: ['Kyoto', 'Osaka', 'Seoul'] },
  { c: 'Science', d: 1, q: 'Which color do you get by mixing blue and yellow?', a: 'Green', w: ['Purple', 'Orange', 'Brown'] },
  { c: 'Movies', d: 1, q: 'In which Pixar movie does a clownfish named Marlin search for his son?', a: 'Finding Nemo', w: ['The Little Mermaid', 'Moana', 'Luca'] },
  { c: 'Sports', d: 1, q: 'In which sport do players score a touchdown?', a: 'American football', w: ['Rugby', 'Basketball', 'Baseball'] },
  { c: 'Animals', d: 1, q: 'What is a baby kangaroo called?', a: 'A joey', w: ['A cub', 'A pup', 'A kit'] },
  { c: 'History', d: 1, q: 'Which ship carried the Pilgrims to America in 1620?', a: 'The Mayflower', w: ['The Santa Maria', 'The Titanic', 'The Endeavour'] },
  { c: 'Geography', d: 1, q: 'Which is the largest country in the world by area?', a: 'Russia', w: ['Canada', 'China', 'The United States'] },
  { c: 'Music', d: 1, q: 'Which instrument has black and white keys?', a: 'Piano', w: ['Violin', 'Flute', 'Drums'] },
  { c: 'Geography', d: 1, q: 'In which country is the Great Wall located?', a: 'China', w: ['Japan', 'India', 'Mongolia'] },
  // ---- more medium ----
  { c: 'Geography', d: 2, q: 'What is the capital of Brazil?', a: 'Brasilia', w: ['Rio de Janeiro', 'Sao Paulo', 'Salvador'] },
  { c: 'Science', d: 2, q: 'What is the largest organ of the human body?', a: 'The skin', w: ['The liver', 'The heart', 'The lungs'] },
  { c: 'History', d: 2, q: 'Which ancient Roman city was buried by the eruption of Mount Vesuvius in 79 AD?', a: 'Pompeii', w: ['Athens', 'Carthage', 'Troy'] },
  { c: 'Literature', d: 2, q: 'Who wrote "Pride and Prejudice"?', a: 'Jane Austen', w: ['Charlotte Bronte', 'Emily Bronte', 'Mary Shelley'] },
  { c: 'Science', d: 2, q: 'What is the chemical formula for table salt?', a: 'NaCl', w: ['KCl', 'CaCO3', 'NaOH'] },
  { c: 'Geography', d: 2, q: 'In which country is the city of Marrakech?', a: 'Morocco', w: ['Tunisia', 'Egypt', 'Algeria'] },
  { c: 'Art', d: 2, q: 'Which painter created "Girl with a Pearl Earring"?', a: 'Johannes Vermeer', w: ['Rembrandt', 'Frans Hals', 'Jan van Eyck'] },
  { c: 'Movies', d: 2, q: 'Which director made both "Jaws" and "E.T."?', a: 'Steven Spielberg', w: ['George Lucas', 'James Cameron', 'Ridley Scott'] },
  { c: 'Animals', d: 2, q: 'What is the fastest land animal?', a: 'Cheetah', w: ['Lion', 'Leopard', 'Horse'] },
  { c: 'Space', d: 2, q: 'What is the largest planet in our solar system?', a: 'Jupiter', w: ['Saturn', 'Neptune', 'Uranus'] },
  { c: 'Geography', d: 2, q: 'Which river flows through Paris?', a: 'The Seine', w: ['The Thames', 'The Rhine', 'The Loire'] },
  { c: 'History', d: 2, q: 'Which British queen reigned for 63 years until 1901?', a: 'Queen Victoria', w: ['Queen Elizabeth I', 'Queen Anne', 'Queen Mary'] },
  { c: 'Science', d: 2, q: 'What is the SI unit of electrical resistance?', a: 'Ohm', w: ['Volt', 'Ampere', 'Watt'] },
  { c: 'Tech', d: 2, q: 'Which company created the iPhone?', a: 'Apple', w: ['Samsung', 'Nokia', 'Google'] },
  { c: 'Geography', d: 2, q: 'What is the currency of Japan?', a: 'Yen', w: ['Won', 'Yuan', 'Rupee'] },
  { c: 'Food', d: 2, q: 'Which nut is the main ingredient of marzipan?', a: 'Almond', w: ['Walnut', 'Pistachio', 'Cashew'] },
  { c: 'Music', d: 2, q: 'Who is known as the "King of Pop"?', a: 'Michael Jackson', w: ['Elvis Presley', 'Prince', 'Justin Timberlake'] },
  { c: 'History', d: 2, q: 'Which explorer reached the Americas in 1492?', a: 'Christopher Columbus', w: ['Vasco da Gama', 'Ferdinand Magellan', 'Marco Polo'] },
  { c: 'Science', d: 2, q: 'Which force keeps us on the ground?', a: 'Gravity', w: ['Magnetism', 'Friction', 'Inertia'] },
  { c: 'Sports', d: 2, q: 'How many points is a touchdown worth in American football (before the extra point)?', a: '6', w: ['3', '5', '7'] },
  { c: 'Geography', d: 2, q: 'Which sea separates southern Europe from northern Africa?', a: 'The Mediterranean Sea', w: ['The Red Sea', 'The Black Sea', 'The Caspian Sea'] },
  // ---- more hard ----
  { c: 'Science', d: 3, q: 'Which blood type is the universal donor for red blood cells?', a: 'O negative', w: ['AB positive', 'A positive', 'B negative'] },
  { c: 'Geography', d: 3, q: 'What is the longest river in South America?', a: 'The Amazon', w: ['The Orinoco', 'The Parana', 'The Madeira'] },
  { c: 'History', d: 3, q: 'Which treaty officially ended World War I with Germany in 1919?', a: 'The Treaty of Versailles', w: ['The Treaty of Paris', 'The Treaty of Utrecht', 'The Treaty of Westphalia'] },
  { c: 'Art', d: 3, q: 'Which Renaissance artist painted "The Last Supper"?', a: 'Leonardo da Vinci', w: ['Michelangelo', 'Raphael', 'Botticelli'] },
  { c: 'Literature', d: 3, q: 'In which novel does Captain Ahab hunt a white whale?', a: 'Moby-Dick', w: ['Treasure Island', 'The Old Man and the Sea', 'Robinson Crusoe'] },
  { c: 'Geography', d: 3, q: 'In which country is the ancient city of Petra?', a: 'Jordan', w: ['Egypt', 'Lebanon', 'Syria'] },
  { c: 'Space', d: 3, q: 'What was the name of the first artificial satellite, launched in 1957?', a: 'Sputnik 1', w: ['Explorer 1', 'Vostok 1', 'Apollo 1'] },
  { c: 'History', d: 3, q: 'Who was Britain\'s Prime Minister for most of World War II?', a: 'Winston Churchill', w: ['Neville Chamberlain', 'Clement Attlee', 'Anthony Eden'] },
  { c: 'Science', d: 3, q: 'Which scientist developed the theory of general relativity?', a: 'Albert Einstein', w: ['Isaac Newton', 'Niels Bohr', 'Max Planck'] },
  { c: 'Geography', d: 3, q: 'What is the capital of New Zealand?', a: 'Wellington', w: ['Auckland', 'Christchurch', 'Queenstown'] },
  { c: 'Music', d: 3, q: 'How many symphonies did Beethoven complete?', a: '9', w: ['5', '7', '12'] },
  { c: 'Food', d: 3, q: 'Which country produces the most coffee beans in the world?', a: 'Brazil', w: ['Colombia', 'Vietnam', 'Ethiopia'] },
  { c: 'Tech', d: 3, q: 'Who co-founded Microsoft with Bill Gates?', a: 'Paul Allen', w: ['Steve Wozniak', 'Larry Page', 'Steve Ballmer'] },
  { c: 'Literature', d: 3, q: 'Who created the detective Sherlock Holmes?', a: 'Arthur Conan Doyle', w: ['Agatha Christie', 'Edgar Allan Poe', 'Raymond Chandler'] },
  { c: 'Sports', d: 3, q: 'Which city hosted the 2016 Summer Olympics?', a: 'Rio de Janeiro', w: ['Beijing', 'London', 'Tokyo'] },
  { c: 'Geography', d: 3, q: 'Which African country was formerly known as Abyssinia?', a: 'Ethiopia', w: ['Eritrea', 'Sudan', 'Somalia'] },
];

const TA = (c, q) => K.h(c, `ta:${q}`);

function buildQuestions() {
  const tier = (d) => shuffle(BANK.filter((x) => x.d === d));
  const picked = [...tier(1).slice(0, 10), ...tier(2).slice(0, 14), ...tier(3)].slice(0, MAX_QUESTIONS);
  return picked.map((x) => {
    const opts = shuffle([x.a, ...x.w]);
    return { q: x.q, o: opts, c: opts.indexOf(x.a), cat: x.c, d: x.d };
  });
}

function startQuestion(meta, qi) {
  const tv = meta.tv;
  tv.qi = qi;
  tv.reveal = null;
  tv.qstart = Date.now();
  meta.round = qi + 1;
  meta.phase = 'question';
  meta.deadline = tv.qstart + SECS[tv.qs[qi].d] * 1000;
}

const pubOf = (p, id) => ({ id, name: p.name, av: p.av });
const alive = (players) => Object.entries(players).filter(([, p]) => !(p.pub || {}).out);

function ranking(players) {
  return Object.entries(players).sort(([, a], [, b]) => {
    const A = a.pub || {}, B = b.pub || {};
    if (!!A.out !== !!B.out) return A.out ? 1 : -1;
    if (A.out && (B.outAt || 0) !== (A.outAt || 0)) return (B.outAt || 0) - (A.outAt || 0);
    if ((B.lives || 0) !== (A.lives || 0)) return (B.lives || 0) - (A.lives || 0);
    if ((B.correct || 0) !== (A.correct || 0)) return (B.correct || 0) - (A.correct || 0);
    return (A.ms || 0) - (B.ms || 0);
  }).map(([id]) => id);
}

module.exports = {
  id: 'trivia',
  min: 2,

  initMeta: () => ({ tv: { qs: [], qi: 0, lives: 3, reveal: null, qstart: 0 } }),

  async start(ctx, opts) {
    const { meta, players, code } = ctx;
    const lives = LIFE_OPTIONS.includes(+opts.lives) ? +opts.lives : 3;
    meta.tv = { qs: buildQuestions(), qi: 0, lives, reveal: null, qstart: 0 };
    meta.totalRounds = meta.tv.qs.length;
    Object.values(players).forEach((p) => { p.score = 0; setPub(p, { lives, out: false, correct: 0, ms: 0, outAt: 0 }); });
    await savePlayers(code, players);
    startQuestion(meta, 0);
  },

  stateCmds: ({ code, meta }) => [['HGETALL', TA(code, (meta.tv || {}).qi || 0)]],

  view(ctx, res, out) {
    const { meta, me, players } = ctx;
    const tv = meta.tv, ta = toObj(res[0]);
    out.lives0 = tv.lives;
    out.round = (tv.qi || 0) + 1;
    out.players.forEach((p) => { p.answered = p.id in ta; });
    if (me) {
      const mine = ta[me];
      out.me.answer = mine !== undefined ? +mine.split('|')[0] : null;
      out.me.out = !!(players[me].pub || {}).out;
    }
    if (meta.phase === 'question') {
      const x = tv.qs[tv.qi];
      out.q = { i: tv.qi, n: tv.qs.length, text: x.q, opts: x.o, cat: x.cat, d: x.d };
    }
    if (meta.phase === 'reveal') out.reveal = tv.reveal;
    if (meta.phase === 'final') out.ranking = ranking(players);
  },

  async act(ctx, b) {
    const { code, meta, pid, players } = ctx;
    if (b.type !== 'answer') throw bad('Unknown action');
    if (meta.phase !== 'question') throw bad('Not taking answers right now');
    if ((players[pid].pub || {}).out) throw bad("You're out! Enjoy the show.");
    const choice = +b.choice;
    if (![0, 1, 2, 3].includes(choice)) throw bad('Invalid choice');
    const ms = Math.max(0, Date.now() - meta.tv.qstart);
    const [added] = await pipe([['HSETNX', TA(code, meta.tv.qi), pid, `${choice}|${ms}`], ['EXPIRE', TA(code, meta.tv.qi), 6 * 3600]]);
    if (!added) throw bad('Already locked in!');
    return { ok: true };
  },

  async advance(ctx) {
    const { code, meta, players } = ctx;
    const tv = meta.tv;
    if (meta.phase === 'question') {
      const x = tv.qs[tv.qi];
      const ta = toObj((await pipe([['HGETALL', TA(code, tv.qi)]]))[0]);
      const picks = [[], [], [], []], none = [], lost = [], outNow = [];
      for (const [id, p] of alive(players)) {
        const rec = ta[id];
        const choice = rec === undefined ? -1 : +rec.split('|')[0];
        const ms = rec === undefined ? 0 : +rec.split('|')[1];
        const pub = p.pub || {};
        if (choice >= 0) picks[choice].push(pubOf(p, id)); else none.push(pubOf(p, id));
        if (choice === x.c) {
          p.score += 100;
          setPub(p, { correct: (pub.correct || 0) + 1, ms: (pub.ms || 0) + ms });
        } else {
          const lives = Math.max(0, (pub.lives || 0) - 1);
          lost.push(id);
          setPub(p, { lives, out: lives === 0, outAt: lives === 0 ? tv.qi + 1 : 0 });
          if (lives === 0) outNow.push(id);
        }
      }
      await savePlayers(code, players);
      tv.reveal = { qi: tv.qi, q: x.q, opts: x.o, c: x.c, cat: x.cat, picks, none, lost, outNow, left: alive(players).length };
      meta.phase = 'reveal';
      meta.deadline = Date.now() + REVEAL_SECS * 1000;
    } else if (meta.phase === 'reveal') {
      if (alive(players).length <= 1 || tv.qi + 1 >= tv.qs.length) { meta.phase = 'final'; meta.deadline = 0; }
      else startQuestion(meta, tv.qi + 1);
    }
  },
};

module.exports.BANK = BANK;
