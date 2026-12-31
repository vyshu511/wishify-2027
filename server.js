
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const TTL = 24 * 60 * 60 * 1000;

// Gifts are stored temporarily in server memory.
const gifts = new Map();

// Temporary rate limiting.
const hits = new Map();

setInterval(() => {
  hits.clear();
}, 60000).unref();

// Automatically remove gifts after 24 hours.
// Note: server restart or sleep can still erase all gifts.
setInterval(() => {
  const now = Date.now();

  for (const [id, gift] of gifts) {
    if (gift.expiresAt <= now) {
      gifts.delete(id);
    }
  }
}, 60000).unref();

const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.html': 'text/html; charset=utf-8'
};

const server = http.createServer(async (req, res) => {

  const send = (status, body, type = 'application/json') => {
    res.writeHead(status, {
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'"
    });

    res.end(body);
  };

  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const p = url.pathname;

    // Create a new gift.
    if (req.method === 'POST' && p === '/api/gifts') {

      const ip = String(
        req.headers['x-forwarded-for'] ||
        req.socket.remoteAddress ||
        'unknown'
      ).split(',').pop().trim();

      const count = (hits.get(ip) || 0) + 1;
      hits.set(ip, count);

      if (count > 15) {
        return send(429, '{}');
      }

      let body = '';

      for await (const chunk of req) {
        body += chunk;

        if (body.length > 12000) {
          return send(413, '{}');
        }
      }

      let data;

      try {
        data = JSON.parse(body);
      } catch {
        return send(400, '{}');
      }

      if (
        !data ||
        typeof data.iv !== 'string' ||
        typeof data.data !== 'string' ||
        !/^[\w-]{16,43}$/.test(data.iv) ||
        !/^[\w-]{20,11000}$/.test(data.data)
      ) {
        return send(400, '{}');
      }

      const id = crypto.randomBytes(16).toString('base64url');

      gifts.set(id, {
        iv: data.iv,
        data: data.data,
        expiresAt: Date.now() + TTL
      });

      return send(201, JSON.stringify({ id }));
    }

    // Retrieve a gift.
    const match = p.match(/^\/api\/gifts\/([\w-]{22})$/);

    if (req.method === 'GET' && match) {
      const id = match[1];
      const gift = gifts.get(id);

      if (!gift || gift.expiresAt <= Date.now()) {
        gifts.delete(id);
        return send(404, '{}');
      }

      return send(200, JSON.stringify({
        iv: gift.iv,
        data: gift.data
      }));
    }

    // Serve frontend files.
    const fileName =
      p === '/' || p.startsWith('/g/')
        ? 'index.html'
        : path.basename(p);

    const filePath = path.join(__dirname, 'public', fileName);

    if (!fs.existsSync(filePath)) {
      return send(404, 'Not found', 'text/plain');
    }

    let file = fs.readFileSync(filePath);

    if (fileName === 'index.html') {
      const origin =
        process.env.RENDER_EXTERNAL_URL ||
        `http://localhost:${PORT}`;

      file = Buffer.from(
        String(file).replaceAll('__ORIGIN__', origin)
      );
    }

    const contentType =
      types[path.extname(fileName)] || 'application/octet-stream';

    return send(200, file, contentType);

  } catch (error) {
    console.error('Server error:', error);
    return send(500, '{}');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Wishify 2027 running on port ${PORT}`);
});
