import React from 'react';

interface IPFSStatusProps {
  helia: {
    node: any;
    fs: any;
    peers: number;
    status: 'connecting' | 'connected' | 'error';
  } | null;
}

const IPFSStatus: React.FC<IPFSStatusProps> = ({ helia }) => {
  if (!helia) {
    return (
      <div className="ipfs-status connecting">
        <span>🔄 Conectando a IPFS...</span>
      </div>
    );
  }

  const getStatusIcon = () => {
    switch (helia.status) {
      case 'connected':
        return '✅';
      case 'connecting':
        return '🔄';
      case 'error':
        return '❌';
      default:
        return '⚪';
    }
  };

  const getStatusText = () => {
    switch (helia.status) {
      case 'connected':
        return `Conectado a IPFS (${helia.peers} peers)`;
      case 'connecting':
        return 'Conectando a IPFS...';
      case 'error':
        return 'Error de conexión IPFS';
      default:
        return 'Estado desconocido';
    }
  };

  return (
    <div className={`ipfs-status ${helia.status}`}>
      <span>{getStatusIcon()} {getStatusText()}</span>
    </div>
  );
};

export default IPFSStatus;
