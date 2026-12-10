/* eslint-disable @typescript-eslint/no-require-imports */
// Entry point for cPanel "Setup Node.js App" (Phusion Passenger).
// Set "Application startup file" to server.js. Run `npm run build` first:
// this file serves the production build in .next and does not build it.
const { createServer } = require("http");
const next = require("next");

const port = process.env.PORT || 3000;
// Only run the dev server when explicitly asked; cPanel does not always set
// NODE_ENV, and dev mode on a shared host is slow and memory hungry.
const dev = process.env.NODE_ENV === "development";
if (!dev) process.env.NODE_ENV = "production";
const app = next({ dev, dir: __dirname });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    createServer((req, res) => handle(req, res)).listen(port, (err) => {
      if (err) throw err;
      console.log(`> Ready on http://localhost:${port} (${dev ? "dev" : "production"})`);
    });
  })
  .catch((err) => {
    console.error("Failed to start Next.js. Did you run `npm run build`?", err);
    process.exit(1);
  });
