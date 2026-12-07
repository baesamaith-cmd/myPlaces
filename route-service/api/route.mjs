const allowedOrigins = new Set(['https://baesamaith-cmd.github.io', 'https://myplaces-map-baesamaith.vercel.app', 'http://127.0.0.1:8771', 'http://localhost:8000', 'http://127.0.0.1:8000']);

export function createHandler({ env = process.env, fetcher = fetch, now = () => Date.now() } = {}) {
  let token = '', expires = 0, pending;
  async function accessToken() {
    if (token && now() < expires) return token;
    if (env.ONEMAP_TOKEN && !(env.ONEMAP_EMAIL && env.ONEMAP_PASSWORD)) return env.ONEMAP_TOKEN;
    if (!env.ONEMAP_EMAIL || !env.ONEMAP_PASSWORD) throw new Error('Not configured');
    pending ||= (async () => {
      const response = await fetcher('https://www.onemap.gov.sg/api/auth/post/getToken', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: env.ONEMAP_EMAIL, password: env.ONEMAP_PASSWORD }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error('Authentication failed');
      const data = await response.json();
      if (typeof data.access_token !== 'string' || !data.access_token) throw new Error('Authentication failed');
      token = data.access_token;
      const expiry = Number(data.expiry_timestamp);
      expires = Number.isFinite(expiry) && expiry > now() / 1000 ? expiry * 1000 - 60000 : now() + 24 * 60 * 60 * 1000;
      return token;
    })().finally(() => { pending = null; });
    return pending;
  }
  return async request => {
    const origin = request.headers.get('origin');
    if (!allowedOrigins.has(origin)) return new Response(null, { status: 403 });
    const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store', Vary: 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers });
    try {
      const text = await request.text();
      if (text.length > 2048) return Response.json({ error: 'Invalid request' }, { status: 400, headers });
      let body;
      try { body = JSON.parse(text); }
      catch { return Response.json({ error: 'Invalid request' }, { status: 400, headers }); }
      const valid = point => Number.isFinite(point?.lat) && Number.isFinite(point?.lng) && point.lat >= 1.1 && point.lat <= 1.5 && point.lng >= 103.5 && point.lng <= 104.1;
      if (!valid(body.origin) || !valid(body.destination)) return Response.json({ error: 'Invalid location' }, { status: 400, headers });
      const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(now()).map(part => [part.type, part.value]));
      const query = new URLSearchParams({ start: `${body.origin.lat},${body.origin.lng}`, end: `${body.destination.lat},${body.destination.lng}`, routeType: 'pt', date: `${parts.month}-${parts.day}-${parts.year}`, time: `${parts.hour}:${parts.minute}:${parts.second}`, mode: 'TRANSIT', numItineraries: '1' });
      const routeUrl = `https://www.onemap.gov.sg/api/public/routingsvc/route?${query}`;
      const requestRoute = async () => fetcher(routeUrl, { headers: { Authorization: await accessToken() }, signal: AbortSignal.timeout(15000) });
      let response = await requestRoute();
      if (response.status === 401 && env.ONEMAP_EMAIL && env.ONEMAP_PASSWORD) {
        token = ''; expires = 0;
        response = await requestRoute();
      }
      if (!response.ok) return Response.json({ error: 'Route unavailable' }, { status: 502, headers });
      return Response.json(await response.json(), { headers });
    } catch {
      return Response.json({ error: 'Route unavailable' }, { status: 502, headers });
    }
  };
}

export default { fetch: createHandler() };
