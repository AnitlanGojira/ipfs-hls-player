# 🚀 Estrategias de Deployment Sin CORS

## **Vercel + Cloudflare (Recomendado)**

### **Arquitectura:**
```
Usuario → Cloudflare → Vercel Frontend → Proxy → Backend VPS
```

### **Ventajas:**
- ✅ **Sin CORS**: Mismo origen para el usuario
- ✅ **CDN Global**: Cloudflare acelera contenido
- ✅ **SSL Automático**: HTTPS gratuito
- ✅ **Escalabilidad**: Vercel maneja tráfico automáticamente
- ✅ **Deploy Automático**: Git push → Deploy

### **Configuración Vercel:**

1. **vercel.json** (ya configurado):
```json
{
  "rewrites": [
    {
      "source": "/api/(.*)",
      "destination": "http://216.238.88.168:3001/api/$1"
    }
  ]
}
```

2. **Variables de Entorno en Vercel:**
```bash
VITE_API_BASE_URL=https://tu-app.vercel.app
```

### **Pasos para Deploy:**

1. **Conectar a Vercel:**
```bash
npm i -g vercel
vercel login
vercel --prod
```

2. **Configurar Dominio en Cloudflare:**
   - Agregar CNAME: `tu-app.vercel.app`
   - Activar Proxy (nube naranja)
   - SSL/TLS: Full (strict)

3. **Configurar Variables:**
   - Dashboard Vercel → Settings → Environment Variables
   - `VITE_API_BASE_URL=https://tu-dominio.com`

## **Alternativas de Deployment**

### **Opción 2: Netlify + Proxy**
```json
// netlify.toml
[[redirects]]
  from = "/api/*"
  to = "http://216.238.88.168:3001/api/:splat"
  status = 200
```

### **Opción 3: VPS Propio + Nginx**
```nginx
# nginx.conf
location /api/ {
    proxy_pass http://216.238.88.168:3001/api/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
}
```

## **Configuración Automática por Entorno**

El código detecta automáticamente:

- **Desarrollo**: `localhost:3000` → Proxy Vite
- **Vercel**: `*.vercel.app` → Rewrites
- **Dominio Custom**: `tu-dominio.com` → Rewrites
- **VPS**: Otros → Directo al backend

## **Testing en Producción**

1. **Deploy en Vercel**
2. **Verificar URLs:**
   - Frontend: `https://tu-app.vercel.app`
   - API: `https://tu-app.vercel.app/api/videos`
3. **Sin errores CORS**
4. **P2P funcional**

## **Beneficios vs Backend CORS**

| Método | CORS Backend | Vercel Proxy |
|--------|-------------|--------------|
| Configuración | Backend + Frontend | Solo Frontend |
| Mantenimiento | Dos lugares | Un lugar |
| Seguridad | Expone backend | Backend oculto |
| Performance | Directo | CDN + Proxy |
| Escalabilidad | Manual | Automática |
