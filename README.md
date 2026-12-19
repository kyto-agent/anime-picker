# anime picker

tell it what you feel like watching (`short funny romance`, `dark samurai`, `action movie`, `like frieren`, `anime about a girl who becomes a demon slayer`) and it picks real titles from [AniList](https://anilist.co)'s free public GraphQL api. no api key, no login, no build step.

live: https://kyto.devanshx.com/anime-picker/

## files
- `index.html` · `styles.css` · `app.js` (the page)
- `logic.js` (plain-english ask -> AniList filters, and the ranking). shared by the browser and the tests.
- `test/logic.test.js` (`node test/logic.test.js`, 30 checks including live api smoke)

## run locally
`python3 -m http.server 8080` in this folder, open http://localhost:8080

## notes
- adult titles are excluded, and sequels / recap specials get pushed down unless you ask for them.
- sentences work, not just keywords: words it doesn't recognise ("demon slayer", "trapped", "kids") are matched against each title's name, tags, genres and synopsis on a ~200-title pool pulled in one request. small typos in mood words ("funy rommance") are corrected too.
- "like X" uses AniList's recommendations for that title. typos like `attack on titian` or `frierin` fall back to shorter search terms plus fuzzy title matching, and say what they read it as.
- if the exact mix returns fewer than 3, it loosens the filters (drops tags, then extra genres) rather than showing nothing.
