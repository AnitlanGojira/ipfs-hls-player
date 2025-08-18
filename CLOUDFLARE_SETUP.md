# 🌐 Configuración Cloudflare para IPFS HLS Player

## Estado Actual
✅ **Deploy Vercel**: https://ipfs-hls-player.vercel.app/
✅ **Proxy Vercel**: `/api/*` → Backend VPS automático
✅ **Sin CORS**: Funcionando correctamente

## Opciones de Configuración Cloudflare

### **Opción 1: Dominio Propio + Cloudflare (Recomendado)**

**Requisitos**: Tener un dominio registrado

**Pasos:**

1. **Agregar Dominio a Cloudflare:**
   - Dashboard Cloudflare → Add a Site
   - Ingresar: `tu-dominio.com`
   - Plan: Free (suficiente)

2. **Configurar DNS:**
   ```
   Type: CNAME
   Name: @ (o app, player, etc.)
   Target: ipfs-hls-player.vercel.app
   Proxy: ✅ Proxied (nube naranja)
   TTL: Auto
   ```

3. **Configurar en Vercel:**
   - Project Settings → Domains
   - Add Domain: `tu-dominio.com`
   - Vercel verificará automáticamente

4. **Configuración Cloudflare Optimizada:**
   - **SSL/TLS**: Full (strict)
   - **Always Use HTTPS**: ✅ On
   - **Auto Minify**: HTML, CSS, JS ✅
   - **Brotli**: ✅ On
   - **Browser Cache TTL**: 4 hours

**Resultado**: `https://tu-dominio.com` → Cloudflare CDN → Vercel → Backend VPS

### **Opción 2: Cloudflare Workers (Sin Dominio)**

**Para usar Cloudflare sin dominio propio:**

1. **Crear Worker:**
   ```javascript
   export default {
     async fetch(request) {
       const url = new URL(request.url);
       url.hostname = 'ipfs-hls-player.vercel.app';
       
       return fetch(url.toString(), {
         method: request.method,
         headers: request.headers,
         body: request.body
       });
     }
   }
   ```

2. **Deploy Worker:**
   - Workers → Create a Service
   - Paste código → Deploy
   - URL: `https://tu-worker.workers.dev`

### **Opción 3: Solo Vercel (Actual)**

**Estado actual sin Cloudflare:**
- ✅ **Funcional**: https://ipfs-hls-player.vercel.app/
- ✅ **Proxy automático**: `/api/*` → VPS
- ✅ **Sin CORS**: Resuelto por Vercel
- ✅ **SSL**: Automático
- ✅ **CDN**: Vercel Edge Network

## Beneficios de Agregar Cloudflare

| Característica | Solo Vercel | + Cloudflare |
|----------------|-------------|--------------|
| SSL/HTTPS | ✅ | ✅ |
| CDN Global | ✅ (Vercel) | ✅ (CF + Vercel) |
| DDoS Protection | Básica | Avanzada |
| Analytics | Básicas | Detalladas |
| Caching | Automático | Configurable |
| WAF | No | ✅ |
| Bot Protection | No | ✅ |
| Custom Rules | No | ✅ |

## Recomendación

**Para MVP/Testing**: Solo Vercel es suficiente
**Para Producción**: Dominio + Cloudflare

## Configuración Actual Funcionando

```
Usuario → https://ipfs-hls-player.vercel.app
       → Vercel Proxy (/api/*) 
       → Backend VPS (216.238.88.168:3001)
```

**Sin errores CORS ✅**
**Reproducción de video funcional ✅**
**P2P IPFS operativo ✅**
