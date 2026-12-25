# האחרון על האי

A Hebrew survival reality game: six contestants, five episodes, one elimination in each. Static page, no build step.

Every episode has five parts: the opening, a scene at camp, a playable immunity challenge, a round of strategy, and the tribal council. In the last episode the four who were eliminated choose the winner. You can play one contestant or only watch.

- `js/cast.js`: the contestants, with their names, strengths, weaknesses, gender (`g`) and numbers (`stats`), and how they are drawn. Start here to change someone
- `js/story.js`: all the words
- `js/challenges.js`: the five challenges
- `js/season.js`: who likes whom, votes, alliances, the idol and the jury
- `js/game.js`: the pages, sound and saving (localStorage, at the start of each part)

Tests: `node test/season.test.js` (rules and balance), `node test/play.test.js` (whole seasons in a browser), `node test/challenges.test.js` (a bot plays every challenge).
