// run: node test/logic.test.js
const L = require('../logic.js');
const assert = require('assert');
let n = 0;
function ok(name, fn) { fn(); n++; console.log('ok', name); }

ok('plain genres', () => {
  const p = L.parseQuery('romance comedy');
  assert.deepStrictEqual(p.genres.sort(), ['Comedy', 'Romance']);
  assert.strictEqual(p.like, null);
});
ok('mood words', () => {
  const p = L.parseQuery('something funny and short');
  assert(p.genres.includes('Comedy'));
  assert.strictEqual(p.maxEp, 14);
});
ok('slice of life phrase not split', () => {
  const p = L.parseQuery('chill slice of life');
  assert(p.genres.includes('Slice of Life'));
  assert.strictEqual(p.maxEp, null);
});
ok('isekai tag', () => {
  const p = L.parseQuery('isekai');
  assert.deepStrictEqual(p.tags, ['Isekai']);
  assert.strictEqual(L.hasFilters(p), true);
});
ok('like title', () => {
  assert.strictEqual(L.parseQuery('like frieren').like, 'frieren');
  assert.strictEqual(L.parseQuery('something like attack on titan').like, 'attack on titan');
  assert.strictEqual(L.parseQuery('anime similar to one piece').like, 'one piece');
});
ok('"i like funny" is a mood not a title', () => {
  const p = L.parseQuery('i like funny anime');
  assert.strictEqual(p.like, null);
  assert(p.genres.includes('Comedy'));
});
ok('movie', () => {
  const p = L.parseQuery('action movie');
  assert.strictEqual(p.format, 'MOVIE');
  assert.strictEqual(p.maxEp, null);
});
ok('90s and old', () => {
  const p = L.parseQuery('90s');
  assert.strictEqual(p.yearFrom, 1990); assert.strictEqual(p.yearTo, 1999);
  assert.deepStrictEqual(L.parseQuery('sad old anime').genres, ['Drama']);
});
ok('surprise / empty text', () => {
  assert.strictEqual(L.parseQuery('surprise me').surprise, true);
  assert.strictEqual(L.hasFilters(L.parseQuery('')), false);
  assert.strictEqual(L.hasFilters(L.parseQuery('asdf qwer')), false);
});
ok('query shape', () => {
  const p = L.parseQuery('dark samurai movie');
  const q = L.buildPageQuery(p, 0);
  assert(q.query.includes('genre_in: $genres') === false);
  assert(q.query.includes('tag_in: $tags'));
  assert.strictEqual(q.variables.format, 'MOVIE');
  assert.strictEqual(q.variables.isAdult, false);
  const q2 = L.buildPageQuery(L.parseQuery('90s'), 0);
  assert.strictEqual(q2.variables.yearFrom, 19900101);
  assert.strictEqual(q2.variables.yearTo, 19991231);
  const q3 = L.buildPageQuery(L.parseQuery('romance comedy'), 1);
  assert.deepStrictEqual(q3.variables.genres, ['Romance']);
});
ok('rank filters long shows & adult', () => {
  const p = L.parseQuery('short');
  const list = [
    { id: 1, episodes: 12, averageScore: 80, popularity: 1000, genres: [], tags: [] },
    { id: 2, episodes: 100, averageScore: 90, popularity: 1000, genres: [], tags: [] },
    { id: 3, episodes: 12, averageScore: 85, popularity: 1000, isAdult: true },
    { id: 1, episodes: 12, averageScore: 80, popularity: 1000, genres: [], tags: [] },
  ];
  const r = L.rankMedia(p, list, () => 0.5);
  assert.deepStrictEqual(r.map(x => x.id), [1]);
});
ok('higher score wins at same popularity', () => {
  const p = L.parseQuery('action');
  const list = [
    { id: 1, averageScore: 70, popularity: 5000, genres: ['Action'], tags: [] },
    { id: 2, averageScore: 88, popularity: 5000, genres: ['Action'], tags: [] },
  ];
  assert.strictEqual(L.rankMedia(p, list, () => 0.5)[0].id, 2);
});
ok('clean description', () => {
  const d = L.cleanDescription('Hello<br><br>world (Source: Manga) [Written by x]');
  assert.strictEqual(d, 'Hello world');
});
ok('why text', () => {
  const p = L.parseQuery('romance comedy');
  const w = L.whyText(p, { genres: ['Comedy', 'Drama', 'Romance'], tags: [] });
  assert.deepStrictEqual(w, ['comedy', 'romance']);
});

ok('fuzzy title matching', () => {
  assert.strictEqual(L.titleSim('attack on titian', 'Attack on Titan') > 0.9, true);
  assert.strictEqual(L.titleSim('attack on titian', 'Attack on Titan Season 2') < 0.72, true);
  const terms = L.fallbackTerms('attack on titian');
  assert(terms.includes('attack on'));
  const hit = L.bestTitleMatch('attack on titian', [
    { id: 1, title: { english: 'Attack on Titan', romaji: 'Shingeki no Kyojin' }, synonyms: ['AoT'] },
    { id: 2, title: { english: 'Attack on Titan Season 2', romaji: 'Shingeki no Kyojin Season 2' } },
  ]);
  assert.strictEqual(hit.media.id, 1);
  assert.strictEqual(L.bestTitleMatch('zzzz qqqq', [{ id: 1, title: { english: 'Attack on Titan' } }]), null);
});

ok('"i want like shincahn" reads as a like-title, typos included', () => {
  assert.strictEqual(L.parseQuery('i want like shincahn').like, 'shincahn');
  assert.strictEqual(L.parseQuery('i want something like frieren').like, 'frieren');
  assert.strictEqual(L.parseQuery('anime like one piece').like, 'one piece');
  assert.strictEqual(L.parseQuery('recommend me anime like death note').like, 'death note');
  assert.strictEqual(L.parseQuery('i like funny anime').like, null);
  assert.strictEqual(L.parseQuery('shincahn').like, 'shincahn');
  assert.strictEqual(L.titleSim('shincahn', 'Crayon Shin-chan') > 0.8, true);
  assert.strictEqual(L.titleSim('shinchan', 'Crayon Shin-chan') > 0.8, true);
  const g = L.commonTitleMatch('shincahn', 0.8);
  assert(g && g.title === 'Crayon Shin-chan');
});

ok('mochi can talk about a named show', () => {
  // "tell me about X" / "what's X about" / "more like X" pick the show out
  assert.strictEqual(L.namedSubject('tell me about shinchan'), 'shinchan');
  assert.strictEqual(L.namedSubject("what's cowboy bebop about"), 'cowboy bebop');
  assert.strictEqual(L.namedSubject('more like frieren'), 'frieren');
  assert.strictEqual(L.namedSubject('how many episodes is frieren'), 'frieren');
  assert.strictEqual(L.namedSubject('more like that'), null);
  assert.strictEqual(L.namedSubject('more like 2'), null);
  assert.strictEqual(L.namedSubject('tell me about it'), null);
  assert.strictEqual(L.namedSubject('tell me about the cast'), null);
  // title words are not eaten as mood tags
  const p = L.parseQuery('tell me about cowboy bebop');
  assert.strictEqual(p.like, 'cowboy bebop');
  assert.deepStrictEqual(p.tags, []);
  // the take mentions facts, story and cast
  const m = {
    title: { english: 'Shin Chan', romaji: 'Crayon Shin-chan' }, format: 'TV', seasonYear: 1992,
    status: 'RELEASING', averageScore: 78, popularity: 20650, genres: ['Comedy', 'Ecchi', 'Slice of Life'],
    tags: [{ name: 'Slapstick', rank: 80, isMediaSpoiler: false }],
    studios: { nodes: [{ name: 'Shin-Ei Animation' }] },
    description: 'A five-year-old named Shin gets into trouble. More text here.',
  };
  const chars = [{ name: 'Shinnosuke Nohara', role: 'MAIN' }, { name: 'Misae Nohara', role: 'MAIN' }];
  const take = L.mochiTake(m, chars, { typed: 'shinvhan', corrected: true, wantRecs: true });
  assert(take.includes('1992 TV show'));
  assert(take.includes('Shin-Ei Animation'));
  assert(take.includes('78/100'));
  assert(take.includes('A five-year-old'));
  assert(take.includes('Shinnosuke Nohara and Misae Nohara'));
  assert(!take.includes('ecchi'), take);
  assert(take.includes('👇'));
  const q = L.buildMediaInfoQuery(966);
  assert(q.query.includes('characters(perPage: 10)'));
  assert.strictEqual(q.variables.id, 966);
});

ok('character names are not turned into genre tags', () => {
  // "draken" used to be spell-checked into the "Dragons" tag
  assert.deepStrictEqual(L.parseQuery('draken').tags, []);
  assert.deepStrictEqual(L.parseQuery('dracken').tags, []);
  assert.strictEqual(L.parseQuery('dracken').like, null);
  const ch = {
    id: 145345,
    name: { full: 'Ken Ryuuguji', alternative: ['Draken (ドラケン)', 'Kenny'] },
    description: "Draken is [Mikey's](https://anilist.co/character/145341) best friend. He is tall.",
    favourites: 6992,
  };
  assert.deepStrictEqual(L.altNames(ch), ['Draken', 'Kenny']);
  assert(L.spellingVariants('dracken').includes('draken'));
  const hit = L.bestCharMatch('dracken', [ch]);
  assert(hit && hit.score >= 0.8);
  const take = L.mochiCharTake(ch, { title: { english: 'Tokyo Revengers' } }, { typed: 'dracken', fromContext: true });
  assert(take.includes('you mean Draken'), take);
  assert(take.includes('Tokyo Revengers'), take);
  assert(take.includes("Mikey's best friend"), take);
  assert(take.includes('7k'), take);
  assert(!take.includes('](http'), take);
});

ok('reads free-form sentences', () => {
  const p = L.parseQuery('anime about a girl who becomes a demon slayer');
  assert.strictEqual(p.like, null);
  assert(p.tags.includes('Demons'));
  assert(p.leftovers.includes('girl') && p.leftovers.includes('slayer'), JSON.stringify(p.leftovers));
  const hit = L.textScore(p, { title: { english: 'Demon Slayer', romaji: 'Kimetsu no Yaiba' }, genres: ['Action'], tags: [{ name: 'Demons' }], description: 'A girl becomes a demon slayer to save her family.' });
  const miss = L.textScore(p, { title: { english: 'K-On!' }, genres: ['Comedy'], tags: [{ name: 'Music' }], description: 'Four girls start a band after school.' });
  assert(hit > miss && hit > 5, 'hit ' + hit + ' miss ' + miss);
  assert(L.parseQuery('funy rommance').genres.sort().join() === 'Comedy,Romance');
  assert(L.parseQuery('anime where the mc is op').softTags.includes('Super Power'));
  assert(L.parseQuery('i want a cozy show with friends').softTags.includes('Found Family'));
  assert.deepStrictEqual(L.parseQuery('like frieren').leftovers, []);
});

ok('chat follow-ups are understood', () => {
  const has = { hasResults: true };
  const none = { hasResults: false };
  assert.strictEqual(L.parseIntent('another one', has).type, 'more');
  assert.strictEqual(L.parseIntent('shorter', has).type, 'refine');
  assert.strictEqual(L.parseIntent('shorter', has).patch.maxEp, 13);
  assert.strictEqual(L.parseIntent('funnier', has).patch.addGenres[0], 'Comedy');
  assert.deepStrictEqual(L.parseIntent('why that one', has), { type: 'detail', index: null });
  assert.deepStrictEqual(L.parseIntent('tell me about 2', has), { type: 'detail', index: 2 });
  assert.strictEqual(L.parseIntent('more like that', has).type, 'similar');
  assert.deepStrictEqual(L.parseIntent('not 2', has), { type: 'reject', index: 2 });
  assert.strictEqual(L.parseIntent('no', has).type, 'reject');
  assert.strictEqual(L.parseIntent('thanks', has).type, 'thanks');
  assert.strictEqual(L.parseIntent('hello', has).type, 'greeting');
  assert.strictEqual(L.parseIntent('short funny romance', has).type, 'search');
  assert.strictEqual(L.parseIntent('shorter', none).type, 'search');
  assert.strictEqual(L.parseIntent('like frieren', has).type, 'search');
  assert.strictEqual(L.parseIntent('spill the tea ☕', has).type, 'tea');
  assert.strictEqual(L.parseIntent('any gossip?', none).type, 'tea');
  assert.strictEqual(L.parseIntent('drama anime', has).type, 'search');
  const nr = L.parseIntent('no more romance', has);
  assert(nr.type === 'refine' && nr.patch.removeGenres.includes('Romance') && !nr.patch.addGenres.includes('Romance'));
});

(async () => {
  // live smoke: the generated queries must be accepted by anilist
  const post = async (q) => {
    const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) });
    return r.json();
  };
  for (const text of ['short funny romance', 'dark samurai', 'isekai', 'sad 90s', 'action movie', 'underrated fantasy', 'surprise me']) {
    const p = L.parseQuery(text);
    let data = null;
    for (let level = 0; level < 4; level++) {
      const j = await post(L.buildPageQuery(p, level));
      if (j.errors) throw new Error(text + ' -> ' + JSON.stringify(j.errors));
      if (!data) data = j;
      const media = j.data.Page.media;
      if (L.rankMedia(p, media).length) { data = j; break; }
    }
    const ranked = L.rankMedia(p, data.data.Page.media);
    assert(ranked.length > 0, text + ' returned nothing');
    console.log('live', JSON.stringify(text), '->', ranked.slice(0, 2).map(m => m.title.romaji).join(' | '));
    n++;
  }
  const s = await post(L.buildLikeSearch('Frieren'));
  if (s.errors) throw new Error(JSON.stringify(s.errors));
  const rq = await post(L.buildRecsQuery(s.data.Media.id));
  if (rq.errors) throw new Error(JSON.stringify(rq.errors));
  const recs = L.rankMedia(L.parseQuery('like frieren'), rq.data.Media.recommendations.nodes.map(x => x.mediaRecommendation), () => 0.5);
  assert(recs.length > 0);
  console.log('live like frieren ->', recs.slice(0, 3).map(m => m.title.romaji).join(' | '));
  n++;
  // a typo'd "like" title should still find the real show
  for (const typo of ['attack on titian', 'attak on titan', 'frierin']) {
    let best = null;
    for (const term of L.fallbackTerms(typo).slice(0, 5)) {
      const d = await post(L.buildTitleSearch(term));
      if (d.errors) throw new Error(term + ' -> ' + JSON.stringify(d.errors));
      const m = L.bestTitleMatch(typo, d.data.Page.media);
      if (m && (!best || m.score > best.score)) best = m;
      if (best && best.score >= 0.9) break;
    }
    if (!best || best.score < 0.8) {
      const d = await post(L.buildPopularTitles());
      if (d.errors) throw new Error(JSON.stringify(d.errors));
      const m = L.bestTitleMatch(typo, L.popularList(d.data), 0.78);
      if (m && (!best || m.score > best.score)) best = m;
    }
    assert(best, 'typo fallback found nothing for ' + typo);
    console.log('live typo', JSON.stringify(typo), '->', best.media.title.english || best.media.title.romaji, best.score.toFixed(2));
    n++;
  }
  // free-form asks: one pool fetch, matched by synopsis/tags/title
  const pd = await post(L.buildPoolQueries());
  if (pd.errors) throw new Error(JSON.stringify(pd.errors));
  const poolMedia = L.poolList(pd.data);
  assert(poolMedia.length > 100, 'pool too small: ' + poolMedia.length);
  for (const text of ['anime about a girl who becomes a demon slayer', 'anime about kids trapped in a video game', 'anime about a detective who solves impossible murders']) {
    const p = L.parseQuery(text);
    const ranked = L.rankMedia(p, poolMedia, () => 0.5);
    assert(ranked.length > 0);
    console.log('live free text', JSON.stringify(text), '->', ranked.slice(0, 3).map(m => (m.title.english || m.title.romaji)).join(' | '));
    n++;
  }
  console.log('\n' + n + ' checks passed');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
