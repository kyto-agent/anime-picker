# mochi · anime worlds (anime picker)

mochi is a little spirit who fell out of a tv screen and hops between anime universes, bringing back gossip ("tea") and picks. a chat that talks anime with you: tell it a mood, a scene, or a show you liked, and it keeps the conversation going. real titles from [AniList](https://anilist.co)'s free public GraphQL api, no api key, no login, no build step.

live: https://kyto.devanshx.com/anime-picker/

## what you can say
- start: `short funny romance`, `anime about a girl who becomes a demon slayer`, `like frieren`, `something that will make me cry`, `surprise me`
- follow up: `another one`, `shorter`, `funnier`, `sadder`, `cozier`, `darker`, `make it a movie`, `older ones`, `not 2` / `no` / `skip`
- ask about a pick: `why that one`, `tell me about 2`, `where can i watch it`, or tap `more info` on a card (shows synopsis, tags, studio and streaming links)
- dig sideways: `more like that` / `more like 2`
- gossip: `spill the tea ☕` / `any gossip?` (in-character tea brewed from a real AniList cast list; the app is a roleplay character)
- on load: a short animated intro where mochi pops out of a tv, hops worlds, and hands you the power (skip button always there; then the chat opens with the unlocked greeting)
- mochi is an animated svg character (blinks, waves, leaf sways, sparkle) used big in the intro and as the chat avatar

follow-ups reuse the pool already fetched, so they are instant and don't hit the api again.

## files
- `index.html` · `styles.css` · `app.js` (the chat page: bubbles, cards, detail view, conversation state)
- `logic.js` (`parseQuery` ask -> AniList filters, ranking, sentence matching, and `parseIntent` for follow-ups). shared by the browser and the tests.
- `test/logic.test.js` (`node test/logic.test.js`, 31 checks including live api smoke)

## run locally
`python3 -m http.server 8080` in this folder, open http://localhost:8080

## notes
- adult titles are excluded, and sequels / recap specials get pushed down unless you ask for them.
- sentences work, not just keywords: words it doesn't recognise ("demon slayer", "trapped", "kids") are matched against each title's name, tags, genres and synopsis on a ~200-title pool pulled in one request. small typos in mood words ("funy rommance") are corrected too.
- "like X" uses AniList's recommendations for that title. typos like `attack on titian` or `frierin` fall back to shorter search terms plus fuzzy title matching, and say what they read it as.
- if the exact mix returns fewer than 3, it loosens the filters (drops tags, then extra genres) rather than showing nothing.
- the conversation lives in memory only (kyto.devanshx.com pages are CSP-sandboxed, so no localStorage). reload starts fresh.
- there is no LLM key behind this: the chat feel comes from a stateful intent parser plus AniList data, so it can't invent facts about characters or plot beyond what AniList has.
