import { useEffect, useState } from 'react';
import type { GameState, LobbyState } from '@monopoly/shared';
import { GameBoard } from './components/GameBoard';
import { Lobby } from './components/Lobby';
import { socket } from './socket';
import './styles/app.css';

export function App() {
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleLobbyUpdated = (data: LobbyState) => {
      setLobby(data);
    };

    const handleGameUpdated = (state: GameState) => {
      setGameState(state);
      setError(null);
    };

    const handleGameError = (message: string) => {
      setError(message);
    };

    socket.on('lobby:updated', handleLobbyUpdated);
    socket.on('game:updated', handleGameUpdated);
    socket.on('game:error', handleGameError);

    return () => {
      socket.off('lobby:updated', handleLobbyUpdated);
      socket.off('game:updated', handleGameUpdated);
      socket.off('game:error', handleGameError);
    };
  }, []);

  if (!gameState) {
    return (
      <Lobby
        lobby={lobby}
        error={error}
        onError={(msg) => setError(msg)}
        onClearError={() => setError(null)}
      />
    );
  }

  return <GameBoard gameState={gameState} error={error} />;
}
