# Total Bluff

A Jackbox-style bluffing party game for 3-12 players. Open it on a TV or laptop, everyone joins on their phone.

1. **Lie** - a real-fact question appears with a blank. Everyone writes the most believable fake answer.
2. **Guess** - all the answers (and the truth) are shown. Everyone picks what they think is real.
3. **Score** - +1000 for finding the truth, +500 for every player your lie fools. Last round is double points.

Features: 50+ built-in questions, host-written custom questions, quirky synthesized background music and
sound effects (no audio files needed), animated reveal, awards, and a podium.

## Files

```
api/game.js        backend (serverless function)
public/index.html  the whole front end (host screen + phone screen)
package.json       minimal config
netlify.toml, netlify/functions/game.js   only needed if you deploy on Netlify instead of Vercel
```

## Deploy on Vercel

1. Upload this folder's contents to a new GitHub repository (the files must be at the top level of the repo).
2. Go to https://vercel.com/new, import the repo. Leave everything on default (Framework preset: **Other**, no build command).
3. In the Vercel project open **Storage** -> **Marketplace** -> **Upstash Redis** (free plan) -> create it and **connect it to the project**.
   This adds the `KV_REST_API_URL` and `KV_REST_API_TOKEN` environment variables automatically.
4. **Redeploy** (Deployments -> ... -> Redeploy) so the new variables are picked up.
5. Open your site on the big screen, click **Host a game**, and have friends join with the 4-letter code.

## Deploy on Netlify instead

1. Import the repo at https://app.netlify.com (`netlify.toml` already sets everything).
2. Create a free Redis database at https://upstash.com and copy its REST URL and REST token.
3. In Netlify -> Site configuration -> Environment variables add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
4. Redeploy.

## Host tips

- Click anywhere on the host screen once if you don't hear music (browsers block audio until you click).
  The two round buttons at the bottom right toggle the music and the sound effects.
- **My own questions** (in the lobby) lets you write your own: use `____` for the blank and give the real answer.
  Your questions are asked first, then random built-in ones. They are saved in that browser for next time.
- Keep the host tab open during the game. It drives the timers.
- Rooms are deleted automatically after 6 hours.
