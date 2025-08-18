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

    const hls = new Hls({
      debug: false,
      enableWorker: true,
      lowLatencyMode: false,
      backBufferLength: 90,
      maxBufferLength: 30,
      maxMaxBufferLength: 600,
      maxBufferSize: 60 * 1000 * 1000, // 60MB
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

      if (data.fatal) {
        switch (data.type) {
          case Hls.ErrorTypes.NETWORK_ERROR:
            console.log('🔄 Error de red, intentando recuperar...');
            
            // Si estamos en modo backend y hay P2P disponible, cambiar
            if (mode === 'backend' && p2pStatus.connected) {
              console.log('🌐 Cambiando a P2P por error de red...');
              await attemptP2PFallback();
            } else {
              hls.startLoad();
            }
            break;

          case Hls.ErrorTypes.MEDIA_ERROR:
            console.log('🔄 Error de media, recuperando...');
            hls.recoverMediaError();
            break;

          default:
            setError(`Error fatal en ${mode}: ${data.details}`);
            
            // Intentar P2P si backend falla
            if (mode === 'backend' && p2pStatus.connected) {
              await attemptP2PFallback();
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
