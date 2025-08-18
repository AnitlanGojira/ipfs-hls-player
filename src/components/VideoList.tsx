import React, { useState, useEffect } from 'react';
import videoService, { Video } from '../services/VideoService';

interface VideoListProps {
  onVideoSelect: (video: Video) => void;
}

interface VideoWithP2P extends Video {
  p2pAvailable?: boolean;
  p2pChecking?: boolean;
}

const VideoList: React.FC<VideoListProps> = ({ onVideoSelect }) => {
  const [videos, setVideos] = useState<VideoWithP2P[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [p2pStatus, setP2pStatus] = useState(videoService.getP2PStatus());

  useEffect(() => {
    loadVideos();
    
    // Actualizar estado P2P cada 5 segundos
    const interval = setInterval(async () => {
      const status = await videoService.refreshP2PStatus();
      setP2pStatus(status);
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const loadVideos = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('📡 Cargando videos del backend...');
      const response = await videoService.getVideos(20, 0);
      
      const videosWithP2P: VideoWithP2P[] = response.videos.map(video => ({
        ...video,
        p2pAvailable: false,
        p2pChecking: true
      }));
      
      setVideos(videosWithP2P);
      
      // Verificar disponibilidad P2P para cada video
      checkP2PAvailability(videosWithP2P);
      
    } catch (err) {
      console.error('❌ Error cargando videos:', err);
      setError('Error conectando con el backend. Verificando P2P...');
      
      // TODO: Implementar fallback P2P discovery
    } finally {
      setLoading(false);
    }
  };

  const checkP2PAvailability = async (videoList: VideoWithP2P[]) => {
    if (!p2pStatus.connected) {
      console.log('⚠️ P2P no conectado, saltando verificación');
      return;
    }

    console.log('🔍 Verificando disponibilidad P2P para videos...');
    
    for (const video of videoList) {
      try {
        const available = await videoService.checkP2PAvailability(video.hls_hash);
        
        setVideos(prev => prev.map(v => 
          v.id === video.id 
            ? { ...v, p2pAvailable: available, p2pChecking: false }
            : v
        ));
        
      } catch (error) {
        console.warn(`Error verificando P2P para video ${video.id}:`, error);
        
        setVideos(prev => prev.map(v => 
          v.id === video.id 
            ? { ...v, p2pAvailable: false, p2pChecking: false }
            : v
        ));
      }
    }
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getAvailabilityStatus = (video: VideoWithP2P) => {
    if (video.p2pChecking) {
      return <span className="status checking">🔄 Verificando P2P...</span>;
    }
    
    if (video.p2pAvailable) {
      return <span className="status p2p-available">🌐 Backend + P2P</span>;
    }
    
    return <span className="status backend-only">📡 Solo Backend</span>;
  };

  if (loading) {
    return (
      <div className="video-list-container">
        <div className="loading">
          <h2>🔄 Cargando videos...</h2>
          <p>Conectando con backend y verificando P2P...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="video-list-container">
        <div className="error">
          <h2>❌ Error de Conexión</h2>
          <p>{error}</p>
          <button onClick={loadVideos} className="retry-button">
            🔄 Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="video-list-container">
      <div className="video-list-header">
        <h2>📺 Videos Disponibles</h2>
        <div className="network-status">
          <span className={`p2p-indicator ${p2pStatus.connected ? 'connected' : 'disconnected'}`}>
            {p2pStatus.connected ? '🌐' : '❌'} P2P: {p2pStatus.peers} peers
          </span>
        </div>
      </div>

      {videos.length === 0 ? (
        <div className="no-videos">
          <p>No hay videos disponibles</p>
        </div>
      ) : (
        <div className="video-grid">
          {videos.map((video) => (
            <div 
              key={video.id} 
              className="video-card"
              onClick={() => onVideoSelect(video)}
            >
              <div className="video-thumbnail">
                <div className="play-overlay">
                  <span className="play-icon">▶️</span>
                </div>
                <div className="video-duration">
                  {formatDuration(video.duration)}
                </div>
              </div>
              
              <div className="video-info">
                <h3 className="video-title">{video.title}</h3>
                <p className="video-description">{video.description}</p>
                
                <div className="video-metadata">
                  <span className="resolution">
                    📐 {video.width}x{video.height}
                  </span>
                  <span className="status-badge">
                    {getAvailabilityStatus(video)}
                  </span>
                </div>
                
                <div className="video-hash">
                  <small>🔗 {video.hls_hash.substring(0, 12)}...</small>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default VideoList;
