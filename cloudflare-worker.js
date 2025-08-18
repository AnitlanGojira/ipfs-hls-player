// Cloudflare Worker para proxy CORS
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    
    // Si es una llamada API, redirigir al backend VPS
    if (url.pathname.startsWith('/api/')) {
      const backendUrl = `http://216.238.88.168:3001${url.pathname}${url.search}`;
      
      const response = await fetch(backendUrl, {
        method: request.method,
        headers: {
          ...request.headers,
          'Origin': 'https://ipfs-hls-player.vercel.app',
          'User-Agent': 'Cloudflare-Worker-Proxy'
        },
        body: request.method !== 'GET' ? request.body : undefined
      });
      
      // Crear respuesta con headers CORS
      const newResponse = new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: {
          ...response.headers,
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Max-Age': '86400'
        }
      });
      
      return newResponse;
    }
    
    // Para todo lo demás, redirigir a Vercel
    const vercelUrl = `https://ipfs-hls-player.vercel.app${url.pathname}${url.search}`;
    return fetch(vercelUrl, request);
  }
}
