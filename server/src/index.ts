import { createServer } from 'node:http';
import { parseArgs } from 'node:util';
import { parseOrigins, startGame } from './server';

// `npm run dev` pins the port, since a PORT meant for the client may be set. Hosts set PORT.
const { values } = parseArgs({ options: { port: { type: 'string' } } });
const PORT = Number(values.port ?? process.env.PORT ?? 3180);
const CLIENT_ORIGIN = parseOrigins(process.env.CLIENT_ORIGIN ?? 'http://localhost:5180');

const http = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(404).end();
});

const game = startGame(http, CLIENT_ORIGIN);

http.listen(PORT, () => console.log(`Sweet 2026 server on port ${PORT}, for ${CLIENT_ORIGIN.join(', ')}`));

// Hosts ask politely before a restart. Saying goodbye lets players reconnect right away.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    void game.stop().finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}
