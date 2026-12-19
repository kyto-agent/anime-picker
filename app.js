// talks to anilist's free public graphql api (no key) and paints the results.
// note: kyto.devanshx.com serves every page with CSP sandbox (no localStorage),
// so nothing here touches storage.
(function () {
  const L = window.AnimeLogic;
  const API = 'https://graphql.anilist.co';
  const form = document.getElementById('findForm');
  const box = document.getElementById('want');
  const btn = document.getElementById('findBtn');
  const statusEl = document.getElementById('status');
  const resultsEl = document.getElementById('results');
  const heardEl = document.getElementById('heard');
  const moreBtn = document.getElementById('moreBtn');

  let pool = [];      // full ranked list for the current ask
  let shown = 0;
  let busy = false;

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
    const t = m.title || {};
    return t.english || t.romaji || t.native || 'Untitled';
  }
  function romajiOf(m) {
    const t = m.title || {};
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
          '<h2 class="title"><a href="' + esc(m.siteUrl) + '" target="_blank" rel="noopener">' + esc(title) + '</a></h2>' +
          (romaji ? '<p class="romaji">' + esc(romaji) + '</p>' : '') +
          '<p class="meta">' + meta + '</p>' +
          (why.length ? '<p class="why">fits: ' + esc(why.join(', ')) + '</p>' : '') +
          (desc ? '<p class="desc">' + esc(desc) + '</p>' : '') +
          '<p class="foot">' + (studio ? esc(studio) + ' · ' : '') + '<a href="' + esc(m.siteUrl) + '" target="_blank" rel="noopener">see it on AniList</a></p>' +
        '</div>' +
      '</article>';
  }

  function paintMore() {
    const next = pool.slice(shown, shown + 8);
    resultsEl.insertAdjacentHTML('beforeend', next.map(function (m) { return cardHtml(pool._p, m); }).join(''));
    shown += next.length;
    moreBtn.hidden = shown >= pool.length;
    moreBtn.textContent = 'show ' + Math.min(8, pool.length - shown) + ' more';
  }

  function setStatus(msg, isErr) {
    statusEl.textContent = msg || '';
    statusEl.className = 'status' + (isErr ? ' err' : '');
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

  async function run(text) {
    if (busy) return;
    const q = String(text || '').trim();
    if (!q) { box.focus(); setStatus('type what you feel like watching first'); return; }
    busy = true;
    btn.disabled = true;
    moreBtn.hidden = true;
    resultsEl.innerHTML = '';
    heardEl.innerHTML = '';
    setStatus('looking through AniList…');
    const p = L.parseQuery(q);

    try {
      let list = [];
      let headline = '';

      if (p.like) {
        const hit = await findLikedTitle(p.like);
        if (!hit) {
          setStatus('could not find an anime called "' + p.like + '". try the english or romaji name', true);
          return;
        }
        const liked = hit.media;
        const recs = await gql(L.buildRecsQuery(liked.id));
        const named = titleOf(liked);
        const nodes = (recs.Media.recommendations.nodes || [])
          .filter(function (n) { return n.mediaRecommendation && n.mediaRecommendation.id !== liked.id && !n.mediaRecommendation.isAdult; })
          .map(function (n) { return n.mediaRecommendation; });
        list = L.rankMedia(p, nodes, Math.random);
        const fix = hit.corrected ? ' (read "' + p.like + '" as ' + named + ')' : '';
        headline = 'people who watched ' + named + ' also liked these' + fix;
        if (!list.length) {
          setStatus('nothing close to "' + p.like + '" came back. try another title', true);
          return;
        }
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
        // free-form asks (or a pure "surprise me") also search the broad pool and
        // score every title against the words the fixed dictionary did not know.
        if (freeText || !filtersOn) {
          const pd = await gql(L.buildPoolQueries());
          const poolMedia = L.poolList(pd);
          const cands = filtersOn ? hits.concat(poolMedia) : poolMedia;
          hits = L.rankMedia(p, cands, Math.random);
          if (freeText && hits.length) {
            const matched = hits.filter(function (m) { return L.textScore(p, m) > 0; });
            const rest = hits.filter(function (m) { return L.textScore(p, m) === 0; });
            if (matched.length >= 3) hits = matched.concat(rest);
          }
        }
        list = hits;
        if (!filtersOn) {
          if (freeText) headline = 'found by reading the whole ask';
          else headline = p.surprise ? 'surprise picks from the high rated pile' : 'did not catch a mood there, so here is what people rate highest';
        } else {
          headline = 'picked for: ' + (p.labels.length ? p.labels.join(', ') : q);
          if (p.genres.length > 1 && !(hits[0] && p.genres.every(function (g) { return (hits[0].genres || []).indexOf(g) !== -1; }))) {
            headline += ' (had to loosen the ask a bit to find enough)';
          }
        }
      }

      if (!list.length) {
        setStatus('no anime matched that. try fewer words, like "funny romance" or "action movie"', true);
        return;
      }

      pool = list;
      pool._p = p;
      shown = 0;
      setStatus('');
      heardEl.innerHTML = '<span class="heard-k">you asked for</span> ' + esc(q) + (headline ? ' <span class="heard-k">· ' + esc(headline) + '</span>' : '');
      paintMore();
      moreBtn.scrollIntoView({ block: 'nearest' });
    } catch (e) {
      const msg = e && e.message;
      if (msg === 'net') setStatus('could not reach AniList. check your internet and try again', true);
      else if (msg === 'slow') setStatus('AniList asked us to slow down. wait a few seconds and press find again', true);
      else setStatus('AniList did not answer properly (' + msg + '). try again in a moment', true);
    } finally {
      busy = false;
      btn.disabled = false;
    }
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    run(box.value);
  });
  moreBtn.addEventListener('click', paintMore);
  document.querySelectorAll('.chip').forEach(function (c) {
    c.addEventListener('click', function () {
      box.value = c.getAttribute('data-q');
      run(c.getAttribute('data-q'));
    });
  });
  box.focus();
})();
