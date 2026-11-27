# Party Arcade

A party-game site in the style of Jackbox. Open it on a TV or laptop, everyone joins on their phone with a 4-letter code.
The host picks the game in the lobby. Up to 40 players (3 minimum; trivia works from 2).

| Game | What happens |
|---|---|
| 🤥 **Total Bluff** | A real-fact question with a blank. Everyone writes a believable fake answer, then tries to spot the truth. +1000 for the truth, +500 per friend you fool. 107 questions + your own. |
| 😂 **Quip Clash** | Everyone writes funny answers to 2 prompts. Two answers duel, the crowd votes. Unanimous wins get a QUIPLASH! bonus. Final round "Last Lash": everyone answers one prompt for triple points. |
| 💀 **Last One Standing** | Multiple-choice trivia that gets harder. Everyone has hearts; wrong or too-slow answers cost one. Last player standing wins. 115 questions. |
| 🎨 **Doodle Champion** | A drawing tournament. Pairs draw the same silly prompt on their phones, everyone else votes anonymously, winners advance through a bracket to one champion. |

Includes synthesized background music and quirky sound effects (no audio files needed), animated reveals, and confetti.

## Project layout

```
api/game.js            one serverless endpoint: rooms, players, host/player actions
api/_lib.js            shared database helpers
api/_games/<game>.js   the rules of each game (bluff, quiplash, trivia, champion)
public/index.html      page shell
public/css/style.css   all styles
public/js/core.js      shared client: lobby, game picker, polling, timers
public/js/audio.js     music + sound effects
public/js/games/*.js   host screen + phone screen for each game
netlify.toml, netlify/ only needed for Netlify
```

Adding a new game = one file in `api/_games/`, one in `public/js/games/`, one `require` line in `api/game.js`
and one `<script>` line in `public/index.html`.

## Deploy on Vercel

1. Push this repo to GitHub (files at the top level).
2. https://vercel.com/new -> import the repo. Framework preset **Other**, no build command.
3. In the Vercel project: **Storage -> Marketplace -> Upstash Redis** (free) -> create and **connect to the project**
   (this adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`).
4. **Redeploy**. Open the site, click **Host a game**.

Every push to `main` redeploys production. Pushes to other branches get a preview URL.

## Deploy on Netlify instead

Import the repo, create a free Redis at https://upstash.com, add `UPSTASH_REDIS_REST_URL` and
`UPSTASH_REDIS_REST_TOKEN` as environment variables, redeploy.

## Big groups (up to 40 players)

- **Total Bluff:** everyone writes a lie, but only 7 lies (plus the truth) go on screen per round. Players whose lies were shown the fewest times get priority, so everyone gets a turn.
- **Quip Clash:** with more than 10 players, each round has at most 10 duels (one prompt per duelist, rotating so everyone duels). Everyone else is the audience and votes. The Last Lash always lets everyone write, and shows 10 answers.
- **Last One Standing / Doodle Champion:** no limits; screens switch to compact layouts for big rooms.
- Phones poll the server a bit slower in big rooms (2s up to 12 players, 3s above 20) and the server caches reads for ~1s,
  which keeps the number of Upstash Redis commands down. A 30-player half-hour game is on the order of 100k commands,
  so check your Upstash plan's command limit (the free tier has a monthly cap; pay-as-you-go is cheap).

## Host tips

- Click once anywhere on the host screen if you don't hear music (browsers block audio until a click).
  The two round buttons at the bottom right toggle music and sound effects.
- Total Bluff: **My own questions** in the lobby lets you add your own (use `____` for the blank).
- Doodle Champion works best on phones/tablets; the host screen replays each drawing before the vote.
- Keep the host tab open during a game. It drives the timers.
- Rooms are deleted automatically after 6 hours.
