import React, { useState, useEffect } from 'react';
import VideoList from './components/VideoList';
import HLSPlayer from './components/HLSPlayer';
import videoService from './services/VideoService';
import { Video } from './services/VideoService';
import './App.css';

function App() {
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null);
  const [p2pStatus, setP2pStatus] = useState(videoService.getP2PStatus());

  useEffect(() => {
    // Monitorear estado P2P
    const interval = setInterval(async () => {
      const status = await videoService.refreshP2PStatus();
      setP2pStatus(status);
    }, 5000);

    return () => {
      clearInterval(interval);
      videoService.destroy();
    };
  }, []);

  const handleVideoSelect = (video: Video) => {
    setSelectedVideo(video);
  };

  const handleClosePlayer = () => {
    setSelectedVideo(null);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>🎬 IPFS Video Platform</h1>
        <div className="header-subtitle">
          <span>Arquitectura Híbrida: Backend API + P2P Network</span>
        </div>
        <div className="p2p-status-header">
          <span className={`p2p-indicator ${p2pStatus.connected ? 'connected' : 'disconnected'}`}>
            {p2pStatus.connected ? '🌐' : '❌'} P2P: {p2pStatus.peers} peers conectados
          </span>
        </div>
      </header>

      <main className="App-main">
        {selectedVideo ? (
          <HLSPlayer 
            video={selectedVideo}
            onClose={handleClosePlayer}
          />
        ) : (
          <VideoList 
            onVideoSelect={handleVideoSelect}
          />
        )}
      </main>

      <footer className="App-footer">
        <p>
          🔒 Plataforma anti-censura • 
          📡 Backend confiable • 
          🌐 P2P resistente • 
          🎯 Streaming híbrido
        </p>
      </footer>
    </div>
  );
}

export default App;
