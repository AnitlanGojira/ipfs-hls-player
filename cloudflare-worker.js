// Cloudflare Worker para proxy CORS
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    
    // Manejar preflight OPTIONS
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 200,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Max-Age': '86400'
        }
      });
    }
    
    // Si es una llamada API, redirigir al backend VPS
    if (url.pathname.startsWith('/api/')) {
      try {
        const backendUrl = `http://216.238.88.168:3001${url.pathname}${url.search}`;
        
        const response = await fetch(backendUrl, {
          method: request.method,
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          body: request.method !== 'GET' ? request.body : undefined
        });
        
        const responseText = await response.text();
        
        // Crear respuesta con headers CORS
        return new Response(responseText, {
          status: response.status,
          statusText: response.statusText,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            'Access-Control-Max-Age': '86400'
          }
        });
        
      } catch (error) {
        return new Response(JSON.stringify({
          error: 'Backend connection failed',
          details: error.message
        }), {
          status: 500,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        });
      }
    }
    
    // Para todo lo demás, redirigir a Vercel
    const vercelUrl = `https://ipfs-hls-player.vercel.app${url.pathname}${url.search}`;
    return fetch(vercelUrl, request);
  }
}
