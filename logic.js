// turns plain english ("short funny romance", "dark samurai", "like frieren",
// "anime about a girl who becomes a demon slayer") into anilist filters and
// ranks what comes back. works in browser + node.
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
    ['isekai', 'Isekai'], ['another world', 'Isekai'], ['other world', 'Isekai'], ['reincarnated', 'Isekai'],
    ['time travel', 'Time Loop'], ['time loop', 'Time Loop'],
    ['vampire', 'Vampire'], ['vampires', 'Vampire'], ['zombie', 'Zombie'], ['zombies', 'Zombie'],
    ['cyberpunk', 'Cyberpunk'], ['post-apocalyptic', 'Post-Apocalyptic'], ['post apocalyptic', 'Post-Apocalyptic'],
    ['apocalypse', 'Post-Apocalyptic'], ['samurai', 'Samurai'], ['ninja', 'Ninja'], ['ninjas', 'Ninja'],
    ['pirate', 'Pirates'], ['pirates', 'Pirates'], ['cooking', 'Food'], ['food', 'Food'], ['chef', 'Food'],
    ['detective', 'Detective'], ['mafia', 'Mafia'], ['yakuza', 'Yakuza'],
    ['gambling', 'Gambling'], ['video game', 'Video Games'], ['video games', 'Video Games'], ['gaming', 'Video Games'],
    ['virtual world', 'Virtual World'], ['survival', 'Survival'], ['space', 'Space'], ['spaceship', 'Space'],
    ['superpower', 'Super Power'], ['superpowers', 'Super Power'], ['super power', 'Super Power'],
    ['found family', 'Found Family'], ['coming of age', 'Coming of Age'],
    ['female lead', 'Female Protagonist'], ['female protagonist', 'Female Protagonist'],
    ['male lead', 'Male Protagonist'], ['school', 'School'], ['high school', 'School'], ['highschool', 'School'],
    ['school club', 'School Club'], ['idol', 'Idol'], ['band', 'Band'],
    ['historical', 'Historical'], ['war', 'War'], ['military', 'Military'],
    ['parody', 'Parody'], ['gore', 'Gore'], ['tragedy', 'Tragedy'],
    ['dragons', 'Dragons'], ['dragon', 'Dragons'], ['demons', 'Demons'], ['demon', 'Demons'],
    ['ghosts', 'Ghost'], ['ghost', 'Ghost'], ['magic', 'Magic'], ['magical', 'Magic'],
    ['anti hero', 'Anti-Hero'], ['antihero', 'Anti-Hero'], ['villain', 'Anti-Hero'], ['villainess', 'Villainess'],
    ['time manipulation', 'Time Manipulation'], ['rebirth', 'Reincarnation'], ['reincarnation', 'Reincarnation'],
    ['death game', 'Death Game'], ['battle royale', 'Battle Royale'], ['dystopia', 'Dystopian'], ['dystopian', 'Dystopian'],
    ['martial arts', 'Martial Arts'], ['guns', 'Guns'], ['swordplay', 'Swordplay'],
    ['steampunk', 'Steampunk'], ['kaiju', 'Kaiju'], ['dinosaurs', 'Dinosaurs'], ['dinosaur', 'Dinosaurs'],
    ['vikings', 'Vikings'], ['viking', 'Vikings'], ['cowboys', 'Cowboys'], ['cowboy', 'Cowboys'],
    ['maid', 'Maids'], ['maids', 'Maids'], ['angels', 'Angels'], ['gods', 'Gods'], ['god', 'Gods'],
    ['youkai', 'Youkai'], ['mermaid', 'Mermaid'], ['witches', 'Witch'], ['witch', 'Witch'],
    ['hacking', 'Software Development'], ['programming', 'Software Development'], ['software', 'Software Development'],
    ['android', 'Cyborg'], ['robots', 'Robots'], ['robot', 'Robots'], ['artificial intelligence', 'Artificial Intelligence'],
    ['ai', 'Artificial Intelligence'], ['philosophy', 'Philosophy'], ['philosophical', 'Philosophy'],
    ['college', 'College'], ['university', 'College'], ['office', 'Work'], ['office job', 'Work'],
    ['family', 'Family Life'], ['marriage', 'Marriage'], ['love triangle', 'Love Triangle'],
    ['cheating', 'Cheating'], ['bullying', 'Bullying'], ['revenge', 'Revenge'], ['betrayal', 'Revenge'],
    ['assassin', 'Assassins'], ['assassins', 'Assassins'], ['hitman', 'Assassins'],
    ['prison', 'Prison'], ['police', 'Police'], ['crime', 'Crime'], ['conspiracy', 'Conspiracy'],
    ['politics', 'Politics'], ['religion', 'Religion'], ['age gap', 'Age Gap'],
    ['music', 'Music'], ['idols', 'Idol'], ['acting', 'Acting'], ['filmmaking', 'Filmmaking'],
    ['photography', 'Photography'], ['calligraphy', 'Calligraphy'], ['fashion', 'Fashion'], ['crafts', 'Crafts'],
    ['anime', ''], ['otaku', 'Otaku Culture'], ['cosplay', 'Cosplay'],
  ];
  // vibe words: a genre plus sometimes a soft tag that nudges ranking, never blocks results
  const MOOD_WORDS = [
    ['funny', { g: ['Comedy'] }], ['fun', { g: ['Comedy'] }], ['laugh', { g: ['Comedy'] }],
    ['hilarious', { g: ['Comedy'] }], ['humour', { g: ['Comedy'] }], ['humor', { g: ['Comedy'] }],
    ['slapstick', { g: ['Comedy'], soft: ['Slapstick'] }], ['silly', { g: ['Comedy'], soft: ['Surreal Comedy'] }],
    ['sad', { g: ['Drama'], soft: ['Tragedy'] }], ['cry', { g: ['Drama'], soft: ['Tragedy'] }],
    ['emotional', { g: ['Drama'], soft: ['Tragedy'] }], ['tearjerker', { g: ['Drama'], soft: ['Tragedy'] }],
    ['heartbreaking', { g: ['Drama'], soft: ['Tragedy'] }], ['depressing', { soft: ['Tragedy'] }],
    ['scary', { g: ['Horror'] }], ['creepy', { g: ['Horror'] }], ['spooky', { g: ['Horror'] }],
    ['terrifying', { g: ['Horror'] }], ['frightening', { g: ['Horror'] }],
    ['chill', { g: ['Slice of Life'], soft: ['Iyashikei'] }], ['cozy', { g: ['Slice of Life'], soft: ['Iyashikei'] }],
    ['cosy', { g: ['Slice of Life'], soft: ['Iyashikei'] }], ['relaxing', { g: ['Slice of Life'], soft: ['Iyashikei'] }],
    ['calm', { g: ['Slice of Life'], soft: ['Iyashikei'] }], ['peaceful', { g: ['Slice of Life'], soft: ['Iyashikei'] }],
    ['wholesome', { g: ['Slice of Life'], soft: ['Iyashikei', 'Found Family'] }],
    ['comforting', { g: ['Slice of Life'], soft: ['Iyashikei'] }], ['healing', { g: ['Slice of Life'], soft: ['Iyashikei'] }],
    ['cute', { soft: ['Cute Girls Doing Cute Things'] }], ['girls doing cute things', { soft: ['Cute Girls Doing Cute Things'] }],
    ['romantic', { g: ['Romance'] }], ['love', { g: ['Romance'] }], ['romcom', { g: ['Romance', 'Comedy'] }],
    ['rom com', { g: ['Romance', 'Comedy'] }], ['romantic comedy', { g: ['Romance', 'Comedy'] }],
    ['dark', { soft: ['Tragedy', 'Gore'] }], ['gritty', { soft: ['Tragedy', 'Gore'] }], ['grim', { soft: ['Tragedy', 'Gore'] }],
    ['dark fantasy', { g: ['Fantasy'], soft: ['Tragedy', 'Gore'] }],
    ['epic', { g: ['Action', 'Adventure'] }], ['hype', { g: ['Action'] }], ['intense', { g: ['Thriller'] }],
    ['suspense', { g: ['Thriller'] }], ['mysterious', { g: ['Mystery'] }], ['mindfuck', { g: ['Psychological'], soft: ['Time Loop'] }],
    ['mind blowing', { g: ['Psychological'], soft: ['Memory Manipulation'] }], ['mind bending', { g: ['Psychological'] }],
    ['twist', { g: ['Psychological'] }], ['whodunit', { g: ['Mystery'] }], ['murder mystery', { g: ['Mystery'], soft: ['Crime'] }],
    ['space', { g: ['Sci-Fi'], soft: ['Space'] }], ['magical', { g: ['Fantasy'] }],
    ['fighting', { g: ['Action'] }], ['fight', { g: ['Action'] }], ['battles', { g: ['Action'] }],
    ['sword', { soft: ['Swordplay'] }], ['swords', { soft: ['Swordplay'] }],
    ['overpowered', { g: ['Action'], soft: ['Super Power'] }], ['op mc', { g: ['Action'], soft: ['Super Power'] }],
    ['op main', { g: ['Action'], soft: ['Super Power'] }], ['op', { g: ['Action'], soft: ['Super Power'] }], ['strong mc', { g: ['Action'], soft: ['Super Power'] }],
    ['friends', { soft: ['Found Family'] }], ['friendship', { soft: ['Found Family'] }],
    ['strong lead', { g: ['Action'], soft: ['Super Power'] }], ['super strong', { g: ['Action'], soft: ['Super Power'] }],
    ['shounen', { g: ['Action'], soft: ['Shounen'] }], ['shonen', { g: ['Action'], soft: ['Shounen'] }],
    ['shoujo', { soft: ['Shoujo'] }], ['shojo', { soft: ['Shoujo'] }], ['seinen', { soft: ['Seinen'] }],
    ['seinen', { soft: ['Seinen'] }], ['josei', { soft: ['Josei'] }],
    ['deep', { soft: ['Philosophy', 'Drama'] }], ['thought provoking', { soft: ['Philosophy'] }],
    ['weird', { soft: ['Surreal Comedy', 'Psychological'] }], ['trippy', { soft: ['Surreal Comedy', 'Psychological'] }],
    ['confusing', { g: ['Psychological'] }], ['makes you think', { soft: ['Philosophy'] }],
    ['short', { maxEp: 14, label: 'short (14 eps or less)' }],
    ['quick', { maxEp: 14, label: 'short (14 eps or less)' }],
    ['long', { minEp: 26, label: 'long (26+ eps)' }], ['binge', { minEp: 26, label: 'long (26+ eps)' }],
    ['movie', { format: 'MOVIE', label: 'movie' }], ['film', { format: 'MOVIE', label: 'movie' }],
    ['new', { yearFrom: 2023, label: 'from 2023 on' }], ['recent', { yearFrom: 2022, label: 'from 2022 on' }],
    ['latest', { yearFrom: 2024, label: 'from 2024 on' }],
    ['old', { yearTo: 2010, label: 'from 2010 or earlier' }], ['classic', { yearTo: 2012, label: 'from 2012 or earlier' }],
    ['retro', { yearTo: 2005, label: 'from 2005 or earlier' }],
    ['90s', { yearFrom: 1990, yearTo: 1999, label: 'the 90s' }], ['80s', { yearFrom: 1980, yearTo: 1989, label: 'the 80s' }],
    ['2000s', { yearFrom: 2000, yearTo: 2009, label: 'the 2000s' }], ['2010s', { yearFrom: 2010, yearTo: 2019, label: 'the 2010s' }],
    ['popular', { popular: true, label: 'popular' }], ['famous', { popular: true, label: 'popular' }],
    ['best', { popular: true, label: 'popular' }], ['top', { popular: true, label: 'popular' }],
    ['underrated', { underrated: true, label: 'underrated' }], ['hidden gem', { underrated: true, label: 'underrated' }],
    ['under appreciated', { underrated: true, label: 'underrated' }],
  ];

  // filler words that carry no taste signal, so they never count as "content words"
  // the user wanted matched against a synopsis
  const STOPWORDS = ('a an the and or but if of to in on at by for from with without into onto over under about ' +
    'is are was were be been being am do does did have has had having ' +
    'i me my mine we us our you your he him his she her they them their it its this that these those ' +
    'who whom whose which what when where why how ' +
    'can could will would should may might must shall ' +
    'not no yes so very really just too also more most much many some any all each every other another such ' +
    'like likes liked want wants wanted need needs needed ' +
    'watch watching see seeing find finding show showing tell telling give giving suggest suggestion suggestions recommend recommendation recommendations ' +
    'please pls plz hey hi hello ok okay yeah yep ' +
    'something anything someone anyone somewhere thing things stuff kind sort type ' +
    'anime animé series show shows cartoon cartoons film films movie movies ' +
    'good great nice cool awesome best better feel feels feeling vibe vibes mood ' +
    'plot plots character characters people person ' +
    'about around where when who which that this ' +
    'make makes making made get gets got getting go goes going went ' +
    'there here then than now ever never always still even ' +
    'long time new old watchable ' +
    'in mood for looking search looking ' +
    'have having has had ' +
    'idk dunno maybe probably ' +
    'one ones lot lots bit little ' +
    'i\'m im ive i\'ve dont don\'t doesnt doesn\'t didnt didn\'t cant can\'t wont won\'t ' +
    'mc protagonist lead').split(/\s+/);
  const STOP = {};
  STOPWORDS.forEach(function (w) { if (w) STOP[w] = 1; });

  function uniq(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); }

  function parseQuery(input) {
    const raw = String(input || '').trim();
    const text = ' ' + raw.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ') + ' ';
    const p = {
      raw: raw, genres: [], tags: [], softTags: [], format: null,
      maxEp: null, minEp: null, yearFrom: null, yearTo: null,
      popular: false, underrated: false, surprise: false, like: null, labels: [],
      leftovers: [],
    };
    // "like frieren" / "something like frieren" / "i want something like frieren"
    // all go down a separate path. "i like funny anime" is a mood, not a title, so
    // a bare "like" after "i" does not count.
    const liked = raw.match(/\b(?:similar to|same vibe as|in the vein of|reminds? me of)\s+(.{2,60})$/i)
      || raw.match(/^\s*(?:i\s+(?:really\s+)?(?:want|wanna|would\s+like|need|feel\s+like)\s+(?:(?:to\s+)?watch\s+)?|(?:can\s+you\s+|could\s+you\s+|pls\s+|please\s+)?(?:suggest|recommend|find|give|show)(?:\s+me)?\s+)?(?:something\s+|some\s+|anime\s+|shows?\s+|stuff\s+|anything\s+|suggestions?\s+)?like\s+(.{2,60})$/i);
    if (liked) {
      p.like = (liked[1] || liked[2] || '').replace(/[?.!]+$/, '').trim();
      p.labels.push('similar to ' + p.like);
    }
    if (/\b(surprise me|random|anything|whatever|you pick|idk|dont know|don t know|no idea)\b/.test(text)) {
      p.surprise = true;
      p.labels.push('surprise pick');
    }
    // a known show name sitting inside a short ask ("tell me about cowboy bebop",
    // "is death note good"): title words like "cowboy" must not be eaten as tags.
    let namedGram = null;
    if (!p.like) {
      const wraw = normTitle(raw).split(' ').filter(Boolean);
      if (wraw.length <= 7) {
        for (let n = 3; n >= 2 && !namedGram; n--) {
          for (let i = 0; i + n <= wraw.length; i++) {
            const gram = wraw.slice(i, i + n).join(' ');
            if (gram.replace(/ /g, '') === 'yourname' && normTitle(raw) !== gram) continue;
            if (commonTitleMatch(gram, 0.99)) { namedGram = gram; break; }
          }
        }
      }
      if (namedGram) {
        p.like = namedGram;
        p.labels.push('similar to ' + namedGram);
      }
    }
    let used = text;
    if (namedGram) {
      used = used.replace(new RegExp(' ' + namedGram.split(' ').join('[\\s-]+') + ' '), ' ');
    }
    function eat(phrase) {
      const needle = phrase.replace(/-/g, ' ');
      const hay = used.replace(/-/g, ' ');
      if (hay.indexOf(' ' + needle + ' ') !== -1) {
        used = hay.split(' ' + needle + ' ').join(' ');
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

    function apply(w) {
      if (w.kind === 'genre') { p.genres.push(w.v); p.labels.push(w.v); }
      else if (w.kind === 'tag') { if (w.v) { p.tags.push(w.v); p.labels.push(w.v); } }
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

    for (const w of all) {
      if (!eat(w.k)) continue;
      apply(w);
    }

    // fuzzy pass on the words that are left: typos like "rommance" or "funy"
    // still land on a dictionary word instead of being thrown away.
    if (!p.like) {
      let tokens = used.split(' ').filter(function (t) { return t.length >= 4; });
      const fuzz = [];
      const eatenToks = {};
      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        if (STOP[t]) continue;
        let bestKey = null, bestD = 99;
        for (let j = 0; j < all.length; j++) {
          const k = all[j].k;
          if (k.indexOf(' ') !== -1) continue;
          if (Math.abs(k.length - t.length) > 1) continue;
          // near misses have to start with the same letter, and only long words
          // get two typos of room. "draken" is a character's name, not "dragon".
          if (k[0] !== t[0]) continue;
          const d = lev(t, k);
          if (d < bestD && d <= (k.length >= 8 ? 2 : 1)) { bestD = d; bestKey = all[j]; }
        }
        if (bestKey) { fuzz.push(bestKey); eatenToks[t] = 1; }
      }
      if (fuzz.length) {
        const seen = {};
        fuzz.forEach(function (w) { if (!seen[w.k]) { seen[w.k] = 1; apply(w); } });
        used = tokens.filter(function (t) { return !STOP[t] && !eatenToks[t]; }).join(' ');
      }
    }

    // whatever is left over is the part of the sentence the dictionary did not
    // recognise. we keep it and match it against titles, synopsis and tags later.
    const left = used.split(' ').filter(function (t) { return t.length >= 3 && !STOP[t] && !/^\d+$/.test(t); });
    p.leftovers = p.like ? [] : uniq(left);
    // "shincahn" or "i want attack on titian" without the word "like": if what's
    // left over is a near miss for a well-known title, treat it as "like X".
    if (!p.like && p.leftovers.length && p.leftovers.length <= 3) {
      const guess = commonTitleMatch(p.leftovers.join(' '), 0.85);
      if (guess) {
        p.like = p.leftovers.join(' ');
        p.leftovers = [];
        p.labels.push('similar to ' + p.like);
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
    status
    averageScore
    popularity
    siteUrl
    coverImage { large }
    studios(isMain: true) { nodes { name } }
    relations { edges { relationType } }
    externalLinks { site url type }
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
    vars.score = p.underrated ? 74 : (p.softTags.length || p.leftovers.length ? 55 : 60);
    return {
      query: 'query(' + decl.join(', ') + '){ Page(page: $page, perPage: $perPage) { pageInfo { total } media(' + args.join(', ') + ') { ' + FIELDS + ' } } }',
      variables: vars,
    };
  }

  // one request that pulls a broad candidate pool (popular + well rated) so a
  // free-form sentence can be matched against synopses and tags locally.
  function buildPoolQueries() {
    const blk = 'media(type: ANIME, isAdult: false, sort: $sort) { ' + FIELDS + ' }';
    return {
      query: 'query{ pop1: Page(page: 1, perPage: 50) { media(type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) { ' + FIELDS + ' } } ' +
        'pop2: Page(page: 2, perPage: 50) { media(type: ANIME, isAdult: false, sort: [POPULARITY_DESC]) { ' + FIELDS + ' } } ' +
        'top1: Page(page: 1, perPage: 50) { media(type: ANIME, isAdult: false, sort: [SCORE_DESC]) { ' + FIELDS + ' } } ' +
        'top2: Page(page: 2, perPage: 50) { media(type: ANIME, isAdult: false, sort: [SCORE_DESC]) { ' + FIELDS + ' } } }',
      variables: {},
    };
  }
  function poolList(data) {
    if (!data) return [];
    function g(k) { return (data[k] && data[k].media) || []; }
    return g('pop1').concat(g('pop2'), g('top1'), g('top2'));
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
    let prev2 = null, prev = [];
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        // swapped neighbours are one typo, not two ("shincahn" -> "shinchan")
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
        }
      }
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  function titleSim(query, candidate) {
    const q = normTitle(query), c = normTitle(candidate);
    if (!q || !c) return 0;
    if (q === c) return 1;
    let s = 1 - lev(q, c) / Math.max(q.length, c.length);
    if (c.indexOf(q) === 0) s = Math.max(s, 0.9);
    // read it without the spaces too, so "shinchan" and "crayonshinchan" line up
    const qj = q.replace(/ /g, ''), cj = c.replace(/ /g, '');
    if (qj !== q || cj !== c) s = Math.max(s, 1 - lev(qj, cj) / Math.max(qj.length, cj.length));
    // a single-word ask ("frierin") can match one word inside a longer title
    // ("Sousou no Frieren", "Frieren: Beyond Journey's End"), or two words run
    // together ("Shin-chan" -> "shinchan")
    if (q.indexOf(' ') === -1) {
      const w = c.split(' ');
      w.forEach(function (x) { if (x.length >= 3) s = Math.max(s, 1 - lev(q, x) / Math.max(q.length, x.length)); });
      for (let i = 0; i + 1 < w.length; i++) {
        const pair = w[i] + w[i + 1];
        if (pair.length >= 4) s = Math.max(s, 1 - lev(q, pair) / Math.max(q.length, pair.length));
      }
    }
    return s;
  }
  // one-word names people actually type for famous shows ("shinchan", "demonslayer").
  // a spelling net for when anilist's own search comes back with nothing.
  const COMMON_ALIASES = [
    ['shinchan', 'Crayon Shin-chan'], ['doraemon', 'Doraemon'], ['gintama', 'Gintama'],
    ['onepiece', 'One Piece'], ['naruto', 'Naruto'], ['bleach', 'Bleach'],
    ['fairytail', 'Fairy Tail'], ['demonslayer', 'Demon Slayer: Kimetsu no Yaiba'],
    ['kimetsunoyaiba', 'Demon Slayer: Kimetsu no Yaiba'], ['jujutsukaisen', 'Jujutsu Kaisen'],
    ['attackontitan', 'Attack on Titan'], ['shingekinokyojin', 'Attack on Titan'],
    ['hunterxhunter', 'Hunter x Hunter'], ['deathnote', 'Death Note'], ['dragonball', 'Dragon Ball'],
    ['detectiveconan', 'Detective Conan'], ['conan', 'Detective Conan'], ['pokemon', 'Pokemon'],
    ['digimon', 'Digimon Adventure'], ['spyfamily', 'Spy x Family'], ['chainsawman', 'Chainsaw Man'],
    ['onepunchman', 'One Punch Man'], ['mobpsycho', 'Mob Psycho 100'], ['sololeveling', 'Solo Leveling'],
    ['haikyuu', 'Haikyuu!!'], ['kuroko', "Kuroko's Basketball"], ['slamdunk', 'Slam Dunk'],
    ['sailormoon', 'Bishoujo Senshi Sailor Moon'], ['steinsgate', 'Steins;Gate'],
    ['codegeass', 'Code Geass: Hangyaku no Lelouch'], ['fmab', 'Fullmetal Alchemist: Brotherhood'],
    ['konosuba', 'KonoSuba'], ['rezero', 'Re:Zero kara Hajimeru Isekai Seikatsu'],
    ['tokyoghoul', 'Tokyo Ghoul'], ['blackclover', 'Black Clover'], ['drstone', 'Dr. Stone'],
    ['mha', 'Boku no Hero Academia'], ['myheroacademia', 'Boku no Hero Academia'],
    ['inuyasha', 'InuYasha'], ['ranma', 'Ranma 1/2'], ['yuyuhakusho', 'Yuu Yuu Hakusho'],
    ['rurounikenshin', 'Rurouni Kenshin'], ['samuraichamploo', 'Samurai Champloo'],
    ['cowboybebop', 'Cowboy Bebop'], ['evangelion', 'Neon Genesis Evangelion'],
    ['neongenesisevangelion', 'Neon Genesis Evangelion'], ['frieren', 'Sousou no Frieren'],
    ['berserk', 'Berserk'], ['monster', 'Monster'], ['jojo', 'JoJo no Kimyou na Bouken'],
    ['gundam', 'Kidou Senshi Gundam'], ['yourname', 'Kimi no Na wa.'],
    ['spiritedaway', 'Sen to Chihiro no Kamikakushi'], ['totoro', 'Tonari no Totoro'],
    ['princessmononoke', 'Mononoke Hime'], ['howlsmovingcastle', 'Howl no Ugoku Shiro'],
    ['suzumiya', 'Suzumiya Haruhi no Yuuutsu'], ['clannad', 'CLANNAD'],
    ['anohana', 'Ano Hi Mita Hana no Namae wo Bokutachi wa Mada Shiranai.'],
    ['violetevergarden', 'Violet Evergarden'], ['madeinabyss', 'Made in Abyss'],
    ['erased', 'Boku dake ga Inai Machi'], ['noragami', 'Noragami'], ['fruitsbasket', 'Fruits Basket'],
    ['kaguya', 'Kaguya-sama wa Kokurasetai'], ['horimiya', 'Horimiya'], ['toradora', 'Toradora!'],
    ['yourlieinapril', 'Shigatsu wa Kimi no Uso'], ['silentvoice', 'Koe no Katachi'],
    ['akame', 'Akame ga Kill!'], ['parasyte', 'Kiseijuu: Sei no Kakuritsu'],
    ['tokyorevengers', 'Tokyo Revengers'], ['bluelock', 'Blue Lock'],
    ['sao', 'Sword Art Online'], ['swordartonline', 'Sword Art Online'],
    ['aot', 'Attack on Titan'], ['jjk', 'Jujutsu Kaisen'], ['hxh', 'Hunter x Hunter'],
    ['opm', 'One Punch Man'], ['kny', 'Demon Slayer: Kimetsu no Yaiba'],
  ];
  function commonTitleMatch(query, minScore) {
    minScore = minScore == null ? 0.8 : minScore;
    const q = normTitle(query).replace(/ /g, '');
    if (!q) return null;
    let best = null;
    for (let i = 0; i < COMMON_ALIASES.length; i++) {
      const k = COMMON_ALIASES[i][0];
      let s;
      if (q === k) s = 1;
      else if (k.length <= 3 || q.length <= 3) s = 0;
      else s = 1 - lev(q, k) / Math.max(q.length, k.length);
      if (s >= minScore && (!best || s > best.score)) best = { title: COMMON_ALIASES[i][1], score: s };
    }
    return best;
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

  function buildCharactersQuery(id) {
    return {
      query: 'query($id: Int!){ Media(id: $id) { id title { romaji english } characters(perPage: 4) { edges { role node { name { full } } } } } }',
      variables: { id: id },
    };
  }

  function buildTrendingQuery() {
    return {
      query: 'query{ Page(page: 1, perPage: 25) { media(type: ANIME, isAdult: false, sort: [TRENDING_DESC]) { ' + FIELDS + ' } } }',
      variables: {},
    };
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
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\(Source:[^)]*\)/gi, '')
      .replace(/\(Written by[^)]*\)/gi, '')
      .replace(/\[Written by[^\]]*\]/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // --- free-text matching: score a title by how much of the user's leftover
  // words show up in its name, tags, genres and synopsis.
  function stem(t) {
    t = String(t || '').toLowerCase();
    if (t.length > 4 && /ies$/.test(t)) return t.slice(0, -3) + 'y';
    if (t.length > 4 && /(es|s)$/.test(t) && !/ss$/.test(t)) return t.slice(0, -1);
    if (t.length > 5 && /ing$/.test(t)) return t.slice(0, -3);
    if (t.length > 5 && /ed$/.test(t)) return t.slice(0, -2);
    return t;
  }
  function wordsOf(s) { return normTitle(s).split(' ').filter(Boolean); }
  function wordHit(parts, tok) {
    for (let i = 0; i < parts.length; i++) {
      const w = parts[i];
      if (w === tok) return true;
      if (tok.length >= 4 && w.length >= 4) {
        if (w.indexOf(tok) === 0 || tok.indexOf(w) === 0) return true;
        if (Math.abs(w.length - tok.length) <= 1 && lev(w, tok) <= 1) return true;
      }
    }
    return false;
  }
  // small synonym net for common descriptive words, so "kids" can match
  // "children"/"boy" and "trapped" can match "captive" in a synopsis.
  const SYNONYMS = {
    kid: ['child', 'children', 'boy', 'girl', 'teen', 'student', 'young'],
    kids: ['child', 'children', 'boy', 'girl', 'teen', 'student', 'young'],
    trapped: ['captive', 'stuck', 'prison', 'confined', 'imprison', 'lock', 'cannot leave'],
    trap: ['captive', 'stuck', 'prison', 'confined'],
    murder: ['kill', 'killed', 'serial killer', 'death', 'corpse'],
    murders: ['murder', 'kill', 'serial killer'],
    solve: ['investigate', 'uncover', 'mystery', 'deduce'],
    solves: ['investigate', 'uncover', 'deduce'],
    impossible: ['supernatural', 'genius', 'gifted'],
    fight: ['battle', 'duel', 'combat', 'war'],
    fights: ['battle', 'duel', 'combat'],
    op: ['strong', 'powerful', 'overpowered'],
    strong: ['powerful', 'overpowered', 'invincible'],
    friends: ['friendship', 'companion', 'nakama'],
    family: ['sister', 'brother', 'parent', 'mother', 'father', 'daughter', 'son'],
    pirate: ['crew', 'ship', 'sailor'],
    pirates: ['crew', 'ship', 'sailor'],
    robot: ['mecha', 'android', 'machine'],
    robots: ['mecha', 'android', 'machine'],
    magic: ['sorcery', 'spell', 'mage', 'witch'],
    school: ['student', 'classroom', 'academy'],
    revenge: ['avenge', 'vendetta'],
    sad: ['cry', 'tears', 'tragic', 'sorrow'],
    funny: ['comedy', 'laugh', 'joke', 'gag'],
  };

  function textScore(p, m) {
    if (!p.leftovers || !p.leftovers.length) return 0;
    const titles = [m.title && m.title.english, m.title && m.title.romaji].filter(Boolean).join(' ');
    const titleParts = wordsOf(titles).map(stem);
    const tags = (m.tags || []).map(function (t) { return t.name; });
    const tagParts = wordsOf(tags.join(' ')).map(stem);
    const genreParts = wordsOf((m.genres || []).join(' ')).map(stem);
    const descParts = wordsOf(cleanDescription(m.description)).map(stem);
    function weight(tok) {
      if (wordHit(titleParts, tok)) return 7;
      if (wordHit(tagParts, tok)) return 5;
      if (wordHit(genreParts, tok)) return 4;
      if (wordHit(descParts, tok)) return 2.5;
      return 0;
    }
    let total = 0;
    for (let i = 0; i < p.leftovers.length; i++) {
      const raw = p.leftovers[i];
      const tok = stem(raw);
      if (tok.length < 3) continue;
      let best = weight(tok);
      if (!best) {
        const syns = SYNONYMS[raw] || SYNONYMS[tok] || [];
        for (let j = 0; j < syns.length; j++) {
          const h = weight(stem(syns[j]));
          if (h) { best = Math.max(best, h * 0.7); break; }
        }
      }
      total += best;
    }
    return Math.min(total, 45);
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
    const freeText = !!(p.leftovers && p.leftovers.length);
    if (freeText) s = s * 0.35 + 26;
    // nudge toward things people actually know, unless they asked for hidden gems
    const pop = m.popularity || 0;
    if (!p.underrated) s += Math.min(8, Math.log10(pop + 10) * 1.6);
    (m.genres || []).forEach(function (g) { if (p.genres.indexOf(g) !== -1) s += 6; });
    (m.tags || []).forEach(function (t) { if (p.tags.indexOf(t.name) !== -1 && !t.isMediaSpoiler) s += 8; });
    p.softTags.forEach(function (t) { if (tags.indexOf(t) !== -1) s += 5; });
    // when the broad pool is mixed in, a title that ignores what was asked for
    // must not outrank one that actually fits it just because its score is higher
    if (p.genres.length && !(m.genres || []).some(function (g) { return p.genres.indexOf(g) !== -1; })) s -= 22;
    if (p.tags.length && !(m.tags || []).some(function (t) { return p.tags.indexOf(t.name) !== -1; })) s -= 22;
    if (p.format && m.format !== p.format) s -= 20;
    if (p.yearFrom && m.seasonYear && m.seasonYear < p.yearFrom) s -= 20;
    if (p.yearTo && m.seasonYear && m.seasonYear > p.yearTo) s -= 20;
    if (freeText) s += textScore(p, m) * 2.2;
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
    if (p.leftovers && p.leftovers.length) {
      const hay = wordsOf([m.title && m.title.english, m.title && m.title.romaji, tags.join(' '), (m.genres || []).join(' '), cleanDescription(m.description)].filter(Boolean).join(' '));
      p.leftovers.forEach(function (w) {
        if (bits.length >= 3) return;
        if (wordHit(hay, stem(w)) && bits.indexOf(w.toLowerCase()) === -1) bits.push(w.toLowerCase());
      });
    }
    return bits.slice(0, 3);
  }

  function streamingLinks(m) {
    const seen = {};
    return ((m && m.externalLinks) || []).filter(function (l) {
      if (!l || l.type !== 'STREAMING' || !l.url || !l.site || seen[l.site]) return false;
      seen[l.site] = 1; return true;
    }).map(function (l) { return { site: l.site, url: l.url }; });
  }

  // --- chat brain: decide whether a new message is a fresh ask or a follow-up
  // ("another", "shorter", "why that one", "tell me about 2", "more like that").
  function refineOf(input) {
    const m = ' ' + String(input || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
    const labels = [];
    const patch = { addGenres: [], addSoft: [], addTags: [], removeGenres: [], removeSoft: [], removeTags: [] };
    function hit(re, label) { if (re.test(m)) { labels.push(label); return true; } return false; }
    if (hit(/\b(shorter|short|fewer episodes|quick|less episodes|mini)\b/, 'shorter')) { patch.maxEp = 13; patch.minEp = null; }
    if (hit(/\b(longer|long|more episodes|binge|long running)\b/, 'longer')) { patch.minEp = 26; patch.maxEp = null; }
    if (hit(/\b(funnier|more funny|make it funny|hilarious|comedy|something funny)\b/, 'funnier')) patch.addGenres.push('Comedy');
    if (hit(/\b(sadder|more sad|sad|emotional|make me cry|tearjerker|depressing)\b/, 'sadder')) { patch.addGenres.push('Drama'); patch.addSoft.push('Tragedy'); }
    if (hit(/\b(scarier|more scary|horror|creepier)\b/, 'scarier')) patch.addGenres.push('Horror');
    if (hit(/\b(cozier|cozy|cosier|cosy|chill|relaxing|wholesome|calmer|feel good|feel-good)\b/, 'cozier')) { patch.addGenres.push('Slice of Life'); patch.addSoft.push('Iyashikei'); }
    if (hit(/\b(darker|more dark|grittier|grimmer)\b/, 'darker')) patch.addSoft.push('Tragedy', 'Gore');
    const lessRomance = /\b(no more romance|less romance|less love|drop the romance|without romance|no romance)\b/.test(m);
    if (hit(/\b(more action|action packed|more fights?|more fighting|fightier|more battles)\b/, 'more action')) patch.addGenres.push('Action');
    if (!lessRomance && hit(/\b(more romance|more romantic|more love|romance)\b/, 'more romance')) patch.addGenres.push('Romance');
    if (hit(/\b(less dark|lighter|lighthearted|light hearted|more lighthearted)\b/, 'lighter')) { patch.removeGenres.push('Horror'); patch.removeSoft.push('Tragedy', 'Gore'); patch.addGenres.push('Comedy'); }
    if (hit(/\b(newer|more recent|recent ones|recent|new ones|modern)\b/, 'newer')) patch.yearFrom = 2022;
    if (hit(/\b(older|classic|old ones|retro|from the 90s|90s)\b/, 'older')) patch.yearTo = 2010;
    if (hit(/\b(movie|movies|film)\b/, 'a movie')) { patch.format = 'MOVIE'; patch.maxEp = null; patch.minEp = null; }
    if (hit(/\b(popular|mainstream|famous|well known|well-known)\b/, 'popular')) patch.popular = true;
    if (hit(/\b(underrated|hidden gem|hidden gems|less known|lesser known|obscure)\b/, 'underrated')) patch.underrated = true;
    if (hit(/\b(no more romance|less romance|less love|drop the romance|without romance)\b/, 'no romance')) { patch.removeGenres.push('Romance'); }
    if (hit(/\b(no more gore|less gore|less violent|without gore)\b/, 'no gore')) { patch.removeSoft.push('Gore'); patch.removeTags.push('Gore'); }
    if (!labels.length) return null;
    if (patch.removeGenres.indexOf('Romance') !== -1) patch.addGenres = patch.addGenres.filter(function (g) { return g !== 'Romance'; });
    return { type: 'refine', patch: patch, label: labels.join(' + ') };
  }

  function parseIntent(input, ctx) {
    ctx = ctx || {};
    const raw = String(input || '').trim();
    const m = raw.toLowerCase().replace(/[?.!,]+/g, ' ').replace(/\s+/g, ' ').trim();
    const words = m.split(' ').filter(Boolean);
    if (!m) return { type: 'search' };
    const has = !!ctx.hasResults;
    let num = null;
    let mm = m.match(/#\s*(\d+)/) || m.match(/\bnumber\s+(\d+)\b/) || m.match(/\b(?:not|skip|drop|remove)\s+(\d+)\b/) || (words.length <= 6 ? m.match(/\b(?:about|info on|details? (?:for|on)|pick|watch)\s+(\d+)\b/) : null);
    if (mm) { const n = parseInt(mm[1], 10); if (n >= 1 && n <= 20) num = n; }
    if (num === null) {
      if (/\b(first|1st|top)\s*(one|pick|anime|result|option)?\b/.test(m)) num = 1;
      else if (/\b(second|2nd)\b/.test(m)) num = 2;
      else if (/\b(third|3rd)\b/.test(m)) num = 3;
      else if (/\b(the )?last( one| pick)?\b/.test(m)) num = 0;
    }

    if (/\b(tea|gossip|spill|rumou?rs?|whats new|what s new)\b/.test(m)) return { type: 'tea' };
    if (/^(hi+|hey+|hello+|yo+|sup|hola|namaste|good (morning|evening|afternoon))\b/.test(m)) return { type: 'greeting' };
    if (/^(thanks|thank you|thx|ty|ok thanks|ok thank you|cool thanks|great thanks|nice thanks|perfect|awesome)\b/.test(m)) return { type: 'thanks' };
    if (/\b(what can you do|how do you work|what do you do|how to use|what should i say|how does this work)\b/.test(m) || m === 'help') return { type: 'help' };

    if (has) {
      if (/\b(why|tell me more|tell me about|more info|more about|details?|synopsis|plot|what.?s it about|what is it about|about (it|that|this|the)|where (can i |to |do i )?watch|where to stream|streaming|how many episodes|how long is|is it (good|worth)|worth (a )?watch|who made|which studio|studio|explain)\b/.test(m)
        || /^(info|details?|plot|story|synopsis|about it|about that|more info|why)\b/.test(m)) {
        return { type: 'detail', index: num };
      }
      if (/\b(more like|similar to|something like (that|it|this)|same (vibe|kind|sort)|more of (that|this)|like (that|it) one?)\b/.test(m)
        || /^more like\b/.test(m)) {
        return { type: 'similar', index: num };
      }
      const rf = refineOf(raw);
      if (words.length <= 5 && /^(no+|nope|nah|not that|not this|not it|not \d+|skip|next|don'?t want|don'?t like|not interested|boring|meh|bad|hate it|i don'?t like (it|that|this)|that was (boring|meh|bad)|not good|didn'?t like (it|that))(\b|$)/.test(m) && !rf) {
        return { type: 'reject', index: num };
      }
      let isFreshAsk = false;
      if (rf) {
        // "short funny romance" is a new ask, not "make it shorter"
        const imperative = /^(more|less|make|can you|could you|but|also|now|ok|okay|no more|without|drop|turn it|give me (?:more|less)|a bit|slightly)\b/.test(m);
        const f = parseQuery(raw);
        const fresh = (f.genres.length > 0 || f.tags.length > 0 || f.leftovers.length >= 2) && !imperative && !/^(no+|nope|not)\b/.test(m);
        if (!fresh && (words.length <= 7 || imperative)) return rf;
        isFreshAsk = fresh;
      }
      if (/\b(another|more|again|next|other|else|different|keep going|show me more|one more|gimme more|more please|what else|got more|any others?)\b/.test(m) && !rf) return { type: 'more' };
      if (rf && !isFreshAsk) return rf;
    }
    return { type: 'search' };
  }

  // one show, with its cast, so mochi can actually talk about it
  function buildMediaInfoQuery(id) {
    return {
      query: 'query($id: Int!){ Media(id: $id, type: ANIME) { ' + FIELDS + ' characters(perPage: 10) { edges { role node { id name { full native alternative } favourites } } } } }',
      variables: { id: id },
    };
  }

  // a character lookup by name ("draken", "luffy", "levi")
  function buildCharSearch(name) {
    return {
      query: 'query($search: String){ Character(search: $search) { id name { full native alternative } description favourites media(perPage: 8) { edges { characterRole node { id title { romaji english } popularity } } } } }',
      variables: { search: name },
    };
  }
  // full record for one character (the cast list only carries the name)
  function buildCharById(id) {
    return {
      query: 'query($id: Int){ Character(id: $id) { id name { full native alternative } description favourites media(perPage: 8) { edges { characterRole node { id title { romaji english } popularity } } } } }',
      variables: { id: id },
    };
  }

  // mochi talking about a show: what it is, the vibe, the story, the cast.
  // m = anilist media, chars = [{ name, role }], opts = { typed, corrected, wantRecs }
  function mochiTake(m, chars, opts) {
    opts = opts || {};
    const t = m.title || {};
    const title = t.english || t.romaji || t.native || 'that one';
    const typed = String(opts.typed || '').trim();
    const fmtMap = { TV: 'TV show', TV_SHORT: 'short TV show', MOVIE: 'movie', OVA: 'OVA', ONA: 'web series', SPECIAL: 'special', MUSIC: 'music video' };
    const fmt = fmtMap[m.format] || 'anime';
    const studio = m.studios && m.studios.nodes && m.studios.nodes[0] && m.studios.nodes[0].name;
    const seed = Math.abs(title.length + (typed.length * 7));
    const lines = [];

    // 1. hello, the show
    if (opts.corrected && typed) {
      lines.push('"' + typed + '"? ohh, you mean ' + title + '! 🍡');
    } else {
      const hellos = [
        'ooh ' + title + '! 🍡 i know that world',
        'ahh ' + title + ', yes! 🍵 i have hopped through there',
        'ohh ' + title + '! good pick',
        title + ', right! 🍡 i know that one',
      ];
      lines.push(hellos[seed % hellos.length]);
    }

    // 2. the facts: year, format, studio, length
    const bits = [];
    if (m.seasonYear) bits.push('a ' + m.seasonYear + ' ' + fmt);
    else bits.push('a ' + fmt);
    if (studio) bits[0] += ' from ' + studio;
    if (m.status === 'RELEASING') bits.push(m.episodes ? 'still airing, ' + m.episodes + ' eps so far' : 'still airing');
    else if (m.format === 'MOVIE' && m.duration) bits.push(m.duration + ' min long');
    else if (m.episodes) bits.push(m.episodes + (m.episodes === 1 ? ' episode' : ' episodes'));
    const safeGenres = (m.genres || []).filter(function (g) { return !/^(ecchi|hentai)$/i.test(g); });
    const genres = (safeGenres.length ? safeGenres : (m.genres || [])).slice(0, 3).map(function (g) { return g.toLowerCase(); });
    const topTags = (m.tags || []).filter(function (x) { return !x.isMediaSpoiler; })
      .sort(function (a, b) { return (b.rank || 0) - (a.rank || 0); })
      .map(function (x) { return x.name; })
      .filter(function (x) { return genres.indexOf(x.toLowerCase()) === -1; })
      .slice(0, 2)
      .map(function (x) { return x.toLowerCase(); });
    let fact = bits.join(', ');
    if (genres.length) fact += ', and the vibe is ' + genres.join(' + ') + (topTags.length ? ' (heavy on ' + topTags.join(' + ') + ')' : '');
    else if (topTags.length) fact += ', mostly ' + topTags.join(' + ');
    if (m.averageScore) {
      const pop = m.popularity ? (m.popularity >= 1000 ? Math.round(m.popularity / 1000) + 'k fans' : m.popularity + ' fans') : '';
      fact += '. anilist has it at ' + m.averageScore + '/100' + (pop ? ' across ' + pop : '');
    }
    lines.push(fact + '.');

    // 3. the story: first sentence of the synopsis
    const desc = cleanDescription(m.description);
    if (desc) {
      let first = (desc.match(/^[^.!?]+[.!?]/) || [desc])[0].trim();
      if (first.length > 175) first = first.slice(0, 172).replace(/\s+\S*$/, '') + '…';
      const storyLead = ['so basically, ', 'the gist: ', 'it goes like this: ', 'okay so, '];
      lines.push(storyLead[seed % storyLead.length] + first);
    }

    // 4. the cast, main roles first, with the names people actually call them
    if (chars && chars.length) {
      function withNick(c) {
        const nm = c.name;
        const alt = (c.alt || []).map(function (a) { return String(a || '').replace(/\([^)]*\)/g, '').trim(); })
          .filter(function (a) { return a && a.length >= 2 && a.length <= 18 && /[a-z]/i.test(a) && titleSim(a, nm) < 0.99; })[0];
        return alt ? nm + ' (' + alt + ')' : nm;
      }
      const mains = chars.filter(function (c) { return c.role === 'MAIN'; }).map(withNick);
      const rest = chars.filter(function (c) { return c.role !== 'MAIN'; }).map(withNick);
      const names = [];
      mains.concat(rest).forEach(function (n) { if (n && names.indexOf(n) === -1 && names.length < 4) names.push(n); });
      if (names.length) {
        const cast = names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
        const castLead = ['who you meet: ', 'the cast: ', 'characters: ', 'and the people there: '];
        lines.push(castLead[seed % castLead.length] + cast + '.');
      }
    }

    // 5. mochi, still being mochi
    if (opts.wantRecs) {
      lines.push(seed % 2 ? 'want something in that same universe? i got a pick 👇' : 'okay, so if you liked that vibe, try this one 👇');
    }
    return lines.join('\n');
  }

  // --- characters: "dracken" after Tokyo Revengers is Draken, not a dragon show
  function altNames(c) {
    const raw = (c && (c.alt || (c.name && c.name.alternative) || c.alternative)) || [];
    return raw.map(function (a) { return String(a || '').replace(/\([^)]*\)/g, '').trim(); })
      .filter(function (a) { return a && a.length >= 2 && /[a-z]/i.test(a); });
  }
  function charNames(c) {
    const n = (c && c.name) || {};
    const full = typeof n === 'string' ? n : (n.full || '');
    const list = [full];
    if (typeof n === 'object' && n.native) list.push(n.native);
    altNames(c).forEach(function (a) { list.push(a); });
    String(full).split(' ').forEach(function (w) { if (w.length >= 3) list.push(w); });
    return list.filter(Boolean);
  }
  function bestCharMatch(term, chars, minScore) {
    minScore = minScore == null ? 0.8 : minScore;
    let best = null;
    (chars || []).forEach(function (c) {
      charNames(c).forEach(function (nm) {
        const s = titleSim(term, nm);
        if (s >= minScore && (!best || s > best.score)) best = { char: c, score: s, matchedOn: nm };
      });
    });
    return best;
  }
  // "dracken" -> ["dracken", "draken", ...]: common spelling slips, so a typo'd
  // character name still gets found by anilist's character search
  function spellingVariants(term) {
    const base = String(term || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const out = [];
    function add(s) { s = String(s || '').trim(); if (s && out.indexOf(s) === -1) out.push(s); }
    add(base);
    if (!base) return out;
    add(base.replace(/ck/g, 'k'));
    add(base.replace(/([a-z])\1+/g, '$1'));
    add(base.replace(/ph/g, 'f'));
    add(base.replace(/c(?=[eiy])/g, 's'));
    if (base.length >= 5 && base.length <= 12 && base.indexOf(' ') === -1) {
      for (let i = 0; i < base.length; i++) add(base.slice(0, i) + base.slice(i + 1));
    }
    return out.slice(0, 12);
  }
  function charShows(ch) {
    const edges = (ch && ch.media && ch.media.edges) || [];
    const seen = {};
    const out = [];
    edges.forEach(function (e) {
      const m = e && e.node;
      if (!m || !m.id || seen[m.id]) return;
      seen[m.id] = 1;
      out.push({ media: m, main: e.characterRole === 'MAIN' });
    });
    out.sort(function (a, b) { return (b.main ? 1 : 0) - (a.main ? 1 : 0) || ((b.media.popularity || 0) - (a.media.popularity || 0)); });
    return out;
  }
  function firstSentences(text, maxLen) {
    const d = String(text || '').replace(/\s+/g, ' ').trim();
    if (!d) return '';
    maxLen = maxLen || 220;
    if (d.length <= maxLen) return d;
    const cut = d.slice(0, maxLen + 40);
    const ends = [];
    const re = /[.!?](?=\s|$)/g;
    let m;
    while ((m = re.exec(cut))) { if (m.index + 1 <= maxLen) ends.push(m.index + 1); }
    if (ends.length) return d.slice(0, ends[ends.length - 1]).trim();
    let s = d.slice(0, maxLen);
    const sp = s.lastIndexOf(' ');
    if (sp > maxLen * 0.6) s = s.slice(0, sp);
    return s.replace(/[,;:]$/, '').trim() + '…';
  }
  // mochi when the name is a character: "dracken" -> Draken from Tokyo Revengers
  function mochiCharTake(ch, show, opts) {
    opts = opts || {};
    const n = (ch && ch.name) || {};
    const full = (typeof n === 'string' ? n : (n.full || '')) || 'that one';
    const alts = altNames(ch);
    const nick = alts.filter(function (a) { return a.length <= 18 && a.split(' ').length <= 2; })[0] || '';
    const typed = String(opts.typed || '').trim();
    const tObj = (show && show.title) || {};
    const showTitle = tObj.english || tObj.romaji || '';
    const from = showTitle ? (opts.fromContext ? ' in ' + showTitle : ' from ' + showTitle) : '';
    const seed = Math.abs(full.length * 3 + typed.length);
    const lines = [];
    const hitsTyped = typed && alts.concat([full]).some(function (a) { return titleSim(typed, a) > 0.99; });
    if (typed && !hitsTyped) {
      lines.push('"' + typed + '"? ohh, you mean ' + (nick || full) + '! 🍡');
    } else if (typed && opts.corrected && titleSim(typed, full) < 0.99) {
      lines.push('"' + typed + '"? ohh, you mean ' + (nick || full) + '! 🍡');
    } else {
      const hasNick = nick && titleSim(nick, full) < 0.99;
      const hellos = [
        hasNick ? full + ', better known as ' + nick + from + ' 🍡' : full + from + ' 🍡',
        'ohh ' + (nick || full) + from + '! i know that one 🍵',
        (nick || full) + '!' + from + ' i have sat down for tea with that one 🍵',
      ];
      lines.push(hellos[seed % hellos.length]);
    }
    const desc = cleanDescription(ch.description || '');
    if (desc) {
      const gist = firstSentences(desc, 230);
      if (gist) lines.push(gist);
    }
    if (ch.favourites && ch.favourites >= 500) {
      const fav = ch.favourites >= 1000 ? (Math.round(ch.favourites / 100) / 10) + 'k' : String(ch.favourites);
      lines.push('and yeah, people love them: about ' + fav + ' anilist users have them as a favourite 🍵');
    }
    if (showTitle && lines[0].indexOf(showTitle) === -1) {
      lines.push('that\'s ' + showTitle + ' territory, one of the worlds i hop through a lot 🗾');
    }
    if (opts.wantRecs && showTitle) lines.push('want something that hits like ' + showTitle + '? say "more like ' + showTitle + '" 👇');
    return lines.join('\n');
  }

  // "tell me about shinchan", "what's frieren about", "more like cowboy bebop":
  // pull the show's name out of a sentence so mochi can talk about it.
  const GENERIC_SUBJECT = { info: 1, details: 1, detail: 1, plot: 1, story: 1, synopsis: 1, why: 1, review: 1, episodes: 1, episode: 1, watch: 1, stream: 1, streaming: 1, good: 1, worth: 1, studio: 1, cast: 1, characters: 1, character: 1, ending: 1, season: 1, seasons: 1, last: 1, first: 1, top: 1, second: 1, third: 1, more: 1, about: 1, it: 1, that: 1, this: 1, one: 1, pick: 1, result: 1, option: 1, anime: 1, show: 1, series: 1, movie: 1, film: 1, similar: 1, like: 1, them: 1, those: 1, ones: 1 };
  function namedSubject(input) {
    const q = parseQuery(input);
    if (q.like) return q.like;
    const lf = (q.leftovers || []).filter(function (w) { return w.length >= 3 && !GENERIC_SUBJECT[w] && !/^\d+$/.test(w); });
    if (!lf.length || lf.length > 3) return null;
    return lf.join(' ');
  }

  const api = { parseQuery: parseQuery, hasFilters: hasFilters, buildPageQuery: buildPageQuery, buildLikeSearch: buildLikeSearch, buildTitleSearch: buildTitleSearch, buildPopularTitles: buildPopularTitles, popularList: popularList, buildPoolQueries: buildPoolQueries, poolList: poolList, buildRecsQuery: buildRecsQuery, buildCharactersQuery: buildCharactersQuery, buildTrendingQuery: buildTrendingQuery, buildMediaInfoQuery: buildMediaInfoQuery, buildCharSearch: buildCharSearch, buildCharById: buildCharById, mochiTake: mochiTake, mochiCharTake: mochiCharTake, namedSubject: namedSubject, altNames: altNames, bestCharMatch: bestCharMatch, spellingVariants: spellingVariants, charShows: charShows, firstSentences: firstSentences, rankMedia: rankMedia, cleanDescription: cleanDescription, whyText: whyText, textScore: textScore, parseIntent: parseIntent, refineOf: refineOf, streamingLinks: streamingLinks, FIELDS: FIELDS, normTitle: normTitle, lev: lev, titleSim: titleSim, fallbackTerms: fallbackTerms, bestTitleMatch: bestTitleMatch, commonTitleMatch: commonTitleMatch };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AnimeLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
