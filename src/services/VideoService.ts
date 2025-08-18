import axios from 'axios';
import { createHelia } from 'helia';
import { unixfs } from '@helia/unixfs';
import { CID } from 'multiformats/cid';

// Tipos para el servicio híbrido
export interface Video {
  id: number;
  title: string;
  description: string;
  hls_hash: string;
  duration: number;
  width: number;
  height: number;
  status: 'ready' | 'processing' | 'error';
  created_at: string;
}

export interface VideoListResponse {
  success: boolean;
  videos: Video[];
  total: number;
  limit: number;
  offset: number;
}

export interface StreamResponse {
  success: boolean;
  stream_url: string;
  video_id: number;
  hls_hash: string;
  title: string;
}

export interface P2PStatus {
  connected: boolean;
  peers: number;
  node: any;
  fs: any;
}

class VideoService {
  private apiBaseUrl: string;
  private helia: any = null;
  private fs: any = null;
  private p2pStatus: P2PStatus = {
    connected: false,
    peers: 0,
    node: null,
    fs: null
  };

  constructor() {
    // Configuración inteligente para diferentes entornos
    this.apiBaseUrl = this.getApiBaseUrl();
    this.initializeP2P();
  }

  private getApiBaseUrl(): string {
    // Variables de entorno tienen prioridad
    if (import.meta.env?.VITE_API_BASE_URL) {
      return import.meta.env.VITE_API_BASE_URL;
    }

    // Detección automática por hostname
    const hostname = window.location.hostname;
    
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      // Desarrollo local: usa proxy de Vite
      return 'http://localhost:3000';
    } else if (hostname.includes('vercel.app')) {
      // Vercel: conectar a backend VPS via HTTPS
      return 'https://216.238.88.168';
    } else if (hostname === '216.238.88.168') {
      // VPS frontend: conectar a backend local via HTTPS
      return 'https://216.238.88.168';
    } else {
      // VPS u otros: directo al backend
      return 'http://216.238.88.168:3001';
    }
  }

  // ========================================
  // INICIALIZACIÓN P2P
  // ========================================
  
  private async initializeP2P() {
    try {
      console.log('🔄 Inicializando Helia P2P...');
      
      // Crear nodo Helia completo para P2P (v5.x)
      // Configuración basada en la documentación oficial de Helia 5.x
      this.helia = await createHelia({
        // Usar configuración por defecto optimizada para navegador
        // Los defaults de Helia 5.x ya incluyen WebRTC, WebSockets y Circuit Relay
        start: true
      });
      
      this.fs = unixfs(this.helia);
      
      // Actualizar estado P2P
      this.p2pStatus = {
        connected: true,
        peers: 0,
        node: this.helia,
        fs: this.fs
      };

      // Monitorear peers
      this.monitorPeers();
      
      console.log('✅ Helia P2P inicializado correctamente');
      
    } catch (error) {
      console.error('❌ Error inicializando P2P:', error);
      this.p2pStatus.connected = false;
    }
  }

  private async monitorPeers() {
    if (!this.helia) return;
    
    setInterval(async () => {
      try {
        const peers = await this.helia.libp2p.getPeers();
        this.p2pStatus.peers = peers.length;
      } catch (error) {
        console.warn('Error obteniendo peers:', error);
      }
    }, 5000);
  }

  // ========================================
  // API BACKEND (CONFIABILIDAD)
  // ========================================

  async getVideos(limit: number = 10, offset: number = 0): Promise<VideoListResponse> {
    try {
      console.log('📡 Obteniendo videos del backend...');
      console.log('🔗 API Base URL:', this.apiBaseUrl);
      console.log('🌐 Full URL:', `${this.apiBaseUrl}/api/videos`);
      
      const response = await axios.get(`${this.apiBaseUrl}/api/videos`, {
        params: { limit, offset },
        timeout: 10000,
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });
      
      console.log('📊 Response status:', response.status);
      console.log('📋 Response headers:', response.headers);
      console.log('📦 Response data:', response.data);
      console.log(`✅ ${response.data.videos.length} videos obtenidos del backend`);
      return response.data;
      
    } catch (error) {
      console.error('❌ Error obteniendo videos del backend:', error);
      if (axios.isAxiosError(error)) {
        console.error('🔍 Axios error details:');
        console.error('- Status:', error.response?.status);
        console.error('- Status text:', error.response?.statusText);
        console.error('- Headers:', error.response?.headers);
        console.error('- Data:', error.response?.data);
        console.error('- Config URL:', error.config?.url);
      }
      
      // TODO: Implementar fallback P2P para discovery de contenido
      throw new Error('Backend no disponible y P2P discovery no implementado aún');
    }
  }

  async getVideo(id: number): Promise<Video> {
    try {
      const response = await axios.get(`${this.apiBaseUrl}/api/videos/${id}`, {
        timeout: 5000
      });
      
      return response.data.video;
      
    } catch (error) {
      console.error(`❌ Error obteniendo video ${id}:`, error);
      throw error;
    }
  }

  async getStreamUrl(id: number): Promise<StreamResponse> {
    try {
      console.log(` Obteniendo URL de streaming para video ${id}...`);
      
      const response = await axios.get(`${this.apiBaseUrl}/api/videos/${id}/stream`, {
        timeout: 10000,
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });
      
      // Normalizar la URL del gateway a mismo origen HTTPS bajo /ipfs/
      let streamUrl = response.data.stream_url;
      try {
        const ipfsIndex = streamUrl.indexOf('/ipfs/');
        if (ipfsIndex !== -1) {
          // Mantener únicamente el path a partir de /ipfs/
          const ipfsPath = streamUrl.substring(ipfsIndex);
          const origin = window.location.origin; // p.ej. https://216.238.88.168
          streamUrl = `${origin}${ipfsPath}`;
        } else {
          // Si por alguna razón no contiene /ipfs/, al menos forzar HTTPS si estamos en HTTPS
          if (window.location.protocol === 'https:' && streamUrl.startsWith('http:')) {
            streamUrl = streamUrl.replace('http:', 'https:');
          }
        }
      } catch (e) {
        console.warn('No se pudo normalizar streamUrl, se usa el valor original:', e);
      }
      
      console.log(` URL de streaming corregida (mismo origen /ipfs/): ${streamUrl}`);
      return { ...response.data, stream_url: streamUrl };
      
    } catch (error) {
      console.error(` Error obteniendo stream URL para video ${id}:`, error);
      throw error;
    }
  }

  // ========================================
  // P2P FUNCIONALIDAD (ANTI-CENSURA)
  // ========================================

  async checkP2PAvailability(cid: string): Promise<boolean> {
    if (!this.fs) return false;
    
    try {
      console.log(`🔍 Verificando disponibilidad P2P para CID: ${cid}`);
      
      // Intentar obtener el primer chunk para verificar disponibilidad
      const cidParsed = CID.parse(cid);
      const iterator = this.fs.cat(cidParsed, { length: 1024 });
      
      // Si podemos obtener datos, está disponible
      const { value } = await iterator.next();
      
      if (value) {
        console.log(`✅ Contenido disponible en P2P: ${cid}`);
        return true;
      }
      
      return false;
      
    } catch (error) {
      console.log(`⚠️ Contenido no disponible en P2P: ${cid}`);
      return false;
    }
  }

  async getP2PStreamUrl(cid: string): Promise<string> {
    if (!this.fs) {
      throw new Error('P2P no inicializado');
    }
    
    try {
      console.log(`🔄 Creando stream P2P para CID: ${cid}`);
      
      // Crear blob URL desde P2P para fallback
      const cidParsed = CID.parse(cid);
      const chunks: Uint8Array[] = [];
      
      for await (const chunk of this.fs.cat(cidParsed, { path: 'master.m3u8' })) {
        chunks.push(chunk);
      }
      
      const manifestData = new Uint8Array(chunks.reduce((acc, chunk) => acc + chunk.length, 0));
      let offset = 0;
      
      for (const chunk of chunks) {
        manifestData.set(chunk, offset);
        offset += chunk.length;
      }
      
      const blob = new Blob([manifestData], { type: 'application/vnd.apple.mpegurl' });
      const url = URL.createObjectURL(blob);
      
      console.log(`✅ Stream P2P creado: ${url}`);
      return url;
      
    } catch (error) {
      console.error(`❌ Error creando stream P2P:`, error);
      throw error;
    }
  }

  // ========================================
  // FUNCIONALIDAD HÍBRIDA
  // ========================================

  async getHybridStreamUrl(videoId: number): Promise<{
    primary: string;
    fallback?: string;
    p2pAvailable: boolean;
  }> {
    try {
      // 1. Obtener URL del backend (primaria)
      const streamData = await this.getStreamUrl(videoId);
      
      // 2. Verificar disponibilidad P2P (fallback)
      const p2pAvailable = await this.checkP2PAvailability(streamData.hls_hash);
      
      const result = {
        primary: streamData.stream_url,
        p2pAvailable,
        fallback: undefined as string | undefined
      };
      
      // 3. Si P2P está disponible, preparar fallback
      if (p2pAvailable) {
        try {
          result.fallback = await this.getP2PStreamUrl(streamData.hls_hash);
        } catch (error) {
          console.warn('No se pudo crear fallback P2P:', error);
        }
      }
      
      return result;
      
    } catch (error) {
      console.error('Error en getHybridStreamUrl:', error);
      throw error;
    }
  }

  // ========================================
  // ESTADO P2P
  // ========================================

  getP2PStatus(): P2PStatus {
    return { ...this.p2pStatus };
  }

  async refreshP2PStatus(): Promise<P2PStatus> {
    if (this.helia) {
      try {
        const peers = await this.helia.libp2p.getPeers();
        this.p2pStatus.peers = peers.length;
      } catch (error) {
        console.warn('Error actualizando estado P2P:', error);
      }
    }
    
    return this.getP2PStatus();
  }

  // ========================================
  // CLEANUP
  // ========================================

  async destroy() {
    if (this.helia) {
      await this.helia.stop();
      this.helia = null;
      this.fs = null;
      this.p2pStatus.connected = false;
    }
  }
}

// Singleton para uso global
export const videoService = new VideoService();
export default videoService;
