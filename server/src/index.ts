import { createServer } from 'node:http';
import { parseArgs } from 'node:util';
import { Server } from 'socket.io';

// `npm run dev` pins the port, since a PORT meant for the client may be set. Hosts set PORT.
const { values } = parseArgs({ options: { port: { type: 'string' } } });
const PORT = Number(values.port ?? process.env.PORT ?? 3180);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN?.split(',') ?? ['http://localhost:5180'];

const http = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(404).end();
});

// Rooms and game events arrive in milestone 6.
const io = new Server(http, { cors: { origin: CLIENT_ORIGIN } });
io.on('connection', (socket) => {
  console.log(`baker connected: ${socket.id}`);
});

http.listen(PORT, () => console.log(`Sweet 2026 server on http://localhost:${PORT}`));
