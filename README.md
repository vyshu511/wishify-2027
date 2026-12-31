# Wishify 2027
Run locally: `npm start`, then open http://localhost:3000. Test: `npm test`.

## Render
Build command: `npm install`. Start command: `npm start`.
Environment: `NODE_ENV=production`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (from a free database at upstash.com).
Redis deletes each gift after 24 hours.

## Privacy limits
The server stores only AES-GCM ciphertext; the key stays after `#` in the link.
Whoever controls the site's code or hosting could change the JavaScript, so this is not an absolute zero-knowledge guarantee.
The app logs nothing; the host and Google Fonts can still see visitors' IP addresses.
