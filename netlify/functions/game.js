// Netlify adapter: reuses the same game logic as Vercel's api/game.js
const game = require('../../api/game.js');

exports.handler = (event) =>
  new Promise((resolve) => {
    const res = {
      code: 200,
      setHeader() {},
      status(c) { this.code = c; return this; },
      json(j) {
        resolve({
          statusCode: this.code,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          body: JSON.stringify(j),
        });
      },
    };
    game({ method: event.httpMethod, body: event.body }, res);
  });
