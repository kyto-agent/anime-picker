// turns plain english ("short funny romance", "dark samurai", "like frieren")
// into anilist filters, and ranks what comes back. works in browser + node.
(function (root) {
  const GENRE_WORDS = [
    ['slice of life', 'Slice of Life'], ['sci-fi', 'Sci-Fi'], ['science fiction', 'Sci-Fi'],
    ['action', 'Action'], ['adventure', 'Adventure'], ['comedy', 'Comedy'],
    ['drama', 'Drama'], ['fantasy', 'Fantasy'], ['horror', 'Horror'],
    ['mystery', 'Mystery'], ['romance', 'Romance'], ['sports', 'Sports'],
    ['supernatural', 'Supernatural'], ['thriller', 'Thriller'], ['psychological', 'Psychological'],
    ['mecha', 'Mecha'], ['music', 'Music'], ['musical', 'Music'],
  ];
  const TAG_WORDS = [
    ['isekai', 'Isekai'], ['another world', 'Isekai'], ['reincarnated', 'Isekai'],
    ['time travel', 'Time Loop'], ['time loop', 'Time Loop'],
    ['vampire', 'Vampire'], ['zombie', 'Zombie'], ['zombies', 'Zombie'],
    ['cyberpunk', 'Cyberpunk'], ['post-apocalyptic', 'Post-Apocalyptic'], ['post apocalyptic', 'Post-Apocalyptic'],
    ['apocalypse', 'Post-Apocalyptic'], ['samurai', 'Samurai'], ['ninja', 'Ninja'],
    ['pirate', 'Pirates'], ['pirates', 'Pirates'], ['cooking', 'Food'], ['food', 'Food'],
    ['detective', 'Detective'], ['mafia', 'Mafia'], ['yakuza', 'Yakuza'],
    ['gambling', 'Gambling'], ['video game', 'Video Games'], ['video games', 'Video Games'], ['gaming', 'Video Games'],
    ['virtual world', 'Virtual World'], ['survival', 'Survival'], ['space', 'Space'],
    ['superpower', 'Super Power'], ['superpowers', 'Super Power'], ['super power', 'Super Power'],
    ['found family', 'Found Family'], ['coming of age', 'Coming of Age'],
    ['female lead', 'Female Protagonist'], ['female protagonist', 'Female Protagonist'],
    ['male lead', 'Male Protagonist'], ['school', 'School'], ['high school', 'School'],
    ['school club', 'School Club'], ['idol', 'Idol'], ['band', 'Band'],
    ['historical', 'Historical'], ['war', 'War'], ['military', 'Military'],
    ['parody', 'Parody'], ['gore', 'Gore'], ['tragedy', 'Tragedy'],
    ['dragons', 'Dragons'], ['demons', 'Demons'], ['ghosts', 'Ghost'], ['magic', 'Magic'],
  ];
  // vibe words: a genre plus sometimes a soft tag that nudges ranking, never blocks results
  const MOOD_WORDS = [
    ['funny', { g: ['Comedy'] }], ['fun', { g: ['Comedy'] }], ['laugh', { g: ['Comedy'] }],
    ['hilarious', { g: ['Comedy'] }], ['humour', { g: ['Comedy'] }], ['humor', { g: ['Comedy'] }],
    ['sad', { g: ['Drama'], soft: ['Tragedy'] }], ['cry', { g: ['Drama'], soft: ['Tragedy'] }],
    ['emotional', { g: ['Drama'], soft: ['Tragedy'] }], ['tearjerker', { g: ['Drama'], soft: ['Tragedy'] }],
    ['scary', { g: ['Horror'] }], ['creepy', { g: ['Horror'] }], ['spooky', { g: ['Horror'] }],
    ['chill', { g: ['Slice of Life'], soft: ['Iyashikei'] }], ['cozy', { g: ['Slice of Life'], soft: ['Iyashikei'] }],
    ['relaxing', { g: ['Slice of Life'], soft: ['Iyashikei'] }], ['calm', { g: ['Slice of Life'], soft: ['Iyashikei'] }],
    ['wholesome', { g: ['Slice of Life'], soft: ['Iyashikei', 'Found Family'] }],
    ['comforting', { g: ['Slice of Life'], soft: ['Iyashikei'] }],
    ['romantic', { g: ['Romance'] }], ['love', { g: ['Romance'] }],
    ['dark', { soft: ['Tragedy', 'Gore'] }], ['gritty', { soft: ['Tragedy', 'Gore'] }], ['grim', { soft: ['Tragedy', 'Gore'] }],
    ['epic', { g: ['Action', 'Adventure'] }], ['hype', { g: ['Action'] }], ['intense', { g: ['Thriller'] }],
    ['suspense', { g: ['Thriller'] }], ['mysterious', { g: ['Mystery'] }], ['mindfuck', { g: ['Psychological'], soft: ['Time Loop'] }],
    ['twist', { g: ['Psychological'] }], ['whodunit', { g: ['Mystery'] }],
    ['space', { g: ['Sci-Fi'], soft: ['Space'] }], ['magical', { g: ['Fantasy'] }],
    ['fighting', { g: ['Action'] }], ['fight', { g: ['Action'] }], ['sword', { soft: ['Swordplay'] }], ['swords', { soft: ['Swordplay'] }],
    ['short', { maxEp: 14, label: 'short (14 eps or less)' }],
    ['quick', { maxEp: 14, label: 'short (14 eps or less)' }],
    ['long', { minEp: 26, label: 'long (26+ eps)' }], ['binge', { minEp: 26, label: 'long (26+ eps)' }],
    ['movie', { format: 'MOVIE', label: 'movie' }], ['film', { format: 'MOVIE', label: 'movie' }],
    ['new', { yearFrom: 2023, label: 'from 2023 on' }], ['recent', { yearFrom: 2022, label: 'from 2022 on' }],
    ['latest', { yearFrom: 2024, label: 'from 2024 on' }],
    ['old', { yearTo: 2010, label: 'from 2010 or earlier' }], ['classic', { yearTo: 2012, label: 'from 2012 or earlier' }],
    ['retro', { yearTo: 2005, label: 'from 2005 or earlier' }],
    ['90s', { yearFrom: 1990, yearTo: 1999, label: 'the 90s' }], ['80s', { yearFrom: 1980, yearTo: 1989, label: 'the 80s' }],
    ['2000s', { yearFrom: 2000, yearTo: 2009, label: 'the 2000s' }],
    ['popular', { popular: true, label: 'popular' }], ['famous', { popular: true, label: 'popular' }],
    ['best', { popular: true, label: 'popular' }], ['top', { popular: true, label: 'popular' }],
    ['underrated', { underrated: true, label: 'underrated' }], ['hidden gem', { underrated: true, label: 'underrated' }],
    ['under appreciated', { underrated: true, label: 'underrated' }],
  ];

  function uniq(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); }

  function parseQuery(input) {
    const raw = String(input || '').trim();
    const text = ' ' + raw.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ') + ' ';
    const p = {
      raw: raw, genres: [], tags: [], softTags: [], format: null,
      maxEp: null, minEp: null, yearFrom: null, yearTo: null,
      popular: false, underrated: false, surprise: false, like: null, labels: [],
    };
    // "like frieren" / "something like frieren" / "similar to ..." goes down a separate path.
    // "i like funny anime" is a mood, not a title, so plain "like" only counts at the start.
    const liked = raw.match(/\b(?:similar to|same vibe as|in the vein of)\s+(.{2,60})$/i)
      || raw.match(/^\s*(?:something |anime |shows? |suggestions? )?like\s+(.{2,60})$/i);
    if (liked) {
      p.like = liked[1].replace(/[?.!]+$/, '').trim();
      p.labels.push('similar to ' + p.like);
    }
    if (/\b(surprise me|random|anything|whatever|you pick|idk|dont know|don t know|no idea)\b/.test(text)) {
      p.surprise = true;
      p.labels.push('surprise pick');
    }
    let used = text;
    function eat(phrase) {
      const needle = ' ' + phrase.replace('-', ' ') + ' ';
      const hay = used.replace(/-/g, ' ');
      if (hay.indexOf(' ' + phrase.replace(/-/g, ' ') + ' ') !== -1) {
        used = hay.split(' ' + phrase.replace(/-/g, ' ') + ' ').join(' ');
        return true;
      }
      return false;
    }
    // longer phrases first so "high school" doesn't also match just "school"
    const all = []
      .concat(MOOD_WORDS.map(function (w) { return { k: w[0], kind: 'mood', v: w[1] }; }))
      .concat(GENRE_WORDS.map(function (w) { return { k: w[0], kind: 'genre', v: w[1] }; }))
      .concat(TAG_WORDS.map(function (w) { return { k: w[0], kind: 'tag', v: w[1] }; }))
      .sort(function (a, b) { return b.k.length - a.k.length; });

    for (const w of all) {
      if (!eat(w.k)) continue;
      if (w.kind === 'genre') { p.genres.push(w.v); p.labels.push(w.v); }
      else if (w.kind === 'tag') { p.tags.push(w.v); p.labels.push(w.v); }
      else {
        const v = w.v;
        if (v.g) { v.g.forEach(function (g) { p.genres.push(g); }); }
        if (v.soft) { v.soft.forEach(function (t) { p.softTags.push(t); }); }
        if (v.maxEp) p.maxEp = p.maxEp ? Math.min(p.maxEp, v.maxEp) : v.maxEp;
        if (v.minEp) p.minEp = p.minEp ? Math.max(p.minEp, v.minEp) : v.minEp;
        if (v.format) p.format = v.format;
        if (v.yearFrom) p.yearFrom = Math.max(p.yearFrom || 0, v.yearFrom);
        if (v.yearTo) p.yearTo = Math.min(p.yearTo || 9999, v.yearTo);
        if (v.popular) p.popular = true;
        if (v.underrated) p.underrated = true;
        if (v.label) p.labels.push(v.label);
        else if (w.k !== 'love' && w.k !== 'fun' && w.k !== 'fight') p.labels.push(w.k);
      }
    }
    p.genres = uniq(p.genres);
    p.softTags = uniq(p.softTags).filter(function (t) { return p.tags.indexOf(t) === -1; });
    p.labels = uniq(p.labels);
    // a movie is already short, don't fight it with minEp/maxEp
    if (p.format === 'MOVIE') { p.maxEp = null; p.minEp = null; }
    return p;
  }

  function hasFilters(p) {
    return !!(p.genres.length || p.tags.length || p.format || p.yearFrom || p.yearTo || p.popular || p.underrated);
  }

  const FIELDS = `
    id
    title { romaji english }
    description
    genres
    tags { name rank isMediaSpoiler }
    episodes
    duration
    format
    seasonYear
    averageScore
    popularity
    siteUrl
    coverImage { large }
    studios(isMain: true) { nodes { name } }
    relations { edges { relationType } }
  `;

  function buildPageQuery(p, level) {
    const vars = { page: 1, perPage: 50 };
    const args = ['type: $type', 'isAdult: $isAdult', 'sort: $sort'];
    vars.type = 'ANIME';
    vars.isAdult = false;
    vars.sort = p.underrated ? ['SCORE_DESC'] : (p.popular ? ['POPULARITY_DESC'] : ['SCORE_DESC']);
    if (level < 2) {
      if (p.genres.length) { vars.genres = level === 0 ? p.genres : p.genres.slice(0, 1); args.push('genre_in: $genres'); }
      if (level === 0 && p.tags.length) { vars.tags = [p.tags[0]]; args.push('tag_in: $tags'); }
    }
    if (p.format && level < 2) { vars.format = p.format; args.push('format: $format'); }
    if (level < 3) {
      if (p.yearFrom) { vars.yearFrom = p.yearFrom * 10000 + 101; args.push('startDate_greater: $yearFrom'); }
      if (p.yearTo) { vars.yearTo = p.yearTo * 10000 + 1231; args.push('startDate_lesser: $yearTo'); }
    }
    // anilist 400s on declared-but-unused variables, so declare only what the query uses
    const decl = ['$page: Int', '$perPage: Int', '$type: MediaType', '$isAdult: Boolean', '$sort: [MediaSort]', '$score: Int'];
    if (vars.genres) decl.push('$genres: [String]');
    if (vars.tags) decl.push('$tags: [String]');
    if (vars.format) decl.push('$format: MediaFormat');
    if (vars.yearFrom) decl.push('$yearFrom: FuzzyDateInt');
    if (vars.yearTo) decl.push('$yearTo: FuzzyDateInt');
    args.push('averageScore_greater: $score');
    vars.score = p.underrated ? 74 : 60;
    return {
      query: 'query(' + decl.join(', ') + '){ Page(page: $page, perPage: $perPage) { pageInfo { total } media(' + args.join(', ') + ') { ' + FIELDS + ' } } }',
      variables: vars,
    };
  }

  function buildLikeSearch(title) {
    return {
      query: 'query($search: String){ Media(search: $search, type: ANIME, isAdult: false, sort: SEARCH_MATCH) { id title { romaji english } } }',
      variables: { search: title },
    };
  }

  // fuzzier title matching for the "like X" box: people type "attack on titian",
  // anilist's own search only wants real words, so we try shorter pieces and
  // spell-check the results ourselves.
  function normTitle(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function lev(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = [];
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }
  function titleSim(query, candidate) {
    const q = normTitle(query), c = normTitle(candidate);
    if (!q || !c) return 0;
    if (q === c) return 1;
    let s = 1 - lev(q, c) / Math.max(q.length, c.length);
    if (c.indexOf(q) === 0) s = Math.max(s, 0.9);
    // a single-word ask ("frierin") can match one word inside a longer title
    // ("Sousou no Frieren", "Frieren: Beyond Journey's End")
    if (q.indexOf(' ') === -1) {
      c.split(' ').forEach(function (w) { if (w.length >= 3) s = Math.max(s, 1 - lev(q, w) / Math.max(q.length, w.length)); });
    }
    return s;
  }
  function fallbackTerms(title) {
    const words = normTitle(title).split(' ').filter(Boolean);
    const out = [];
    function add(t) { t = t.replace(/\s+/g, ' ').trim(); if (t.length >= 3 && out.indexOf(t) === -1) out.push(t); }
    const n = words.length;
    if (n > 1) {
      // drop one word at a time, later words first ("attack on titian" -> "attack on")
      for (let i = n - 1; i >= 0; i--) add(words.filter(function (_, j) { return j !== i; }).join(' '));
      add(words.slice(0, Math.max(1, Math.ceil(n / 2))).join(' '));
      add(words[0]);
    }
    const longest = words.slice().sort(function (a, b) { return b.length - a.length; })[0];
    if (longest) add(longest);
    return out;
  }
  function bestTitleMatch(query, list, minScore) {
    minScore = minScore == null ? 0.72 : minScore;
    let best = null;
    (list || []).forEach(function (m) {
      if (!m || !m.title) return;
      const titles = [m.title.english, m.title.romaji, m.title.native].concat(m.synonyms || []).filter(Boolean);
      titles.forEach(function (t) {
        const s = titleSim(query, t);
        if (s >= minScore && (!best || s > best.score)) best = { media: m, score: s, matchedOn: t };
      });
    });
    return best;
  }

  function buildTitleSearch(term) {
    return {
      query: 'query($search: String){ Page(perPage: 25) { media(search: $search, type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) { id title { romaji english native } synonyms popularity } } }',
      variables: { search: term },
    };
  }

  // no search term -> the most popular anime, used as a spelling net for one-word typos
  function buildPopularTitles() {
    const blk = 'media(type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) { id title { romaji english native } synonyms popularity }';
    return {
      query: 'query{ p1: Page(page: 1, perPage: 50) { ' + blk + ' } p2: Page(page: 2, perPage: 50) { ' + blk + ' } }',
      variables: {},
    };
  }
  function popularList(data) {
    if (!data) return [];
    return ((data.p1 && data.p1.media) || []).concat((data.p2 && data.p2.media) || []);
  }

  function buildRecsQuery(id) {
    return {
      query: 'query($id: Int!){ Media(id: $id) { recommendations(perPage: 25, sort: RATING_DESC) { nodes { rating mediaRecommendation { ' + FIELDS + ' isAdult } } } } }',
      variables: { id: id },
    };
  }

  function cleanDescription(desc) {
    if (!desc) return '';
    return String(desc)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\(Source:[^)]*\)/gi, '')
      .replace(/\(Written by[^)]*\)/gi, '')
      .replace(/\[Written by[^\]]*\]/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function passesEp(p, m) {
    const ep = m.episodes || 0;
    if (p.maxEp && ep && ep > p.maxEp) return false;
    if (p.minEp && (!ep || ep < p.minEp)) return false;
    return true;
  }

  function scoreOf(p, m, rnd) {
    const tags = (m.tags || []).map(function (t) { return t.name; });
    let s = (m.averageScore || 65);
    // nudge toward things people actually know, unless they asked for hidden gems
    const pop = m.popularity || 0;
    if (!p.underrated) s += Math.min(8, Math.log10(pop + 10) * 1.6);
    (m.genres || []).forEach(function (g) { if (p.genres.indexOf(g) !== -1) s += 6; });
    (m.tags || []).forEach(function (t) { if (p.tags.indexOf(t.name) !== -1 && !t.isMediaSpoiler) s += 8; });
    p.softTags.forEach(function (t) { if (tags.indexOf(t) !== -1) s += 5; });
    if (p.popular) s += Math.min(10, Math.log10(pop + 10) * 2);
    if (p.underrated) {
      if (pop > 15000 && pop < 300000) s += 9; else if (pop >= 300000) s -= 4;
    }
    if (p.surprise) s += (rnd() - 0.5) * 22;
    // recaps / music videos / one-off specials make weak picks unless someone asked for a movie
    if (!p.format && (m.format === 'SPECIAL' || m.format === 'MUSIC')) s -= 10;
    // don't hand someone season 4 when they haven't seen season 1
    if (!p.wantsSequel) {
      const rel = ((m.relations && m.relations.edges) || []).map(function (e) { return e.relationType; });
      if (rel.indexOf('PREQUEL') !== -1) s -= 22;
      const t = ((m.title && (m.title.english || m.title.romaji)) || '');
      if (/\b(season \d|\d(?:nd|rd|th) season|final season|part \d|\(ge\)|kanketsu|kouhan|the final\b)/i.test(t)) s -= 8;
    }
    return s;
  }

  function rankMedia(p, list, rnd) {
    rnd = rnd || Math.random;
    const seen = {};
    return (list || [])
      .filter(function (m) { return m && !m.isAdult && m.id; })
      .filter(function (m) { if (seen[m.id]) return false; seen[m.id] = 1; return true; })
      .filter(function (m) { return passesEp(p, m); })
      .map(function (m) { return { media: m, _s: scoreOf(p, m, rnd) }; })
      .sort(function (a, b) { return b._s - a._s; })
      .map(function (x) { return x.media; });
  }

  // for the "why this one" line on a card
  function whyText(p, m) {
    const bits = [];
    (m.genres || []).forEach(function (g) { if (p.genres.indexOf(g) !== -1 && bits.indexOf(g.toLowerCase()) === -1) bits.push(g.toLowerCase()); });
    const tags = (m.tags || []).map(function (t) { return t.name; });
    p.tags.concat(p.softTags).forEach(function (t) { if (tags.indexOf(t) !== -1 && bits.indexOf(t.toLowerCase()) === -1) bits.push(t.toLowerCase()); });
    return bits.slice(0, 3);
  }

  const api = { parseQuery: parseQuery, hasFilters: hasFilters, buildPageQuery: buildPageQuery, buildLikeSearch: buildLikeSearch, buildTitleSearch: buildTitleSearch, buildPopularTitles: buildPopularTitles, popularList: popularList, buildRecsQuery: buildRecsQuery, rankMedia: rankMedia, cleanDescription: cleanDescription, whyText: whyText, FIELDS: FIELDS, normTitle: normTitle, lev: lev, titleSim: titleSim, fallbackTerms: fallbackTerms, bestTitleMatch: bestTitleMatch };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AnimeLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
