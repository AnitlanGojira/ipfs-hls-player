import React, { useState, useEffect } from 'react';
import { createHelia } from 'helia';
import { unixfs } from '@helia/unixfs';
import HLSPlayer from './components/HLSPlayer';
import IPFSStatus from './components/IPFSStatus';
import './App.css';

interface HeliaInstance {
  node: any;
  fs: any;
  peers: number;
  status: 'connecting' | 'connected' | 'error';
}

function App() {
  const [helia, setHelia] = useState<HeliaInstance | null>(null);
  const [videoHash, setVideoHash] = useState<string>('');

  useEffect(() => {
    const initHelia = async () => {
      try {
        setHelia(prev => prev ? { ...prev, status: 'connecting' } : {
          node: null,
          fs: null,
          peers: 0,
          status: 'connecting'
        });
        
        // Configuración mínima para producción HTTPS - solo gateway mode
        const node = await createHelia();
        
        const fs = unixfs(node);
        
        setHelia({
          node,
          fs,
          peers: 0,
          status: 'connected'
        });
        
      } catch (error) {
        console.error('Error inicializando Helia:', error);
        setHelia({
          node: null,
          fs: null,
          peers: 0,
          status: 'error'
        });
      }
    };

    initHelia();
  }, []);

  const handleVideoLoad = (hash: string) => {
    setVideoHash(hash);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>IPFS HLS Video Player</h1>
        <IPFSStatus helia={helia} />
      </header>

      <main className="App-main">
        <div className="video-input">
          <input
            type="text"
            placeholder="Ingresa hash IPFS del video HLS..."
            value={videoHash}
            onChange={(e) => setVideoHash(e.target.value)}
          />
          <button onClick={() => handleVideoLoad(videoHash)}>
            Cargar Video
          </button>
        </div>

        {helia && videoHash && (
          <HLSPlayer 
            helia={helia}
            videoHash={videoHash}
          />
        )}
      </main>
    </div>
  );
}

export default App;
