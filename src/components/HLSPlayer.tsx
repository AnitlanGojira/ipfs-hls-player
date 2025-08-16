import React, { useRef, useEffect, useState } from 'react';
import Hls from 'hls.js';
import { Helia } from 'helia';
import { CID } from 'multiformats/cid';

// Tipos para propiedades personalizadas de hls.js
interface ExtendedHls extends Hls {
  config: any; // Usar any para permitir propiedades personalizadas
}

// Loader compatible con hlsjs-ipfs-loader pero usando Helia
class HeliaHLSLoader {
  context: any;
  stats: any;
  config: any;
  callbacks: any;
  ipfs: any;
  hash: string;
  _abortFlag: boolean[];

  constructor(config: any) {
    this._abortFlag = [false];
    this.ipfs = config.ipfs;
    this.hash = config.ipfsHash;
    this.config = config;
  }

  destroy() {
    // Cleanup
  }

  abort() {
    this._abortFlag[0] = true;
  }

  load(context: any, config: any, callbacks: any) {
    this.context = context;
    this.config = config;
    this.callbacks = callbacks;
    this.stats = { trequest: performance.now(), retry: 0 };
    this.loadInternal();
  }

  loadInternal() {
    const { stats, context, callbacks } = this;

    stats.tfirst = Math.max(performance.now(), stats.trequest);
    stats.loaded = 0;

    // Extraer filename como en el loader original
    const urlParts = window.location.href.split("/");
    if (urlParts[urlParts.length - 1] !== "") {
      urlParts[urlParts.length - 1] = "";
    }
    const filename = context.url.replace(urlParts.join("/"), "");

    console.log(`Descargando desde IPFS: ${this.hash}/${filename}`);

    this._abortFlag[0] = false;
    this.getFile(this.ipfs, this.hash, filename)
      .then(res => {
        const data = (context.responseType === 'arraybuffer') ? res : this.buf2str(res);
        stats.loaded = stats.total = data.length;
        stats.tload = Math.max(stats.tfirst, performance.now());
        const response = { url: context.url, data: data };
        callbacks.onSuccess(response, stats, context);
      })
      .catch(error => {
        console.error('Error cargando desde IPFS:', error);
        callbacks.onError({ 
          code: 500, 
          text: `Error IPFS: ${error}` 
        });
      });
  }

  async getFile(ipfs: any, rootHash: string, filename: string) {
    console.log(`Fetching hash for '${rootHash}/${filename}'`);
    const path = `${rootHash}/${filename}`;
    try {
      return await this.cat(path, ipfs);
    } catch (ex) {
      throw new Error(`File not found: ${rootHash}/${filename}`);
    }
  }

  buf2str(buf: Uint8Array) {
    return new TextDecoder().decode(buf);
  }

  async cat(cid: string, ipfs: any) {
    const parts: Uint8Array[] = [];
    let length = 0, offset = 0;

    const cidParsed = CID.parse(cid.split('/')[0]);
    const path = cid.split('/').slice(1).join('/');

    for await (const buf of ipfs.fs.cat(cidParsed, { path })) {
      parts.push(buf);
      length += buf.length;
      if (this._abortFlag[0]) {
        console.log('Cancel reading from ipfs');
        break;
      }
    }

    const value = new Uint8Array(length);
    for (const buf of parts) {
      value.set(buf, offset);
      offset += buf.length;
    }

    console.log(`Received data for file '${cid}' size: ${value.length} in ${parts.length} blocks`);
    return value;
  }

}

interface HLSPlayerProps {
  helia: {
    node: any;
    fs: any;
    peers: number;
    status: 'connecting' | 'connected' | 'error';
  };
  videoHash: string;
}

const HLSPlayer: React.FC<HLSPlayerProps> = ({ helia, videoHash }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [status, setStatus] = useState<string>('Inicializando...');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (videoHash && helia.fs) {
      initializeHLS();
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [videoHash, helia]);

  const initializeHLS = async () => {
    if (!helia || !videoHash) return;

    try {
      setError(null);
      setStatus('Inicializando reproductor HLS...');

      // Configurar loader global como en la referencia
      Hls.DefaultConfig.loader = HeliaHLSLoader;
      Hls.DefaultConfig.debug = false;

      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 90
      }) as ExtendedHls;

      // Configurar nodo IPFS y hash base como en la referencia
      hls.config.ipfs = helia;
      hls.config.ipfsHash = videoHash;

      hlsRef.current = hls;

      // Event listeners
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setStatus('Manifest cargado, iniciando reproducción...');
        videoRef.current?.play();
      });

      hls.on(Hls.Events.ERROR, (event: any, data: any) => {
        console.error('Error HLS:', data);
        setError(`Error HLS: ${data.details}`);
      });

      // Cargar solo el nombre del archivo como en la referencia
      hls.loadSource('master.m3u8');
      
      // Verificar que el elemento video existe antes de attachMedia
      if (videoRef.current) {
        hls.attachMedia(videoRef.current);
      }

    } catch (err) {
      console.error('Error inicializando HLS Player:', err);
      setError(`Error de inicialización: ${err}`);
    }
  };


  return (
    <div className="hls-player">
      <div className="player-status">
        {error ? (
          <div className="error">❌ {error}</div>
        ) : (
          <div className="status">📺 {status}</div>
        )}
      </div>
      
      <video
        ref={videoRef}
        controls
        width="100%"
        height="400"
        style={{ maxWidth: '800px' }}
      >
        Tu navegador no soporta el elemento video.
      </video>
    </div>
  );
};

export default HLSPlayer;
