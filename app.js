// anime desk: a chat that talks anime with you, over AniList's free public
// graphql api (no key). it remembers the topic, so "another one", "shorter",
// "funnier", "why that one", "tell me about 2" or "more like that" all work.
// note: kyto.devanshx.com serves every page with CSP sandbox (no localStorage),
// so the conversation lives in memory only.
(function () {
  const L = window.AnimeLogic;
  const API = 'https://graphql.anilist.co';
  const chatEl = document.getElementById('chat');
  const form = document.getElementById('chatForm');
  const box = document.getElementById('say');
  const btn = document.getElementById('sendBtn');
  const chipsEl = document.getElementById('chips');
  const freshBtn = document.getElementById('freshBtn');

  const START_CHIPS = ['spill the tea ☕', 'tell me about shinchan', 'short funny romance', 'anime about a girl who becomes a demon slayer', 'like frieren'];
  const PICK_CHIPS = ['another one', 'spill the tea ☕', 'why that one', 'funnier'];
  const MOCHI_SVG = '<svg viewBox="0 0 140 180" aria-hidden="true">' +
    '<ellipse cx="70" cy="170" rx="30" ry="6" fill="rgba(0,0,0,0.28)"/>' +
    '<g class="m-leg m-leg-l"><path d="M57 134 L57 154" stroke="#2a3270" stroke-width="6" stroke-linecap="round"/><ellipse cx="53" cy="159" rx="12" ry="6.5" fill="#7fe0b0" stroke="#2a3270" stroke-width="3"/></g>' +
    '<g class="m-leg m-leg-r"><path d="M83 134 L83 154" stroke="#2a3270" stroke-width="6" stroke-linecap="round"/><ellipse cx="87" cy="159" rx="12" ry="6.5" fill="#7fe0b0" stroke="#2a3270" stroke-width="3"/></g>' +
    '<g class="m-arm m-arm-l"><path d="M36 96 q-18 10 -18 28" fill="none" stroke="#2a3270" stroke-width="8" stroke-linecap="round"/><circle cx="18" cy="126" r="8" fill="#fff3f8" stroke="#2a3270" stroke-width="3"/></g>' +
    '<g class="m-arm m-arm-r"><path d="M104 96 q18 -6 22 -26" fill="none" stroke="#2a3270" stroke-width="8" stroke-linecap="round"/><circle cx="127" cy="68" r="8" fill="#fff3f8" stroke="#2a3270" stroke-width="3"/></g>' +
    '<path class="m-leaf m-leaf2" d="M69 56 q-4 -14 -16 -18 q0 12 10 22 z" fill="#9bf0c8" stroke="#2a3270" stroke-width="3" stroke-linejoin="round"/>' +
    '<path class="m-leaf" d="M69 54 q0 -18 18 -26 q4 16 -10 28 z" fill="#7fe0b0" stroke="#2a3270" stroke-width="3" stroke-linejoin="round"/>' +
    '<path class="m-body" d="M70 50 C 97 50 110 73 110 97 C 110 123 93 142 70 142 C 47 142 30 123 30 97 C 30 73 43 50 70 50 Z" fill="#fff3f8" stroke="#2a3270" stroke-width="3.2"/>' +
    '<ellipse cx="70" cy="118" rx="19" ry="15" fill="#ffe4ef"/>' +
    '<ellipse cx="49" cy="96" rx="6.5" ry="3.8" fill="#ffb3c7" opacity="0.9"/>' +
    '<ellipse cx="91" cy="96" rx="6.5" ry="3.8" fill="#ffb3c7" opacity="0.9"/>' +
    '<g class="m-eye"><circle cx="56" cy="86" r="6" fill="#1b2250"/><circle cx="84" cy="86" r="6" fill="#1b2250"/><circle cx="58" cy="83.6" r="2.1" fill="#ffffff"/><circle cx="86" cy="83.6" r="2.1" fill="#ffffff"/></g>' +
    '<path class="m-mouth" d="M62 99 q8 8 16 0" fill="none" stroke="#1b2250" stroke-width="2.8" stroke-linecap="round"/>' +
    '<path class="m-spark" d="M116 28 l2.6 5.6 6 0.7 -4.5 4 1.3 6 -5.4 -3.1 -5.4 3.1 1.3 -6 -4.5 -4 6 -0.7 z" fill="#ffd166"/>' +
    '<path class="m-spark m-spark2" d="M22 48 l1.8 3.8 4 0.5 -3 2.7 0.9 4 -3.7 -2.1 -3.7 2.1 0.9 -4 -3 -2.7 4 -0.5 z" fill="#ffd166"/>' +
    '</svg>';
  const MOOD_EMOJI = ['✨', '😌', '👀', '🍿', '🌙', '🔥', '🫶', '🎐'];
  const LIKE_REVEALS = [
    'if you liked that, this hits the same spot 👇',
    'same energy, different world: this one 👇',
    'if that one was your thing, try this 👇',
    'this one scratches the same itch 👇',
  ];
  function pickOne(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  const S = {
    mode: null,        // 'search' | 'like'
    p: null,           // parsed ask for the current topic
    poolAll: [],       // raw search candidates
    likeNodes: [],     // recommendation candidates
    liked: null,
    ranked: [],        // ordered picks for the current topic
    seen: {},          // id -> 1 (already shown)
    skip: {},          // id -> 1 (user turned it down)
    shownList: [],     // picks shown in this topic, in order
    detailFor: null,   // the pick "it" refers to
    byId: {},          // id -> media, for the more info buttons
    chars: {},         // media id -> cast [{ id, name, role, alt, fav }]
    busy: false,
  };

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function gql(payload) {
    let res;
    try {
      res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (e) {
      throw new Error('net');
    }
    if (res.status === 429) throw new Error('slow');
    let json = null;
    try { json = await res.json(); } catch (e) { throw new Error('api ' + res.status); }
    // anilist sends 404 with {errors:[{message:"Not Found."}], data:{Media:null}} when a title search misses
    if (json.errors && json.errors.length) {
      if (res.status === 404 || json.errors[0].status === 404) return json.data || { Media: null };
      throw new Error('api: ' + json.errors[0].message);
    }
    if (!res.ok) throw new Error('api ' + res.status);
    return json.data;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function titleOf(m) {
    const t = (m && m.title) || {};
    return t.english || t.romaji || t.native || 'Untitled';
  }
  function romajiOf(m) {
    const t = (m && m.title) || {};
    const main = titleOf(m);
    return t.romaji && t.romaji !== main ? t.romaji : '';
  }
  function metaBits(m) {
    const bits = [];
    const fmt = { TV: 'TV', TV_SHORT: 'short TV', MOVIE: 'movie', OVA: 'OVA', ONA: 'web series', SPECIAL: 'special', MUSIC: 'music video' }[m.format] || '';
    if (fmt) bits.push(fmt);
    if (m.seasonYear) bits.push(String(m.seasonYear));
    if (m.episodes) bits.push(m.episodes + (m.episodes === 1 ? ' ep' : ' eps'));
    if (m.averageScore) bits.push('score ' + m.averageScore + '/100');
    return bits;
  }
  function studioOf(m) {
    const n = m && m.studios && m.studios.nodes;
    return n && n.length ? n[0].name : '';
  }
  function nowTime() {
    try { return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function scrollEnd() {
    try { chatEl.scrollTop = chatEl.scrollHeight; } catch (e) {}
  }

  // ---------- painting ----------
  function addUser(text) {
    const wrap = document.createElement('div');
    wrap.className = 'msg user';
    const b = document.createElement('div');
    b.className = 'bubble';
    const p = document.createElement('p');
    p.className = 'say';
    p.textContent = text;
    b.appendChild(p);
    const t = document.createElement('span');
    t.className = 'time';
    t.textContent = nowTime();
    b.appendChild(t);
    wrap.appendChild(b);
    chatEl.appendChild(wrap);
    scrollEnd();
  }

  function addBot(text, mediaList, p) {
    const wrap = document.createElement('div');
    wrap.className = 'msg bot';
    const pfp = document.createElement('span');
    pfp.className = 'pfp';
    pfp.setAttribute('aria-hidden', 'true');
    pfp.innerHTML = MOCHI_SVG;
    const b = document.createElement('div');
    b.className = 'bubble';
    if (text) {
      const t = document.createElement('p');
      t.className = 'say';
      t.textContent = text;
      b.appendChild(t);
    }
    if (mediaList && mediaList.length) {
      const cards = document.createElement('div');
      cards.className = 'cards';
      cards.innerHTML = mediaList.map(function (m) {
        S.byId[m.id] = m;
        return cardHtml(p, m);
      }).join('');
      b.appendChild(cards);
    }
    const t = document.createElement('span');
    t.className = 'time';
    t.textContent = nowTime();
    b.appendChild(t);
    wrap.appendChild(pfp);
    wrap.appendChild(b);
    chatEl.appendChild(wrap);
    scrollEnd();
    return b;
  }

  function cardHtml(p, m) {
    const title = titleOf(m);
    const romaji = romajiOf(m);
    const desc = L.cleanDescription(m.description);
    const why = p && !p.surprise ? L.whyText(p, m) : [];
    const meta = metaBits(m).map(function (b) { return '<span>' + esc(b) + '</span>'; }).join('<i>·</i>');
    const studio = studioOf(m);
    const cover = m.coverImage && m.coverImage.large;
    return '' +
      '<article class="card">' +
        '<a class="cover" href="' + esc(m.siteUrl) + '" target="_blank" rel="noopener" tabindex="-1">' +
          (cover ? '<img src="' + esc(cover) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '') +
        '</a>' +
        '<div class="body">' +
          '<h3 class="title"><a href="' + esc(m.siteUrl) + '" target="_blank" rel="noopener">' + esc(title) + '</a></h3>' +
          (romaji ? '<p class="romaji">' + esc(romaji) + '</p>' : '') +
          '<p class="meta">' + meta + '</p>' +
          (why.length ? '<p class="why">fits: ' + esc(why.join(', ')) + '</p>' : '') +
          (desc ? '<p class="desc">' + esc(desc) + '</p>' : '') +
          '<p class="foot">' + (studio ? '<span>' + esc(studio) + '</span>' : '') +
            '<a href="' + esc(m.siteUrl) + '" target="_blank" rel="noopener">AniList</a>' +
            '<button type="button" class="linkish" data-info="' + m.id + '">more info</button></p>' +
        '</div>' +
      '</article>';
  }

  function addDetail(m, intro) {
    const wrap = document.createElement('div');
    wrap.className = 'msg bot';
    const pfp = document.createElement('span');
    pfp.className = 'pfp';
    pfp.setAttribute('aria-hidden', 'true');
    pfp.innerHTML = MOCHI_SVG;
    const b = document.createElement('div');
    b.className = 'bubble detail';
    const cover = m.coverImage && m.coverImage.large;
    const meta = metaBits(m).map(function (b2) { return '<span>' + esc(b2) + '</span>'; }).join('<i>·</i>');
    const studio = studioOf(m);
    const desc = L.cleanDescription(m.description) || 'no synopsis on AniList for this one.';
    const genres = (m.genres || []).slice(0, 5);
    const tags = (m.tags || [])
      .filter(function (t) { return !t.isMediaSpoiler; })
      .sort(function (a, b2) { return (b2.rank || 0) - (a.rank || 0); })
      .slice(0, 5)
      .map(function (t) { return t.name; });
    const stream = L.streamingLinks(m);
    const why = L.whyText(S.p || {}, m);
    let html = '' +
      (intro ? '<p class="say">' + esc(intro) + '</p>' : '') +
      '<div class="d-head">' +
        (cover ? '<img class="d-cover" src="' + esc(cover) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '') +
        '<div>' +
          '<h3 class="title">' + esc(titleOf(m)) + '</h3>' +
          (romajiOf(m) ? '<p class="romaji">' + esc(romajiOf(m)) + '</p>' : '') +
          '<p class="meta">' + meta + '</p>' +
          (studio ? '<p class="studio">' + esc(studio) + '</p>' : '') +
        '</div>' +
      '</div>' +
      '<p class="say">' + esc(desc) + '</p>' +
      '<p class="tags">' + genres.concat(tags).map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('') + '</p>' +
      (why.length ? '<p class="say why-line">why it fits: ' + esc(why.join(', ')) + '</p>' : '') +
      '<p class="watch">' + (stream.length
        ? '<span>watch on</span>' + stream.slice(0, 4).map(function (l) { return '<a class="pill" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.site) + '</a>'; }).join('')
        : '<span>no streaming link listed on its AniList page</span>') +
        '<a class="pill" href="' + esc(m.siteUrl) + '" target="_blank" rel="noopener">AniList page</a></p>' +
      '<span class="time">' + esc(nowTime()) + '</span>';
    b.innerHTML = html;
    wrap.appendChild(pfp);
    wrap.appendChild(b);
    chatEl.appendChild(wrap);
    scrollEnd();
    setChips(['more like that', 'tell me about 2', 'another one', 'why that one']);
  }

  function addTyping() {
    const wrap = document.createElement('div');
    wrap.className = 'msg bot typing';
    wrap.innerHTML = '<span class="pfp" aria-hidden="true">' + MOCHI_SVG + '</span><div class="bubble"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>';
    chatEl.appendChild(wrap);
    scrollEnd();
    return wrap;
  }
  function drop(el) { if (el && el.parentNode) el.parentNode.removeChild(el); }

  function setChips(list) {
    chipsEl.innerHTML = '';
    (list || []).forEach(function (t) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'chip';
      c.textContent = t;
      c.setAttribute('data-send', t);
      chipsEl.appendChild(c);
    });
  }

  function setBusy(b) {
    S.busy = b;
    btn.disabled = b;
  }

  // ---------- picking ----------
  function markShown(m) {
    S.seen[m.id] = 1;
    S.shownList.push(m);
    S.detailFor = m;
  }
  function nextPick() {
    for (let i = 0; i < S.ranked.length; i++) {
      const m = S.ranked[i];
      if (!S.seen[m.id] && !S.skip[m.id]) return m;
    }
    return null;
  }
  function refFor(index) {
    if (index && index >= 1) return S.shownList[index - 1] || null;
    return S.detailFor || S.shownList[S.shownList.length - 1] || null;
  }
  function newTopic() {
    S.seen = {}; S.skip = {}; S.shownList = []; S.detailFor = null;
  }

  // exact anilist search first; if that misses (usually a typo like "titian"),
  // try shorter pieces of the title and pick the closest real title ourselves.
  async function findLikedTitle(term) {
    // "shinchan" / "demonslayer": a known one-word name, search the real title
    const alias = L.commonTitleMatch(term, 0.99);
    const direct = alias ? alias.title : term;
    let found = null;
    try { found = await gql(L.buildLikeSearch(direct)); } catch (e) { found = null; }
    if (found && found.Media && found.Media.id) return { media: found.Media, corrected: false };
    let best = null;
    const terms = L.fallbackTerms(term).slice(0, 5);
    for (let i = 0; i < terms.length; i++) {
      let d = null;
      try { d = await gql(L.buildTitleSearch(terms[i])); } catch (e) { d = null; }
      const list = (d && d.Page && d.Page.media) || [];
      const m = L.bestTitleMatch(term, list);
      if (m && (!best || m.score > best.score)) best = m;
      if (best && best.score >= 0.9) break;
    }
    // a typo'd name anilist cannot find at all ("shincahn"): if it is close to a
    // well-known title, search anilist for that title instead
    if (!best || best.score < 0.8) {
      const guess = L.commonTitleMatch(term, 0.8);
      if (guess) {
        let g = null;
        try { g = await gql(L.buildLikeSearch(guess.title)); } catch (e) { g = null; }
        if (g && g.Media && g.Media.id) return { media: g.Media, corrected: true };
      }
    }
    // still nothing (a one-word typo like "frierin"): spell-check against the popular pile
    if (!best || best.score < 0.8) {
      try {
        const d = await gql(L.buildPopularTitles());
        const m = L.bestTitleMatch(term, L.popularList(d), 0.78);
        if (m && (!best || m.score > best.score)) best = m;
      } catch (e) { /* keep whatever we had */ }
    }
    return best ? { media: best.media, corrected: true } : null;
  }

  function castList(media) {
    const edges = (((media || {}).characters || {}).edges) || [];
    return edges.map(function (e) {
      const n = e.node || {};
      return {
        id: n.id,
        name: (n.name && n.name.full) || '',
        role: e.role,
        alt: (n.name && n.name.alternative) || [],
        fav: n.favourites || 0,
      };
    }).filter(function (c) { return c.name; });
  }

  async function ensureChars(media) {
    if (!media || !media.id) return [];
    if (S.chars[media.id]) return S.chars[media.id];
    let list = [];
    try {
      const info = await gql(L.buildMediaInfoQuery(media.id));
      if (info && info.Media) list = castList(info.Media);
    } catch (e) { list = []; }
    S.chars[media.id] = list;
    return list;
  }

  // "dracken" while we were talking Tokyo Revengers -> Draken, a character in it.
  // checks the show we are on first, then anilist's character search with a
  // spelling fix for the typo.
  async function findCharacter(term) {
    const t = String(term || '').trim();
    if (!t) return null;
    const ctxShows = [];
    if (S.liked && S.liked.id) ctxShows.push(S.liked);
    for (let i = S.shownList.length - 1; i >= 0 && ctxShows.length < 2; i--) {
      const m = S.shownList[i];
      if (m && m.id && ctxShows.every(function (x) { return x.id !== m.id; })) ctxShows.push(m);
    }
    for (let i = 0; i < ctxShows.length; i++) {
      const list = await ensureChars(ctxShows[i]);
      const hit = L.bestCharMatch(t, list, 0.8);
      if (hit) {
        // the cast list only has names; pull the full character record so mochi
        // can actually say who they are
        let full = null;
        if (hit.char.id) {
          try { const d = await gql(L.buildCharById(hit.char.id)); full = d && d.Character; } catch (e) { full = null; }
        }
        return { ch: full || hit.char, show: ctxShows[i], score: hit.score, matchedOn: hit.matchedOn, fromContext: true, corrected: hit.score < 0.99 };
      }
    }
    const variants = t.indexOf(' ') === -1 ? L.spellingVariants(t).slice(0, 4) : [t];
    for (let i = 0; i < variants.length; i++) {
      let d = null;
      try { d = await gql(L.buildCharSearch(variants[i])); } catch (e) { d = null; }
      const ch = d && d.Character;
      if (!ch || !ch.id) continue;
      const hit = L.bestCharMatch(t, [ch], 0.72) || (i === 0 ? L.bestCharMatch(variants[i], [ch], 1) : null);
      if (!hit) continue;
      const shows = L.charShows(ch);
      const top = shows.filter(function (s) { return s.main; })[0] || shows[0] || null;
      return { ch: ch, show: top ? top.media : null, fromContext: false, corrected: i > 0 };
    }
    return null;
  }

  function charReply(hit, typed) {
    const show = hit.show || null;
    if (show && show.id) S.byId[show.id] = show;
    if (show && show.id && (!S.liked || S.liked.id !== show.id)) {
      S.liked = show; S.mode = 'like'; S.likeNodes = []; S.poolAll = [];
      S.p = L.parseQuery('like ' + titleOf(show));
    }
    const take = L.mochiCharTake(hit.ch, show, { typed: typed, corrected: !!hit.corrected, fromContext: !!hit.fromContext, wantRecs: !!show });
    addBot(take, show ? [show] : null, S.p);
    const st = show ? titleOf(show) : '';
    setChips(st ? ['more like ' + st, 'tell me about ' + st, 'spill the tea ☕'] : PICK_CHIPS);
  }

  function applyPatch(p0, patch) {
    const p = JSON.parse(JSON.stringify(p0));
    function add(arr, vals) { (vals || []).forEach(function (v) { if (arr.indexOf(v) === -1) arr.push(v); }); }
    function rm(arr, vals) { return arr.filter(function (v) { return (vals || []).indexOf(v) === -1; }); }
    add(p.genres, patch.addGenres); p.genres = rm(p.genres, patch.removeGenres);
    add(p.tags, patch.addTags); p.tags = rm(p.tags, patch.removeTags);
    add(p.softTags, patch.addSoft); p.softTags = rm(p.softTags, patch.removeSoft);
    p.softTags = p.softTags.filter(function (t) { return p.tags.indexOf(t) === -1; });
    if (patch.format) p.format = patch.format;
    if ('maxEp' in patch) p.maxEp = patch.maxEp;
    if ('minEp' in patch) p.minEp = patch.minEp;
    if (patch.yearFrom) p.yearFrom = Math.max(p.yearFrom || 0, patch.yearFrom);
    if (patch.yearTo) p.yearTo = Math.min(p.yearTo || 9999, patch.yearTo);
    if (patch.popular) p.popular = true;
    if (patch.underrated) p.underrated = true;
    if (p.format === 'MOVIE') { p.maxEp = null; p.minEp = null; }
    return p;
  }

  function ackLine(p, text) {
    if (p.like) return 'ohh, ' + p.like + ', solid taste 👌';
    if (p.surprise) return pickOne(['say less 🎲', 'ooh a blind hop, i love those 🎲', 'closed my eyes, picking a world now 🎲']);
    if (p.leftovers.length) return pickOne(['okay okay, let me actually read that 🔎', 'hmm, let me dig through the synopses for that one 🔎', 'ooh a story ask, i love those 🔎']);
    if (p.labels.length) {
      const emoji = MOOD_EMOJI[Math.abs(text.length + p.labels.join('').length) % MOOD_EMOJI.length];
      const lab = p.labels.slice(0, 3).join(' + ');
      return pickOne(['ooh, ' + lab + ' ' + emoji, lab + '? i know just where to look ' + emoji, 'say less, ' + lab + ' it is ' + emoji, 'ahh ' + lab + ', a fine mood ' + emoji]);
    }
    return pickOne(['alright, let me think ✨', 'hmm let me feel out the vibe ✨', 'okay, hopping around the worlds for this one ✨']);
  }

  async function doSearch(text, forceLike) {
    const p = L.parseQuery(text);
    if (forceLike) { p.like = forceLike; p.leftovers = []; p.labels = ['similar to ' + forceLike]; }
    newTopic();
    const typing = addTyping();
    try {
      let pick = null;
      let reveal = 'start with this one 👇';
      let ack;
      let ackCards = null;

      // a bare name ("dracken", "draken is cool", "who is draken") may be a
      // character, not a show or a mood. check that before anything else.
      const bareName = (!p.like && !L.hasFilters(p) && !p.surprise && !p.format && !p.yearFrom && !p.yearTo && p.leftovers.length > 0 && p.leftovers.length <= 3)
        ? p.leftovers.join(' ') : null;
      let charTerm = null;
      if (bareName) charTerm = bareName;
      else if (p.like && forceLike && !L.commonTitleMatch(p.like, 0.99)) charTerm = p.like;
      if (charTerm) {
        const chHit = await findCharacter(charTerm);
        if (chHit) { drop(typing); charReply(chHit, charTerm); return; }
      }

      if (p.like) {
        const hit = await findLikedTitle(p.like);
        if (!hit) {
          if (!forceLike) {
            const chHit = await findCharacter(p.like);
            if (chHit) { drop(typing); charReply(chHit, p.like); return; }
          }
          drop(typing);
          addBot('hmm, i hopped around anilist and could not find an anime called "' + p.like + '" 😕 try the english or romaji name, or just describe the vibe to me.');
          setChips(START_CHIPS);
          return;
        }
        let liked = hit.media;
        let chars = [];
        try {
          const info = await gql(L.buildMediaInfoQuery(liked.id));
          if (info && info.Media) {
            liked = info.Media;
            chars = castList(info.Media);
            S.chars[liked.id] = chars;
          }
        } catch (e) { /* go on with the short record we already have */ }
        const recs = await gql(L.buildRecsQuery(liked.id));
        const nodes = ((recs.Media && recs.Media.recommendations && recs.Media.recommendations.nodes) || [])
          .filter(function (n) { return n.mediaRecommendation && n.mediaRecommendation.id !== liked.id && !n.mediaRecommendation.isAdult; })
          .map(function (n) { return n.mediaRecommendation; });
        S.mode = 'like'; S.liked = liked; S.likeNodes = nodes; S.poolAll = []; S.p = p;
        S.ranked = L.rankMedia(p, nodes, Math.random);
        pick = nextPick();
        drop(typing);
        // mochi actually talks about the show: facts, story, cast
        const take = L.mochiTake(liked, chars, { typed: p.like, corrected: hit.corrected, wantRecs: !!pick });
        if (!pick) {
          addBot(take, [liked], S.p);
          addBot('anilist has no close recommendations for ' + titleOf(liked) + ' 😕 want to describe a mood instead?');
          setChips(START_CHIPS);
          return;
        }
        ack = take;
        ackCards = [liked];
        reveal = pickOne(LIKE_REVEALS);
      } else {
        const filtersOn = L.hasFilters(p);
        const freeText = p.leftovers.length > 0;
        let hits = [];
        if (filtersOn) {
          for (let level = 0; level < 4; level++) {
            if (level === 3 && !p.genres.length && !p.tags.length) break;
            const d = await gql(L.buildPageQuery(p, level));
            hits = L.rankMedia(p, d.Page.media, Math.random);
            if (level > 0 && hits.length >= 3) break;
            if (level === 0 && hits.length >= 3) break;
          }
        }
        let poolMedia = [];
        if (freeText || !filtersOn) {
          const pd = await gql(L.buildPoolQueries());
          poolMedia = L.poolList(pd);
          const cands = filtersOn ? hits.concat(poolMedia) : poolMedia;
          hits = L.rankMedia(p, cands, Math.random);
          if (freeText && hits.length) {
            const matched = hits.filter(function (m) { return L.textScore(p, m) > 0; });
            const rest = hits.filter(function (m) { return L.textScore(p, m) === 0; });
            if (matched.length >= 3) hits = matched.concat(rest);
          }
        }
        S.mode = 'search'; S.liked = null; S.likeNodes = []; S.poolAll = poolMedia; S.p = p;
        S.ranked = hits;
        pick = nextPick();
        ack = ackLine(p, text);
        drop(typing);
        if (!pick) {
          addBot('nothing on anilist matched that one 😕 try a mood, like "something funny and short" or "a dark samurai movie".');
          setChips(START_CHIPS);
          return;
        }
        const words = p.leftovers.slice(0, 3).join(' ');
        if (freeText) reveal = pickOne([
          'i read "' + words + '" against every synopsis i know, and this one jumped out 👇',
          'went through the synopses for "' + words + '" and this one is basically waving at you 👇',
          'matching "' + words + '" against everything i have seen, this one popped 👇',
        ]);
        else if (p.surprise && !filtersOn) reveal = pickOne(['closed my eyes and grabbed one 🎲', 'fished one out of the pile for you 🎲']);
        else if (!filtersOn) reveal = pickOne(['did not catch a specific mood, so here is a crowd favourite 👇', 'no mood caught, so i grabbed a beloved one 👇']);
        else if (p.genres.length > 1 && !(pick.genres || []).every(function (g) { return p.genres.indexOf(g) !== -1; })) {
          reveal = 'loosened the ask a little to find a good one, start here 👇';
        } else if (Math.random() < 0.5) reveal = pickOne(['start with this one 👇', 'this one fits like a glove 👇', 'ooh, i would point you here first 👇']);
      }

      // talk first, then the pick: a short reaction bubble, a beat, then the card
      addBot(ack, ackCards, S.p);
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await sleep(550);
        const t2 = addTyping();
        await sleep(450);
        drop(t2);
      }
      markShown(pick);
      addBot(reveal, [pick], S.p);
      setChips(PICK_CHIPS);
    } catch (e) {
      drop(typing);
      throw e;
    }
  }

  function doAnother() {
    if (!S.p) { addBot('we have not started yet 😄 tell me a mood or a show you liked.'); setChips(START_CHIPS); return; }
    const pick = nextPick();
    if (!pick) {
      addBot('that is the whole pile for this one 😅 want to tweak it (say "shorter" or "funnier") or throw me a new mood?');
      setChips(S.mode === 'like' ? ['more like that', 'why that one', 'surprise me'] : ['shorter', 'funnier', 'surprise me']);
      return;
    }
    markShown(pick);
    addBot(S.mode === 'like' ? 'next one with the same energy 🍿' : 'next up 🍿', [pick], S.p);
    setChips(PICK_CHIPS);
  }

  function rejectLast(index) {
    if (!S.p) { addBot('ok, forget that 😄 what do you feel like watching?'); setChips(START_CHIPS); return; }
    const m = refFor(index) || nextPick();
    if (!m) { addBot('which one should i drop? say "not 2".'); return; }
    S.skip[m.id] = 1;
    S.ranked = S.ranked.filter(function (x) { return x.id !== m.id; });
    addBot('fair, crossing off ' + titleOf(m) + ' 🙅');
    const pick = nextPick();
    if (pick) {
      markShown(pick);
      addBot('how about this one instead 👇', [pick], S.p);
      setChips(PICK_CHIPS);
    } else {
      addBot('that was the last one in this pile 😅 give me a slightly different ask and i will dig again.');
      setChips(START_CHIPS);
    }
  }

  async function doRefine(intent) {
    if (!S.p) { addBot('nothing to adjust yet 😄 tell me what you are looking for first.'); setChips(START_CHIPS); return; }
    const p = applyPatch(S.p, intent.patch);
    let cands;
    if (S.mode === 'like' && S.likeNodes.length) cands = S.likeNodes;
    else {
      if (!S.poolAll.length) {
        const typing = addTyping();
        try {
          const pd = await gql(L.buildPoolQueries());
          S.poolAll = L.poolList(pd);
        } catch (e) { drop(typing); throw e; }
        drop(typing);
      }
      cands = S.poolAll.concat(S.ranked);
    }
    const ranked = L.rankMedia(p, cands, Math.random);
    const pick = ranked.filter(function (m) { return !S.skip[m.id]; })[0] || null;
    if (!pick) {
      addBot('nothing in this pile fits "' + intent.label + '" 😕 try a different word or a new mood.');
      return;
    }
    S.p = p; S.ranked = ranked;
    newTopic();
    markShown(pick);
    addBot('alright, ' + intent.label + ' it is 👌 here is one:', [pick], p);
    setChips(PICK_CHIPS);
  }

  function showDetailBubble(m) {
    if (!m) { addBot('which one? say "tell me about 2" or tap "more info" on a card 🔎'); return; }
    S.detailFor = m;
    const t = titleOf(m);
    addDetail(m, pickOne(['all about ' + t + ' 📖', 'okay, here is the full tea on ' + t + ' ☕', 'everything i know about ' + t + ' 🍡']));
  }

  async function doSimilar(m) {
    if (!m) { addBot('which one? say "more like 2" after i show you a pick 🙂'); return; }
    const typing = addTyping();
    try {
      const recs = await gql(L.buildRecsQuery(m.id));
      const nodes = ((recs.Media && recs.Media.recommendations && recs.Media.recommendations.nodes) || [])
        .filter(function (n) { return n.mediaRecommendation && n.mediaRecommendation.id !== m.id && !n.mediaRecommendation.isAdult; })
        .map(function (n) { return n.mediaRecommendation; });
      drop(typing);
      if (!nodes.length) { addBot('anilist has no recommendations for ' + titleOf(m) + ' 😕 try a new mood?'); return; }
      S.mode = 'like'; S.liked = m; S.likeNodes = nodes; S.poolAll = []; S.p = L.parseQuery('');
      S.ranked = L.rankMedia(S.p, nodes, Math.random);
      newTopic();
      const pick = nextPick();
      markShown(pick);
      addBot('more like ' + titleOf(m) + ' 😎', [pick], S.p);
      setChips(['another one', 'why that one', 'tell me about 2', 'more like that']);
    } catch (e) {
      drop(typing);
      throw e;
    }
  }

  const TEA_LINES = [
    '☕ tea from the {world} universe: word is {a} keeps starting things and {b} keeps finishing them, and {c} is only there for the snacks 🍡',
    '☕ ooh, fresh gossip from {world}: someone swears they saw {a} sneaking out past midnight and {b} covering for them 👀 i said nothing.',
    '☕ {world} gossip: {a} and {b} had a whole silent standoff over the last dumpling, and {c} filmed the whole thing 📸',
    '☕ from the {world} world: {a} is the reason the group chat never sleeps, {b} muted it ages ago, and {c} still reads everything at 3am 🕒',
    '☕ heard this in {world}: {a} swears it was on purpose, {b} swears it was an accident, and {c} has receipts 🧾',
    '☕ hot tea from {world}: apparently {a} has a secret snack stash and {b} found it, so {c} is now the official taste tester 🍘',
  ];

  function teaLine(world, names) {
    const line = TEA_LINES[Math.floor(Math.random() * TEA_LINES.length)];
    const pool = names.slice();
    function take() { return pool.length ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0] : 'someone mysterious'; }
    return line.replace('{world}', world).replace('{a}', take()).replace('{b}', take()).replace('{c}', take());
  }

  async function teaFor(media) {
    const d = await gql(L.buildCharactersQuery(media.id));
    const edges = (((d.Media || {}).characters || {}).edges) || [];
    return edges.map(function (e) { return e.node && e.node.name && e.node.name.full; }).filter(Boolean);
  }

  async function doTea() {
    const typing = addTyping();
    try {
      function goodTea(m) {
        if (!m || !m.id) return false;
        if (m.format && /OVA|SPECIAL|MUSIC/i.test(m.format)) return false;
        return !/provisional|\bova\b|special|recap/i.test(titleOf(m));
      }
      const cands = S.ranked.filter(goodTea).slice(0, 8);
      let media = cands.length ? cands[Math.floor(Math.random() * cands.length)] : null;
      if (!media) {
        const d = await gql(L.buildTrendingQuery());
        const list = ((d.Page && d.Page.media) || []).filter(function (m) { return goodTea(m) && (m.averageScore || 0) >= 65; });
        if (list.length) {
          media = list[Math.floor(Math.random() * list.length)];
          S.byId[media.id] = media;
        }
      }
      drop(typing);
      if (!media) { addBot('my tea went cold 😅 ask me again in a second?'); return; }
      const world = titleOf(media);
      let names = [];
      try { names = await teaFor(media); } catch (e) { names = []; }
      if (names.length < 2) names = names.concat(['a very dramatic local', 'a suspiciously calm local', 'a local with a secret']);
      addBot(teaLine(world, names) + '\n\nwant a pick from that world too? say "like ' + world + '" 🍵');
      setChips(['spill the tea ☕', 'another one', 'surprise me']);
    } catch (e) {
      drop(typing);
      throw e;
    }
  }

  function greet(unlocked) {
    if (unlocked) {
      addBot("power unlocked ⚡ you can talk to me now.\n\ni'm mochi 🍡 a little spirit who hops between anime universes, sips tea with the locals and brings back gossip + what to watch.\nsay \"spill the tea\" for gossip ☕, or tell me a mood like \"short funny romance\" and i'll pitch you one pick at a time.");
    } else {
      addBot("heyy 👋 i'm mochi, a little spirit who fell out of a tv screen and now hops between anime universes. i sip tea with the locals and come back with gossip + what to watch.\nsay \"spill the tea\" if you want the gossip ☕, or tell me a mood like \"short funny romance\" and i'll pitch you one.");
    }
    setChips(START_CHIPS);
  }

  async function respond(text) {
    addUser(text);
    const intent = L.parseIntent(text, { hasResults: !!S.p });
    if (intent.type === 'greeting') {
      addBot('heyy 🍡 what are we getting into tonight? i can spill some tea ☕ or find you a pick.');
      setChips(START_CHIPS);
      return;
    }
    if (intent.type === 'thanks') { addBot('anytime 😌 say "another one" or throw me a new mood whenever.'); setChips(PICK_CHIPS); return; }
    if (intent.type === 'help') {
      addBot('i am mochi, a spirit who hops anime worlds 🍡 i bring back gossip ("spill the tea ☕") and picks from anilist. say a mood ("something cozy and short"), a scene ("anime about a girl who becomes a demon slayer") or a show you liked ("like frieren"). or just name a show ("what\'s shinchan about") and i\'ll tell you its story, cast and vibe. then follow up with "another one", "why that one", "shorter", "funnier" or "more like that".');
      setChips(START_CHIPS);
      return;
    }
    if (intent.type === 'tea') { await doTea(); return; }
    if (intent.type === 'more') { doAnother(); return; }
    if (intent.type === 'reject') { rejectLast(intent.index); return; }
    if (intent.type === 'refine') { await doRefine(intent); return; }
    if (intent.type === 'detail' || intent.type === 'similar') {
      // "tell me about shinchan", "more like cowboy bebop": a named show wins
      const subj = L.namedSubject(text);
      if (subj) { await doSearch(text, subj); return; }
      if (intent.type === 'detail') { showDetailBubble(refFor(intent.index)); return; }
      await doSimilar(refFor(intent.index)); return;
    }
    await doSearch(text);
  }

  function friendlyError(e) {
    const msg = e && e.message;
    if (msg === 'net') return 'i could not reach AniList 😕 check your internet and try again.';
    if (msg === 'slow') return 'AniList asked us to slow down for a second 😅 give it a few seconds and say it again.';
    return 'AniList did not answer properly (' + msg + ') 😕 try again in a moment.';
  }

  async function handle(text) {
    const q = String(text || '').trim();
    if (!q || S.busy) return;
    setBusy(true);
    try {
      await respond(q);
    } catch (e) {
      addBot(friendlyError(e));
    } finally {
      setBusy(false);
      try { box.focus(); } catch (e) {}
    }
  }

  function freshChat() {
    if (S.busy) return;
    chatEl.innerHTML = '';
    S.mode = null; S.p = null; S.poolAll = []; S.likeNodes = []; S.liked = null;
    S.ranked = []; newTopic(); S.byId = {}; S.chars = {};
    greet();
    try { box.focus(); } catch (e) {}
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    const v = box.value;
    box.value = '';
    handle(v);
  });
  chipsEl.addEventListener('click', function (ev) {
    const c = ev.target.closest('[data-send]');
    if (c) handle(c.getAttribute('data-send'));
  });
  chatEl.addEventListener('click', function (ev) {
    const b = ev.target.closest('[data-info]');
    if (!b) return;
    const m = S.byId[b.getAttribute('data-info')];
    if (m) showDetailBubble(m);
  });
  freshBtn.addEventListener('click', freshChat);

  // ---------- intro: mochi's tiny story, then the chat opens ----------
  const introEl = document.getElementById('intro');
  const sceneText = document.getElementById('sceneText');
  const powerCard = document.getElementById('powerCard');
  const introNext = document.getElementById('introNext');
  const skipIntro = document.getElementById('skipIntro');
  const introDots = document.getElementById('introDots');
  const appEl = document.querySelector('.app');
  const introMochi = document.getElementById('introMochi');
  const avatarEl = document.getElementById('avatar');
  if (introMochi) introMochi.innerHTML = MOCHI_SVG;
  if (avatarEl) avatarEl.innerHTML = MOCHI_SVG;
  const SCENES = [
    { text: 'a tiny spirit falls out of a tv screen 🍡', btn: 'next' },
    { text: 'it lands in a universe of cherry blossoms and neon lights 🌸', btn: 'next' },
    { text: 'it hops from world to world, trading tea for gossip ☕', btn: 'next' },
    { text: 'one night it spots a human staring at a glowing screen…', btn: 'next' },
    { text: 'so it walks over, waves, and shares a sip of tea with you 🍵', btn: 'next' },
    { text: 'you drink it. ⚡ you just got the power to open any anime world.', btn: 'start chatting', power: true },
  ];
  let introStep = 0;
  let introOver = false;

  function showScene(i) {
    introStep = i;
    introEl.setAttribute('data-scene', String(i));
    sceneText.textContent = SCENES[i].text;
    sceneText.style.animation = 'none';
    void sceneText.offsetWidth;
    sceneText.style.animation = '';
    powerCard.hidden = !SCENES[i].power;
    introNext.textContent = SCENES[i].btn;
    Array.prototype.forEach.call(introDots.children, function (d, j) {
      d.className = j === i ? 'on' : '';
    });
  }

  function finishIntro() {
    if (introOver) return;
    introOver = true;
    introEl.classList.add('done');
    appEl.removeAttribute('aria-hidden');
    try { introEl.setAttribute('inert', ''); } catch (e) {}
    setTimeout(function () { if (introEl && introEl.parentNode) introEl.parentNode.removeChild(introEl); }, 500);
    greet(true);
    try { box.focus(); } catch (e) {}
  }

  // story only moves when the person taps, never on its own
  function advanceIntro() {
    if (introOver) return;
    if (introStep >= SCENES.length - 1) { finishIntro(); return; }
    showScene(introStep + 1);
  }

  if (introEl) {
    appEl.setAttribute('aria-hidden', 'true');
    introNext.addEventListener('click', advanceIntro);
    skipIntro.addEventListener('click', finishIntro);
    showScene(0);
  } else {
    greet(true);
    try { box.focus(); } catch (e) {}
  }
})();
