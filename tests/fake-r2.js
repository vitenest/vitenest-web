import http from 'node:http';

/** A small stand-in for Cloudflare R2. Buckets must exist first, as in the real one. */
export async function startFakeR2(buckets) {
  const objects = new Map();
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname.slice(1));
    const bucket = path.split('/')[0];
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (!buckets.includes(bucket)) {
      res.writeHead(404, { 'Content-Type': 'application/xml' });
      return res.end('<Error><Code>NoSuchBucket</Code><Message>No such bucket</Message></Error>');
    }
    if (req.method === 'PUT') {
      objects.set(path, { body: Buffer.concat(chunks), type: req.headers['content-type'], disposition: req.headers['content-disposition'] });
      return res.end();
    }
    if (url.searchParams.has('list-type')) {
      const start = `${bucket}/${url.searchParams.get('prefix') ?? ''}`;
      const items = [...objects.keys()].filter((key) => key.startsWith(start))
        .map((key) => `<Contents><Key>${key.slice(bucket.length + 1)}</Key><LastModified>2026-01-01T00:00:00.000Z</LastModified></Contents>`);
      res.setHeader('Content-Type', 'application/xml');
      return res.end(`<ListBucketResult>${items.join('')}</ListBucketResult>`);
    }
    const object = objects.get(path);
    if (!object) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': object.type, ...(object.disposition && { 'Content-Disposition': object.disposition }) });
    return res.end(object.body);
  }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const address = `http://localhost:${server.address().port}`;
  const env = { R2_ENDPOINT: address, R2_ACCESS_KEY_ID: 'test', R2_SECRET_ACCESS_KEY: 'test' };
  for (const bucket of buckets) env[`R2_${bucket.toUpperCase()}_URL`] = `${address}/${bucket}`;
  return { env, objects, close: () => { server.closeAllConnections(); server.close(); } };
}
