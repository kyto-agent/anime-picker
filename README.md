# anime picker

tell it what you feel like watching (`short funny romance`, `dark samurai`, `action movie`, `like frieren`) and it picks real titles from [AniList](https://anilist.co)'s free public GraphQL api. no api key, no login, no build step.

live: https://kyto.devanshx.com/anime-picker/

## files
- `index.html` · `styles.css` · `app.js` (the page)
- `logic.js` (plain-english ask -> AniList filters, and the ranking). shared by the browser and the tests.
- `test/logic.test.js` (`node test/logic.test.js`, 26 checks including live api smoke)

## run locally
`python3 -m http.server 8080` in this folder, open http://localhost:8080

## notes
- adult titles are excluded, and sequels / recap specials get pushed down unless you ask for them.
- "like X" uses AniList's recommendations for that title. typos like `attack on titian` or `frierin` fall back to shorter search terms plus fuzzy title matching, and say what they read it as.
- if the exact mix returns fewer than 3, it loosens the filters (drops tags, then extra genres) rather than showing nothing.
