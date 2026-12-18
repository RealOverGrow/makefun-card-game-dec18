'use strict';
/* Gravity Table — one rule: every card played flips whether high or low wins.
   The trick is judged under the gravity standing after the second card lands.
   Generator: 8 houses x 13 ranks x 4 traits = 416 cards;
   24 names x 12 epithets x 8 temperaments = 2,304 rivals. Authored for this entry. */

const HOUSES = [
  { name: 'Hearts', glyph: '♥', color: '#c62f45' },
  { name: 'Spades', glyph: '♠', color: '#26324a' },
  { name: 'Diamonds', glyph: '♦', color: '#d97a1f' },
  { name: 'Clubs', glyph: '♣', color: '#2e7d4f' },
  { name: 'Stars', glyph: '★', color: '#b8860b' },
  { name: 'Moons', glyph: '☾', color: '#5a4a9e' },
  { name: 'Suns', glyph: '☀', color: '#c2500f' },
  { name: 'Waves', glyph: '≈', color: '#1f6f9e' },
];
const TRAITS = [
  { id: 'burning', label: 'Burning', blurb: '+2 damage on a won trick' },
  { id: 'guarded', label: 'Guarded', blurb: 'blocks 2 damage on a lost trick' },
  { id: 'mirrored', label: 'Mirrored', blurb: 'wins tied tricks' },
  { id: 'gilded', label: 'Gilded', blurb: '+3 score on a won trick' },
];
const RANK_LABEL = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RIVAL_NAMES = ['Vesper', 'Marlowe', 'Odette', 'Casimir', 'Ines', 'Tobias', 'Sable', 'Rurik',
  'Alma', 'Fenwick', 'Noor', 'Basil', 'Cressida', 'Emric', 'Paloma', 'Silas', 'Yara', 'Osman',
  'Livia', 'Hollis', 'Mireille', 'Anton', 'Zoya', 'Percival'];
const EPITHETS = ['the Unblinking', 'of the Long Table', 'the Twice-Dealt', 'keeper of small hours',
  'the Patient Knife', 'of the Ninth Chair', 'the Soft-Spoken', 'who counts backwards',
  'the Brass Fox', 'of the Drowned Casino', 'the Last Croupier', 'who never folds first'];
const TEMPERAMENTS = [
  { id: 'bold', label: 'Bold — hunts the biggest margin', risk: 1.0, save: 0.1, wild: 0.05 },
  { id: 'cautious', label: 'Cautious — hoards extremes', risk: 0.45, save: 0.9, wild: 0.02 },
  { id: 'trickster', label: 'Trickster — plays sideways', risk: 0.7, save: 0.3, wild: 0.4 },
  { id: 'patient', label: 'Patient — wins small, often', risk: 0.55, save: 0.55, wild: 0.05 },
  { id: 'proud', label: 'Proud — never ducks a trick', risk: 0.9, save: 0.0, wild: 0.08 },
  { id: 'sly', label: 'Sly — baits the flip', risk: 0.75, save: 0.45, wild: 0.18 },
  { id: 'feral', label: 'Feral — all extremes, all-in', risk: 1.0, save: 0.0, wild: 0.3 },
  { id: 'stately', label: 'Stately — textbook gravity play', risk: 0.8, save: 0.6, wild: 0.0 },
];
const CARD_POOL_SIZE = HOUSES.length * 13 * TRAITS.length;            // 416
const RIVAL_POOL_SIZE = RIVAL_NAMES.length * EPITHETS.length * TEMPERAMENTS.length; // 2,304

/* Seeded RNG so attract mode and screenshot scenes are reproducible. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32((Date.now() % 2147483647) || 7);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) {
  const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };

function generateCard() {
  const house = Math.floor(rng() * HOUSES.length);
  const rank = 1 + Math.floor(rng() * 13);
  const trait = Math.floor(rng() * TRAITS.length);
  return { house, rank, trait, id: house * 52 + (rank - 1) * 4 + trait };
}
function generateDeck(size) {
  const seen = new Set(); const deck = [];
  while (deck.length < size) { const c = generateCard();
    if (!seen.has(c.id)) { seen.add(c.id); deck.push(c); } }
  return shuffle(deck);
}
function generateRival(round) {
  const name = pick(RIVAL_NAMES), epithet = pick(EPITHETS), temperament = pick(TEMPERAMENTS);
  return { name, epithet, temperament,
    title: `${name} ${epithet}`,
    avatar: pick(HOUSES).glyph,
    maxLife: 20 + round * 2 + Math.floor(rng() * 3) };
}
const cardName = (c) => `${RANK_LABEL[c.rank - 1]} of ${HOUSES[c.house].name} · ${TRAITS[c.trait].label}`;

/* ---------------- state ---------------- */
const S = {
  mode: 'attract',            // attract | playing | over
  gravity: 'high',            // gravity standing right now
  gravityHistory: [],
  round: 1, score: 0, streak: 0,
  you: null, rival: null, nextRival: null,
  deck: [], trick: 1, leader: 'you', turn: null,
  played: { you: null, rival: null },
  busy: false, log: [],
};
function newFighter(maxLife) {
  return { life: maxLife, maxLife, hand: [], tricks: 0, damage: 0 };
}
function startMatch(keepScore) {
  if (!keepScore) { S.score = 0; S.round = 1; S.streak = 0; }
  const rivalInfo = S.nextRival && keepScore ? S.nextRival : generateRival(S.round);
  S.nextRival = generateRival(S.round + 1);
  S.rivalInfo = rivalInfo;
  S.you = newFighter(S.you && keepScore ? Math.min(S.you.maxLife + 2, S.you.life + 8) : 24);
  if (keepScore) S.you.maxLife = Math.max(S.you.maxLife, S.you.life);
  S.rival = newFighter(rivalInfo.maxLife);
  S.deck = generateDeck(38);
  S.you.hand = S.deck.splice(0, 7);
  S.rival.hand = S.deck.splice(0, 7);
  S.gravity = rng() < 0.5 ? 'high' : 'low';
  S.gravityHistory = [S.gravity];
  S.trick = 1; S.leader = S.round % 2 ? 'you' : 'rival';
  S.played = { you: null, rival: null };
  S.log = [];
  logLine(`<b>Round ${S.round}</b> — ${rivalInfo.title} takes the far chair.`);
  logLine(`Gravity opens <b>${S.gravity.toUpperCase()} WINS</b>. Every card flips it.`);
  beginTrick();
}
function beginTrick() {
  S.played = { you: null, rival: null };
  S.turn = S.leader;
  render();
  banner(S.mode === 'attract'
    ? 'Attract duel — the table plays itself until you sit down.'
    : S.turn === 'you' ? `Trick ${S.trick}: you lead. Your card flips gravity for ${S.rivalInfo.name}.`
    : `Trick ${S.trick}: ${S.rivalInfo.name} leads…`);
  maybeAiTurn();
}
function flipGravity() {
  S.gravity = S.gravity === 'high' ? 'low' : 'high';
  S.gravityHistory.push(S.gravity);
  if (S.gravityHistory.length > 14) S.gravityHistory.shift();
  blip(S.gravity === 'high' ? 660 : 330);
}
/* Who wins if `a` (leader) meets `b` under gravity g? Returns 'a' | 'b'. */
function trickWinner(a, b, g) {
  if (a.rank === b.rank) {
    if (TRAITS[b.trait].id === 'mirrored' && TRAITS[a.trait].id !== 'mirrored') return 'b';
    return 'a';
  }
  const aHigher = a.rank > b.rank;
  return (g === 'high') === aHigher ? 'a' : 'b';
}
function playCard(who, index) {
  if (S.busy || S.turn !== who) return;
  const fighter = who === 'you' ? S.you : S.rival;
  const [card] = fighter.hand.splice(index, 1);
  if (!card) return;
  S.played[who] = card;
  flipGravity();                       // THE RULE: playing flips gravity
  logLine(`${who === 'you' ? 'You play' : S.rivalInfo.name + ' plays'} <b>${cardName(card)}</b> — gravity flips to <b>${S.gravity.toUpperCase()}</b>.`);
  if (S.played.you && S.played.rival) { S.turn = null; S.busy = true; render();
    setTimeout(resolveTrick, S.mode === 'attract' ? 650 : 900); }
  else { S.turn = who === 'you' ? 'rival' : 'you'; render();
    banner(S.mode !== 'attract' && S.turn === 'you'
      ? `Gravity is now ${S.gravity.toUpperCase()} WINS — answer the ${cardName(card)}.`
      : `${cardName(card)} lands. Gravity: ${S.gravity.toUpperCase()} WINS.`);
    maybeAiTurn(); }
}
function resolveTrick() {
  const lead = S.leader, follow = lead === 'you' ? 'rival' : 'you';
  const a = S.played[lead], b = S.played[follow];
  const winner = trickWinner(a, b, S.gravity) === 'a' ? lead : follow;
  const loser = winner === 'you' ? 'rival' : 'you';
  const winCard = S.played[winner], loseCard = S.played[loser];
  let damage = Math.max(1, Math.min(8, Math.abs(a.rank - b.rank)));
  if (TRAITS[winCard.trait].id === 'burning') damage += 2;
  if (TRAITS[loseCard.trait].id === 'guarded') damage = Math.max(0, damage - 2);
  S[loser].life -= damage;
  S[winner].tricks += 1; S[winner].damage += damage;
  let gained = 0;
  if (winner === 'you') {
    gained = a.rank + b.rank
      + (TRAITS[winCard.trait].id === 'gilded' ? 3 : 0)
      + (a.house === b.house ? 2 : 0);
    S.score += gained; S.streak += 1;
  } else S.streak = 0;
  logLine(`<b>${winner === 'you' ? 'You take' : S.rivalInfo.name + ' takes'} trick ${S.trick}</b> under ${S.gravity.toUpperCase()} — ${damage} damage${gained ? `, +${gained} score` : ''}.`);
  banner(winner === 'you'
    ? `Trick yours under ${S.gravity.toUpperCase()} WINS — ${damage} damage${gained ? `, +${gained} score` : ''}.`
    : `${S.rivalInfo.name} takes it under ${S.gravity.toUpperCase()} WINS — you lose ${damage} life.`);
  floater(loser, `-${damage}`, winner === 'you');
  render(winner);
  setTimeout(() => {
    S.busy = false;
    if (S.you.life <= 0 || S.rival.life <= 0 ||
        (S.you.hand.length === 0 && S.rival.hand.length === 0)) return endMatch();
    for (const who of ['you', 'rival'])
      while (S[who].hand.length < 7 && S.deck.length) S[who].hand.push(S.deck.pop());
    S.leader = winner; S.trick += 1;
    beginTrick();
  }, S.mode === 'attract' ? 800 : 1150);
}
function endMatch() {
  const youWin = S.rival.life <= 0 ||
    (S.you.life > 0 && (S.you.life > S.rival.life ||
      (S.you.life === S.rival.life && S.you.tricks >= S.rival.tricks)));
  S.mode = S.mode === 'attract' ? 'attract' : 'over';
  render();
  if (S.mode === 'attract') { setTimeout(() => { if (S.mode === 'attract') startMatch(false); }, 1600); return; }
  showOverlay(youWin ? 'win' : 'loss');
}
function showOverlay(kind) {
  const o = document.getElementById('overlay');
  const title = document.getElementById('overlay-title');
  const text = document.getElementById('overlay-text');
  const btn = document.getElementById('overlay-btn');
  document.getElementById('overlay-kicker').textContent =
    kind === 'title' ? 'GRAVITY TABLE' : kind === 'win' ? `ROUND ${S.round} — TRICK LEDGER CLOSED` : 'THE TABLE GOES DARK';
  if (kind === 'title') {
    title.innerHTML = 'Every card played flips<br>whether high or low wins';
    text.innerHTML = `A trick duel against generated rivals. Lead a card and gravity flips
      before your rival answers; answer a card and it flips again before the trick is judged.
      Win tricks to deal damage — the margin is the wound. Behind this card, the table is
      already playing itself: <b>${S.rivalInfo.title}</b> holds the far chair.`;
    btn.textContent = 'Take your seat';
  } else if (kind === 'win') {
    title.innerHTML = `${S.rivalInfo.name} bows<br>to the flipping table`;
    text.innerHTML = `You win round ${S.round} with <b>${Math.max(0, S.you.life)} life</b> standing,
      <b>${S.you.tricks} tricks</b> taken and a running score of <b>${S.score}</b>.
      You recover 8 life. Next chair: <b>${S.nextRival.title}</b> — ${S.nextRival.temperament.label}.`;
    btn.textContent = `Face ${S.nextRival.name} (round ${S.round + 1})`;
  } else {
    title.innerHTML = `${S.rivalInfo.name} keeps<br>the last gravity`;
    text.innerHTML = `The run ends in round ${S.round}. Final score <b>${S.score}</b>,
      ${S.you.tricks} tricks taken, ${S.you.damage} damage dealt.
      The table reshuffles its 416 cards and deals a fresh rival.`;
    btn.textContent = 'Deal a new run';
  }
  o.classList.remove('hidden');
  S.overlayKind = kind;
}
function hideOverlay() { document.getElementById('overlay').classList.add('hidden'); S.overlayKind = null; }

/* ---------------- AI ----------------
   The rival thinks one flip ahead: as leader it plays for the gravity its
   own card creates; as follower it answers under the gravity already flipped. */
function aiChoose(who) {
  const me = S[who], foe = who === 'you' ? 'rival' : 'you';
  const temper = who === 'rival' ? S.rivalInfo.temperament
    : TEMPERAMENTS[7]; // attract-mode "you" plays stately
  const leadCard = S.played[foe];
  let best = 0, bestScore = -Infinity;
  me.hand.forEach((card, i) => {
    let score;
    if (leadCard) { // follower: gravity already flipped by the lead card;
      // my card flips it once more before judging.
      const g = S.gravity === 'high' ? 'low' : 'high';
      const wins = trickWinner(leadCard, card, g) === 'b';
      const margin = Math.abs(leadCard.rank - card.rank);
      score = wins ? 10 + margin * temper.risk : -margin * 0.4 - 2;
      if (TRAITS[card.trait].id === 'burning' && wins) score += 2;
      if (TRAITS[card.trait].id === 'guarded' && !wins) score += 1.5;
      if (card.house === leadCard.house) score += 0.6;
    } else { // leader: my card flips gravity; foe must beat me under the new gravity
      const g = S.gravity === 'high' ? 'low' : 'high';
      const strength = g === 'high' ? card.rank : 14 - card.rank; // 13 = unbeatable
      score = strength * (0.55 + temper.risk * 0.6);
      if (strength >= 12) score -= temper.save * 4;  // hoard the unbeatable
      if (TRAITS[card.trait].id === 'mirrored') score += 1.2;
    }
    score += rng() * temper.wild * 14;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}
function maybeAiTurn() {
  if (S.frozen) return;
  const aiTurn = S.mode === 'attract' ? S.turn : (S.turn === 'rival' ? 'rival' : null);
  if (!aiTurn || S.busy) return;
  setTimeout(() => { if (S.turn === aiTurn && !S.busy) playCard(aiTurn, aiChoose(aiTurn)); },
    S.mode === 'attract' ? 720 : 780);
}

/* ---------------- rendering ---------------- */
const $ = (id) => document.getElementById(id);
function banner(msg) { $('banner').textContent = msg; }
function logLine(html) { S.log.push(html); if (S.log.length > 6) S.log.shift();
  $('log').innerHTML = S.log.join('<br>'); }
function floater(who, text, good) {
  const el = document.createElement('div');
  el.className = 'floater' + (good ? ' good' : ''); el.textContent = text;
  el.style.left = who === 'you' ? '300px' : '300px';
  el.style.top = who === 'you' ? '520px' : '96px';
  $('floaters').appendChild(el); setTimeout(() => el.remove(), 1300);
}
function cardEl(card, opts = {}) {
  const house = HOUSES[card.house], trait = TRAITS[card.trait];
  const el = document.createElement('div');
  el.className = 'card' + (opts.slot ? ' in-slot' : '') + (opts.cls ? ' ' + opts.cls : '');
  el.style.color = house.color;
  el.title = `${cardName(card)} — ${trait.blurb}`;
  el.innerHTML = `
    <div class="corner"><div class="rk">${RANK_LABEL[card.rank - 1]}</div><div class="hs">${house.glyph}</div></div>
    <div class="house-name">${house.name.toUpperCase()}</div>
    <div class="big-glyph">${house.glyph}</div>
    <div class="trait-tag t-${trait.id}">${trait.label}</div>
    <div class="value-tag">value ${card.rank} of 13</div>
    <div class="corner br"><div class="rk">${RANK_LABEL[card.rank - 1]}</div><div class="hs">${house.glyph}</div></div>
    ${opts.key ? `<div class="key-hint">${opts.key}</div>` : ''}`;
  return el;
}
function render(winner) {
  $('hud-round').textContent = S.round;
  $('hud-score').textContent = S.score;
  $('hud-deck').textContent = S.deck.length;
  $('hud-streak').textContent = S.streak;
  $('rival-name').textContent = S.rivalInfo.name;
  $('rival-sub').textContent = `${S.rivalInfo.epithet} · ${S.rivalInfo.temperament.label}`;
  $('rival-avatar').textContent = S.rivalInfo.avatar;
  for (const who of ['you', 'rival']) {
    const f = S[who];
    $(who + '-life-fill').style.width = Math.max(0, 100 * f.life / f.maxLife) + '%';
    $(who + '-life-num').textContent = `${Math.max(0, f.life)} / ${f.maxLife} LIFE`;
    $(who + '-stats').innerHTML = `tricks ${f.tricks}<br>dmg ${f.damage}`;
  }
  const dial = $('gravity-dial');
  dial.classList.toggle('low', S.gravity === 'low');
  $('gravity-label').textContent = S.gravity.toUpperCase() + ' WINS';
  $('gravity-sub').textContent = S.played.you && S.played.rival
    ? 'this trick is judged under ' + S.gravity.toUpperCase()
    : `next card played flips it to ${S.gravity === 'high' ? 'LOW' : 'HIGH'}`;
  $('gravity-pips').innerHTML = S.gravityHistory.map((g) =>
    g === 'high' ? '<span>▲</span>' : '<span class="lo">▼</span>').join('');
  for (const who of ['you', 'rival']) {
    const slot = $('slot-' + who); slot.innerHTML = '';
    if (S.played[who]) slot.appendChild(cardEl(S.played[who],
      { slot: true, cls: winner ? (winner === who ? 'winner' : 'loser') : '' }));
    else slot.innerHTML = `<span style="color:#cdbd97;font-style:italic;font-size:13px">${
      S.turn === who ? 'to play…' : 'waiting'}</span>`;
  }
  $('slot-you-label').textContent = S.leader === 'you' ? 'YOU · LEAD' : 'YOU';
  $('slot-rival-label').textContent = S.leader === 'rival' ? 'RIVAL · LEAD' : 'RIVAL';
  const rh = $('rival-hand'); rh.innerHTML = '';
  S.rival.hand.forEach(() => { const b = document.createElement('div');
    b.className = 'card-back'; b.textContent = '⇅'; rh.appendChild(b); });
  const yh = $('your-hand'); yh.innerHTML = '';
  const yourTurn = S.mode === 'playing' && S.turn === 'you' && !S.busy;
  S.you.hand.forEach((card, i) => {
    let cls = yourTurn ? 'playable' : 'dim';
    if (yourTurn && S.played.rival) { // preview: would this answer win after its flip?
      const g = S.gravity === 'high' ? 'low' : 'high';
      if (trickWinner(S.played.rival, card, g) === 'b') cls += ' would-win';
    }
    const el = cardEl(card, { cls, key: i + 1 });
    if (yourTurn) el.addEventListener('click', () => playCard('you', i));
    yh.appendChild(el);
  });
  $('match-stats').innerHTML =
    `trick ${S.trick} · ${S.leader === 'you' ? 'you lead' : S.rivalInfo.name + ' leads'}<br>` +
    `gravity ${S.gravity.toUpperCase()} WINS · deck ${S.deck.length} of 38<br>` +
    `pool: ${CARD_POOL_SIZE} cards · ${RIVAL_POOL_SIZE.toLocaleString()} rivals`;
  $('next-rival').innerHTML = `${S.nextRival.title}<br><i>${S.nextRival.temperament.label}</i>`;
}

/* ---------------- sound (tiny WebAudio, no assets) ---------------- */
let audioCtx = null;
function blip(freq) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(0.05, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.22);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.24);
  } catch (e) { /* silent table */ }
}

/* ---------------- input ---------------- */
function takeSeat() {
  if (S.overlayKind === 'win') { S.round += 1; hideOverlay(); S.mode = 'playing'; startMatch(true); }
  else if (S.overlayKind === 'loss') { hideOverlay(); S.mode = 'playing'; S.you = null; startMatch(false); }
  else { hideOverlay(); S.mode = 'playing'; S.you = null; startMatch(false); }
}
$('overlay-btn').addEventListener('click', takeSeat);
document.addEventListener('keydown', (e) => {
  if (S.overlayKind && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); takeSeat(); return; }
  if (e.key === 'r' || e.key === 'R') { hideOverlay(); S.mode = 'playing'; S.you = null; startMatch(false); return; }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 7 && S.mode === 'playing' && S.turn === 'you') playCard('you', n - 1);
});
function fitStage() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  $('stage').style.transform = `scale(${s})`;
}
addEventListener('resize', fitStage); fitStage();

/* ---------------- boot: attract mode auto-starts ----------------
   Hash scenes (#title/#play/#win/#loss) seed the same engine into a fixed
   state for screenshots; normal load is the live attract duel + title. */
function boot() {
  const scene = location.hash.replace('#', '');
  if (scene) { rng = mulberry32(20261218); S.frozen = true; }
  S.mode = 'attract';
  startMatch(false);
  if (scene === 'title') {
    // seat the attract duel mid-trick so the table is visibly live behind the title
    S.played.rival = S.rival.hand.splice(aiChoose('rival'), 1)[0]; flipGravity();
    S.played.you = S.you.hand.splice(aiChoose('you'), 1)[0]; flipGravity();
    S.leader = 'rival'; S.turn = null; S.busy = true;
    logLine(`${S.rivalInfo.name} leads <b>${cardName(S.played.rival)}</b> — gravity flips.`);
    logLine(`The Tablekeeper answers <b>${cardName(S.played.you)}</b> — judged under <b>${S.gravity.toUpperCase()}</b>.`);
    render(); showOverlay('title');
  } else if (scene === 'play') {
    S.mode = 'playing'; S.score = 47; S.streak = 2; S.round = 3;
    S.you.life = 17; S.rival.life = 11; S.you.tricks = 4; S.rival.tricks = 3;
    S.you.damage = 13; S.rival.damage = 7; S.trick = 8;
    S.leader = 'rival'; S.turn = 'rival'; S.log = [`<b>Round 3</b> — ${S.rivalInfo.title} holds the far chair.`, 'Gravity opened <b>HIGH WINS</b>. Every card flips it.']; S.played = { you: null, rival: null };
    const idx = aiChoose('rival');
    S.played.rival = S.rival.hand.splice(idx, 1)[0]; flipGravity(); S.turn = 'you';
    logLine(`${S.rivalInfo.name} leads <b>${cardName(S.played.rival)}</b> — gravity flips to <b>${S.gravity.toUpperCase()}</b>.`);
    banner(`Gravity is now ${S.gravity.toUpperCase()} WINS — gold-ringed answers take the trick.`);
    render();
  } else if (scene === 'win' || scene === 'loss') {
    S.mode = 'playing'; S.score = scene === 'win' ? 132 : 86; S.round = scene === 'win' ? 3 : 2;
    S.you.tricks = 7; S.rival.tricks = 5; S.you.damage = 24; S.rival.damage = 17;
    S.you.life = scene === 'win' ? 9 : 0; S.rival.life = scene === 'win' ? 0 : 6;
    S.played.you = S.you.hand.splice(0, 1)[0];
    S.played.rival = S.rival.hand.splice(0, 1)[0];
    flipGravity(); S.turn = null; S.busy = true;
    render(scene === 'win' ? 'you' : 'rival');
    showOverlay(scene);
  } else {
    showOverlay('title');
  }
}
boot();
