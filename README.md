# 🎥 IPFS HLS Player - Arquitectura Híbrida

Reproductor de video HLS con soporte IPFS P2P usando React, Helia y hls.js.

## ✨ Características

- 🎥 **Reproducción HLS**: Streaming de video adaptativo
- 🌐 **IPFS P2P**: Red descentralizada con Helia 5.x
- ⚡ **Fallback Automático**: Backend → P2P sin interrupciones
- 🔄 **Arquitectura Híbrida**: Resiliente y anti-censura
- 🚀 **Deploy Ready**: Configurado para Vercel + Cloudflare

## 🛠️ Stack Tecnológico

- **Frontend**: React 19 + TypeScript + Vite
- **Video**: hls.js para reproducción HLS
- **P2P**: Helia 5.x (IPFS) con WebRTC
- **HTTP**: Axios para API calls
- **Deploy**: Vercel con proxy automático

## 🚀 Inicio Rápido

```bash
# Instalar dependencias
npm install

# Desarrollo local
npm run dev

# Build producción
npm run build
```

## ⚙️ Configuración

### Variables de Entorno

Crear `.env` basado en `.env.example`:

```bash
VITE_API_BASE_URL=http://216.238.88.168:3001
```

### Detección Automática de Entorno

El sistema detecta automáticamente:
- **Desarrollo**: `localhost:3000` → Proxy Vite
- **Vercel**: `*.vercel.app` → Rewrites
- **VPS**: Directo al backend

## 🏗️ Arquitectura

### Backend API (VPS)
- Gestión de metadatos de videos
- Streaming HLS tradicional
- Endpoints: `/api/videos`, `/api/videos/:id/stream`

### P2P IPFS (Helia)
- Distribución descentralizada
- Fallback anti-censura
- WebRTC + WebSockets + Circuit Relay

### Frontend Híbrido
- Interfaz React moderna
- Detección automática de disponibilidad
- Cambio transparente Backend ↔ P2P

## 📦 Deploy en Vercel

1. **Conectar repositorio GitHub**
2. **Framework**: Vite (auto-detectado)
3. **Build Command**: `npm run build`
4. **Output Directory**: `dist`

### Configuración Automática
- ✅ Proxy `/api/*` → Backend VPS
- ✅ Sin problemas CORS
- ✅ Variables de entorno automáticas

## 🔧 Scripts Disponibles

```bash
npm run dev          # Servidor desarrollo (puerto 3000)
npm run build        # Build optimizado para producción
npm run preview      # Preview del build
npm run type-check   # Verificación TypeScript
```

## 🌐 Endpoints Backend

```bash
GET /api/videos                 # Lista de videos
GET /api/videos/:id            # Metadata específica
GET /api/videos/:id/stream     # URL streaming HLS
```

## 🔗 P2P Network

- **Bootstrap**: Nodos IPFS públicos
- **Transports**: WebRTC, WebSockets, Circuit Relay
- **Discovery**: mDNS, Bootstrap, PubSub
- **Fallback**: Automático cuando backend falla

## 📋 Estado del Proyecto

- ✅ Frontend funcional con reproducción HLS
- ✅ Integración P2P Helia completa
- ✅ Proxy Vite para desarrollo sin CORS
- ✅ Configuración Vercel lista
- ✅ Detección automática de entornos
- 🔄 Testing en producción pendiente
