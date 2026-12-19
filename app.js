// anime chat: a conversation layer over AniList's free public graphql api.
// it remembers the current topic, so follow-ups like "another one", "shorter",
// "funnier", "why that one", "tell me about 2" or "more like that" work.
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

  const START_CHIPS = ['short funny romance', 'anime about a girl who becomes a demon slayer', 'like frieren', 'surprise me'];

  const S = {
    mode: null,        // 'search' | 'like'
    p: null,           // parsed ask for the current topic
    poolAll: [],       // raw search candidates
    likeNodes: [],     // recommendation candidates
    liked: null,
    ranked: [],        // ordered picks for the current topic
    seen: {},          // id -> 1 (already shown)
    skip: {},          // id -> 1 (user turned it down)
    shownCount: 0,
    lastBatch: [],     // picks in the newest reply
    detailFor: null,
    byId: {},
    busy: false,
  };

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
    const n = m.studios && m.studios.nodes;
    return n && n.length ? n[0].name : '';
  }
  function scrollEnd() {
    try { window.scrollTo(0, document.body.scrollHeight); } catch (e) {}
  }

  // ---------- painting ----------
  function addUser(text) {
    const wrap = document.createElement('div');
    wrap.className = 'msg user';
    const b = document.createElement('div');
    b.className = 'bubble';
    b.textContent = text;
    wrap.appendChild(b);
    chatEl.appendChild(wrap);
    scrollEnd();
  }

  function addBot(text, mediaList, p) {
    const wrap = document.createElement('div');
    wrap.className = 'msg bot';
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
      cards.innerHTML = mediaList.map(function (m, i) {
        S.byId[m.id] = m;
        return cardHtml(p, m, i + 1);
      }).join('');
      b.appendChild(cards);
    }
    wrap.appendChild(b);
    chatEl.appendChild(wrap);
    scrollEnd();
    return b;
  }

  function cardHtml(p, m, n) {
    const title = titleOf(m);
    const romaji = romajiOf(m);
    const desc = L.cleanDescription(m.description);
    const why = p && !p.surprise ? L.whyText(p, m) : [];
    const meta = metaBits(m).map(function (b) { return '<span>' + esc(b) + '</span>'; }).join('<i>·</i>');
    const studio = studioOf(m);
    const cover = m.coverImage && m.coverImage.large;
    return '' +
      '<article class="card">' +
        '<span class="num" aria-hidden="true">' + n + '</span>' +
        '<a class="cover" href="' + esc(m.siteUrl) + '" target="_blank" rel="noopener" tabindex="-1">' +
          (cover ? '<img src="' + esc(cover) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '') +
        '</a>' +
        '<div class="body">' +
          '<h3 class="title"><a href="' + esc(m.siteUrl) + '" target="_blank" rel="noopener">' + esc(title) + '</a></h3>' +
          (romaji ? '<p class="romaji">' + esc(romaji) + '</p>' : '') +
          '<p class="meta">' + meta + '</p>' +
          (why.length ? '<p class="why">fits: ' + esc(why.join(', ')) + '</p>' : '') +
          (desc ? '<p class="desc">' + esc(desc) + '</p>' : '') +
          '<p class="foot">' + (studio ? esc(studio) + ' · ' : '') +
            '<a href="' + esc(m.siteUrl) + '" target="_blank" rel="noopener">AniList</a> · ' +
            '<button type="button" class="linkish" data-info="' + m.id + '">more info</button></p>' +
        '</div>' +
      '</article>';
  }

  function addTyping() {
    const wrap = document.createElement('div');
    wrap.className = 'msg bot typing';
    wrap.innerHTML = '<div class="bubble"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>';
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
  function markSeen(batch) {
    batch.forEach(function (m) { S.seen[m.id] = 1; });
    S.shownCount += batch.length;
    S.lastBatch = batch;
    S.detailFor = batch[0] || S.detailFor;
  }
  function nextPicks(n) {
    return S.ranked.filter(function (m) { return !S.seen[m.id] && !S.skip[m.id]; }).slice(0, n || 3);
  }
  function refFor(index) {
    if (index === 0) return S.lastBatch[S.lastBatch.length - 1] || S.detailFor || null;
    if (index && index >= 1) return S.lastBatch[index - 1] || null;
    return S.detailFor || (S.lastBatch && S.lastBatch[0]) || null;
  }

  // exact anilist search first; if that misses (usually a typo like "titian"),
  // try shorter pieces of the title and pick the closest real title ourselves.
  async function findLikedTitle(term) {
    let found = null;
    try { found = await gql(L.buildLikeSearch(term)); } catch (e) { found = null; }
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

  function newTopic() {
    S.seen = {}; S.skip = {}; S.shownCount = 0; S.lastBatch = [];
  }

  function applyPatch(p0, patch) {
    const p = JSON.parse(JSON.stringify(p0));
    function add(arr, vals) { (vals || []).forEach(function (v) { if (arr.indexOf(v) === -1) arr.push(v); }); }
    function rm(arr, vals) { return arr.filter(function (v) { return (vals || []).indexOf(v) === -1; }); }
    add(p.genres, patch.addGenres); p.genres = rm(p.genres, patch.removeGenres);
    add(p.tags, patch.addTags); p.tags = rm(p.tags, patch.removeTags);
    add(p.softTags, patch.addSoft); p.softTags = rm(p.softTags, patch.removeSoft);
    p.softTags = p.softTags.filter(function (t) { return p.tags.indexOf(t) === -1; });
    if (patch.format) { p.format = patch.format; }
    if ('maxEp' in patch) p.maxEp = patch.maxEp;
    if ('minEp' in patch) p.minEp = patch.minEp;
    if (patch.yearFrom) p.yearFrom = Math.max(p.yearFrom || 0, patch.yearFrom);
    if (patch.yearTo) p.yearTo = Math.min(p.yearTo || 9999, patch.yearTo);
    if (patch.popular) p.popular = true;
    if (patch.underrated) p.underrated = true;
    if (p.format === 'MOVIE') { p.maxEp = null; p.minEp = null; }
    return p;
  }

  const PICK_CHIPS = ['another one', 'why that one', 'shorter', 'funnier'];

  async function doSearch(text) {
    const p = L.parseQuery(text);
    newTopic();
    S.detailFor = null;
    const typing = addTyping();
    try {
      if (p.like) {
        const hit = await findLikedTitle(p.like);
        if (!hit) {
          drop(typing);
          addBot('i could not find an anime called "' + p.like + '". try the english or romaji name, or describe the vibe instead.');
          setChips(START_CHIPS);
          return;
        }
        const liked = hit.media;
        const recs = await gql(L.buildRecsQuery(liked.id));
        const nodes = ((recs.Media && recs.Media.recommendations && recs.Media.recommendations.nodes) || [])
          .filter(function (n) { return n.mediaRecommendation && n.mediaRecommendation.id !== liked.id && !n.mediaRecommendation.isAdult; })
          .map(function (n) { return n.mediaRecommendation; });
        S.mode = 'like'; S.liked = liked; S.likeNodes = nodes; S.poolAll = []; S.p = p;
        S.ranked = L.rankMedia(p, nodes, Math.random);
        const batch = nextPicks(3);
        drop(typing);
        if (!batch.length) {
          addBot('anilist has no close recommendations for ' + titleOf(liked) + '. want to describe a mood instead?');
          setChips(START_CHIPS);
          return;
        }
        markSeen(batch);
        const fix = hit.corrected ? ' (took "' + p.like + '" as ' + titleOf(liked) + ')' : '';
        addBot('if you liked ' + titleOf(liked) + fix + ', these usually hit the same spot:', batch, p);
        setChips(['another one', 'tell me about 2', 'more like that', 'why that one']);
        return;
      }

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
      const batch = nextPicks(3);
      drop(typing);
      if (!batch.length) {
        addBot('nothing on anilist matched that one. try a mood, like "something funny and short" or "a dark samurai movie".');
        setChips(START_CHIPS);
        return;
      }
      markSeen(batch);
      let intro;
      if (!filtersOn) {
        if (freeText) intro = 'reading "' + p.leftovers.join(' ') + '" against the synopses and tags. here is what fits:';
        else if (p.surprise) intro = 'alright, closing my eyes and picking:';
        else intro = 'did not catch a specific mood there, so here is what people rate highest:';
      } else {
        intro = 'got it: ' + (p.labels.length ? p.labels.join(', ') : 'anime') + '. here is what i would start with:';
        if (p.genres.length > 1 && !(batch[0] && p.genres.every(function (g) { return (batch[0].genres || []).indexOf(g) !== -1; }))) {
          intro += ' (loosened the ask a little to find enough)';
        }
      }
      addBot(intro, batch, p);
      setChips(PICK_CHIPS);
    } catch (e) {
      drop(typing);
      throw e;
    }
  }

  function showMore() {
    if (!S.p) { addBot('what are we looking for? tell me a mood or a show you liked.'); return; }
    const batch = nextPicks(3);
    if (!batch.length) {
      if (S.ranked.length) {
        addBot(S.mode === 'like'
          ? 'that is all the close matches anilist had for that one. want me to loosen it? say "funnier" or "shorter", or start a new mood.'
          : 'that is the whole pile for this ask. give me a new mood or a word or two more and i will dig again.');
      } else {
        addBot('nothing to show yet. tell me what you feel like watching.');
      }
      return;
    }
    markSeen(batch);
    addBot(S.mode === 'like' ? 'a few more like that:' : 'a few more from the same pile:', batch, S.p);
    setChips(PICK_CHIPS);
  }

  function rejectLast(index) {
    if (!S.p) { addBot('ok, forget that. what do you feel like watching?'); return; }
    const m = refFor(index) || nextPicks(1)[0];
    if (!m) { addBot('which one should i drop? say "not 2".'); return; }
    S.skip[m.id] = 1;
    S.ranked = S.ranked.filter(function (x) { return x.id !== m.id; });
    addBot('fair, crossing off ' + titleOf(m) + '.');
    const batch = nextPicks(2);
    if (batch.length) {
      markSeen(batch);
      addBot(batch.length === 1 ? 'how about this one instead:' : 'how about these instead:', batch, S.p);
      setChips(PICK_CHIPS);
    } else {
      addBot('that was the last one in this pile. give me a slightly different ask and i will find more.');
      setChips(START_CHIPS);
    }
  }

  async function doRefine(intent) {
    if (!S.p) { addBot('nothing to adjust yet. tell me what you are looking for first.'); return; }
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
    const batch = ranked.filter(function (m) { return !S.skip[m.id]; }).slice(0, 3);
    if (!batch.length) {
      addBot('nothing in this pile fits "' + intent.label + '". try a different word or a new mood.');
      return;
    }
    S.p = p; S.ranked = ranked;
    newTopic();
    markSeen(batch);
    addBot('ok, ' + intent.label + ' it is. how about these:', batch, p);
    setChips(PICK_CHIPS);
  }

  function showDetailBubble(m) {
    if (!m) { addBot('which one? say "tell me about 2" or tap "more info" on a card.'); return; }
    S.detailFor = m;
    const cover = m.coverImage && m.coverImage.large;
    const meta = metaBits(m).map(function (b) { return '<span>' + esc(b) + '</span>'; }).join('<i>·</i>');
    const studio = studioOf(m);
    const desc = L.cleanDescription(m.description) || 'no synopsis on AniList for this one.';
    const genres = (m.genres || []).slice(0, 5);
    const tags = (m.tags || []).filter(function (t) { return !t.isMediaSpoiler; }).sort(function (a, b) { return (b.rank || 0) - (a.rank || 0); }).slice(0, 5).map(function (t) { return t.name; });
    const stream = L.streamingLinks(m);
    const why = L.whyText(S.p || {}, m);
    const wrap = document.createElement('div');
    wrap.className = 'msg bot';
    const b = document.createElement('div');
    b.className = 'bubble detail';
    let html = '' +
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
        ? 'watch on: ' + stream.slice(0, 4).map(function (l) { return '<a class="pill" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.site) + '</a>'; }).join('')
        : 'no streaming link listed on its AniList page.') +
        ' <a class="pill" href="' + esc(m.siteUrl) + '" target="_blank" rel="noopener">AniList page</a></p>';
    b.innerHTML = html;
    wrap.appendChild(b);
    chatEl.appendChild(wrap);
    scrollEnd();
    setChips(['more like that', 'tell me about 2', 'another one', 'why that one']);
  }

  async function doSimilar(m) {
    if (!m) { addBot('which one? say "more like that" after i show you picks, or "more like 2".'); return; }
    const typing = addTyping();
    try {
      const recs = await gql(L.buildRecsQuery(m.id));
      const nodes = ((recs.Media && recs.Media.recommendations && recs.Media.recommendations.nodes) || [])
        .filter(function (n) { return n.mediaRecommendation && n.mediaRecommendation.id !== m.id && !n.mediaRecommendation.isAdult; })
        .map(function (n) { return n.mediaRecommendation; });
      if (!nodes.length) { drop(typing); addBot('anilist has no recommendations for ' + titleOf(m) + '. try a new mood?'); return; }
      S.mode = 'like'; S.liked = m; S.likeNodes = nodes; S.poolAll = []; S.p = L.parseQuery('');
      S.ranked = L.rankMedia(S.p, nodes, Math.random);
      newTopic();
      const batch = nextPicks(3);
      drop(typing);
      markSeen(batch);
      addBot('more like ' + titleOf(m) + ':', batch, S.p);
      setChips(['another one', 'tell me about 2', 'more like that', 'why that one']);
    } catch (e) {
      drop(typing);
      throw e;
    }
  }

  async function respond(text) {
    addUser(text);
    const intent = L.parseIntent(text, { hasResults: !!S.p });
    if (intent.type === 'greeting') {
      addBot('hey! tell me what you feel like watching, a scene you want more of, or a show you liked (say "like frieren").');
      setChips(START_CHIPS);
      return;
    }
    if (intent.type === 'thanks') { addBot('anytime. say "another one" or throw me a new mood whenever.'); return; }
    if (intent.type === 'help') {
      addBot('i pick anime from anilist and remember the conversation. things you can say: a mood ("something cozy and short"), a scene ("anime about a girl who becomes a demon slayer"), a show you liked ("like frieren"), then follow up with "another one", "why that one", "shorter", "funnier", "not 2", "tell me about 2", or "more like that".');
      setChips(START_CHIPS);
      return;
    }
    if (intent.type === 'more') { showMore(); return; }
    if (intent.type === 'reject') { rejectLast(intent.index); return; }
    if (intent.type === 'refine') { await doRefine(intent); return; }
    if (intent.type === 'detail') { showDetailBubble(refFor(intent.index)); return; }
    if (intent.type === 'similar') { await doSimilar(refFor(intent.index)); return; }
    await doSearch(text);
  }

  function friendlyError(e) {
    const msg = e && e.message;
    if (msg === 'net') return 'i could not reach AniList. check your internet and try again.';
    if (msg === 'slow') return 'AniList asked us to slow down for a second. give it a few seconds and say it again.';
    return 'AniList did not answer properly (' + msg + '). try again in a moment.';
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

  // first paint
  addBot('hey, i am your anime desk. tell me a mood, a scene you want more of, or a show you already liked. i remember the conversation, so you can keep talking: "another one", "shorter", "funnier", "why that one", "tell me about 2", "more like that".');
  setChips(START_CHIPS);
  try { box.focus(); } catch (e) {}
})();
