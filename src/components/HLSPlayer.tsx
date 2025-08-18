import React, { useRef, useEffect, useState } from 'react';
import Hls from 'hls.js';
import videoService, { Video } from '../services/VideoService';

interface HLSPlayerProps {
  video: Video;
  onClose: () => void;
}

const HLSPlayer: React.FC<HLSPlayerProps> = ({ video, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [status, setStatus] = useState<string>('Inicializando...');
  const [error, setError] = useState<string | null>(null);
  const [streamMode, setStreamMode] = useState<'backend' | 'p2p' | 'hybrid'>('backend');
  const [p2pStatus, setP2pStatus] = useState(videoService.getP2PStatus());

  useEffect(() => {
    if (video) {
      initializeHybridPlayer();
    }

    return () => {
      cleanup();
    };
  }, [video]);

  const cleanup = () => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
  };

  const initializeHybridPlayer = async () => {
    try {
      setError(null);
      setStatus('🔄 Inicializando reproductor híbrido...');

      // Obtener URLs híbridas (backend + P2P)
      const streamData = await videoService.getHybridStreamUrl(video.id);
      
      console.log('📺 Stream data obtenida:', streamData);

      // Intentar reproducción con backend primero
      await initializeHLS(streamData.primary, 'backend');

      // Si P2P está disponible, preparar fallback
      if (streamData.p2pAvailable && streamData.fallback) {
        console.log('🌐 P2P fallback disponible');
        setStreamMode('hybrid');
      }

    } catch (err) {
      console.error('❌ Error inicializando reproductor híbrido:', err);
      
      // Intentar fallback P2P si backend falla
      if (p2pStatus.connected) {
        await attemptP2PFallback();
      } else {
        setError(`Error: ${err}`);
      }
    }
  };

  const initializeHLS = async (streamUrl: string, mode: 'backend' | 'p2p') => {
    if (!Hls.isSupported()) {
      throw new Error('HLS no soportado en este navegador');
    }

    cleanup();

    console.log(`🔄 Inicializando HLS en modo ${mode} con URL: ${streamUrl}`);

    const hls = new Hls({
      debug: true, // Activar debug para diagnóstico
      enableWorker: true,
      lowLatencyMode: false,
      backBufferLength: 90,
      maxBufferLength: 30,
      maxMaxBufferLength: 600,
      maxBufferSize: 60 * 1000 * 1000, // 60MB
      // Configuración de red más tolerante
      manifestLoadingTimeOut: 20000, // 20 segundos para manifest
      manifestLoadingMaxRetry: 3,
      levelLoadingTimeOut: 20000, // 20 segundos para niveles
      levelLoadingMaxRetry: 2,
      fragLoadingTimeOut: 30000, // 30 segundos para fragmentos
      fragLoadingMaxRetry: 3,
    });

    hlsRef.current = hls;

    // Event listeners
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      const modeText = mode === 'backend' ? '📡 Backend' : '🌐 P2P';
      setStatus(`✅ ${modeText} - Reproduciendo`);
      setStreamMode(mode);
      videoRef.current?.play().catch(console.warn);
    });

    hls.on(Hls.Events.ERROR, async (event, data) => {
      console.error(`❌ Error HLS (${mode}):`, data);
      console.error(`🔍 Error details - Type: ${data.type}, Details: ${data.details}, Fatal: ${data.fatal}`);

      if (data.fatal) {
        switch (data.type) {
          case Hls.ErrorTypes.NETWORK_ERROR:
            console.log(`🔄 Error de red en ${mode}, detalles: ${data.details}`);
            
            // Para backend, esperar más tiempo antes de cambiar a P2P
            if (mode === 'backend') {
              console.log('⏳ Esperando antes de cambiar a P2P...');
              
              // Intentar recuperar primero
              try {
                hls.startLoad();
                
                // Esperar 10 segundos antes de cambiar a P2P
                setTimeout(async () => {
                  if (p2pStatus.connected && hlsRef.current === hls) {
                    console.log('🌐 Timeout alcanzado, cambiando a P2P...');
                    await attemptP2PFallback();
                  }
                }, 10000);
                
              } catch (retryError) {
                console.error('❌ Error en retry, cambiando a P2P:', retryError);
                if (p2pStatus.connected) {
                  await attemptP2PFallback();
                }
              }
            } else {
              // Para P2P, solo reintentar
              hls.startLoad();
            }
            break;

          case Hls.ErrorTypes.MEDIA_ERROR:
            console.log('🔄 Error de media, recuperando...');
            hls.recoverMediaError();
            break;

          default:
            console.error(`❌ Error fatal no manejado en ${mode}: ${data.details}`);
            setError(`Error fatal en ${mode}: ${data.details}`);
            
            // Solo cambiar a P2P después de intentos
            if (mode === 'backend' && p2pStatus.connected) {
              console.log('🌐 Error fatal en backend, intentando P2P...');
              setTimeout(async () => {
                await attemptP2PFallback();
              }, 5000);
            }
            break;
        }
      }
    });

    hls.on(Hls.Events.FRAG_LOADED, () => {
      // Actualizar estadísticas de carga
    });

    // Cargar stream
    hls.loadSource(streamUrl);
    
    if (videoRef.current) {
      hls.attachMedia(videoRef.current);
    }
  };

  const attemptP2PFallback = async () => {
    try {
      setStatus('🌐 Cambiando a P2P...');
      
      const p2pUrl = await videoService.getP2PStreamUrl(video.hls_hash);
      await initializeHLS(p2pUrl, 'p2p');
      
    } catch (error) {
      console.error('❌ Error en fallback P2P:', error);
      setError('Error: Backend no disponible y P2P falló');
    }
  };

  const switchToP2P = async () => {
    if (!p2pStatus.connected) {
      setError('P2P no está conectado');
      return;
    }

    try {
      setStatus('🔄 Cambiando a P2P...');
      await attemptP2PFallback();
    } catch (error) {
      setError(`Error cambiando a P2P: ${error}`);
    }
  };

  const getStreamModeIcon = () => {
    switch (streamMode) {
      case 'backend': return '📡';
      case 'p2p': return '🌐';
      case 'hybrid': return '🔄';
      default: return '❓';
    }
  };

  const getStreamModeText = () => {
    switch (streamMode) {
      case 'backend': return 'Backend API';
      case 'p2p': return 'P2P Network';
      case 'hybrid': return 'Híbrido (Backend + P2P)';
      default: return 'Desconocido';
    }
  };

  return (
    <div className="hls-player-container">
      <div className="player-header">
        <div className="video-info">
          <h2>{video.title}</h2>
          <p>{video.description}</p>
        </div>
        <button onClick={onClose} className="close-button">
          ✕ Cerrar
        </button>
      </div>

      <div className="player-status-bar">
        <div className="status-left">
          {error ? (
            <span className="error">❌ {error}</span>
          ) : (
            <span className="status">
              {getStreamModeIcon()} {status}
            </span>
          )}
        </div>
        
        <div className="status-right">
          <span className="stream-mode">
            Modo: {getStreamModeText()}
          </span>
          
          {streamMode === 'backend' && p2pStatus.connected && (
            <button onClick={switchToP2P} className="switch-p2p-button">
              🌐 Cambiar a P2P
            </button>
          )}
        </div>
      </div>
      
      <div className="video-container">
        <video
          ref={videoRef}
          controls
          width="100%"
          height="auto"
          style={{ 
            maxWidth: '100%',
            backgroundColor: '#000',
            borderRadius: '8px'
          }}
          poster={undefined}
        >
          Tu navegador no soporta el elemento video.
        </video>
      </div>

      <div className="video-metadata">
        <div className="metadata-item">
          <strong>Resolución:</strong> {video.width}x{video.height}
        </div>
        <div className="metadata-item">
          <strong>Duración:</strong> {Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, '0')}
        </div>
        <div className="metadata-item">
          <strong>Hash IPFS:</strong> 
          <code>{video.hls_hash}</code>
        </div>
        <div className="metadata-item">
          <strong>P2P Status:</strong> 
          <span className={p2pStatus.connected ? 'p2p-connected' : 'p2p-disconnected'}>
            {p2pStatus.connected ? `🌐 ${p2pStatus.peers} peers` : '❌ Desconectado'}
          </span>
        </div>
      </div>
    </div>
  );
};

export default HLSPlayer;
