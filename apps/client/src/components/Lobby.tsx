import { useState, type FormEvent } from 'react';
import type { LobbyState } from '@monopoly/shared';
import { socket } from '../socket';

const TOKEN_COLORS = [
  { name: 'Червоний', value: '#e74c3c' },
  { name: 'Синій', value: '#3498db' },
  { name: 'Зелений', value: '#2ecc71' },
  { name: 'Жовтий', value: '#f1c40f' },
];

interface LobbyProps {
  lobby: LobbyState | null;
  error: string | null;
  onError: (message: string) => void;
  onClearError: () => void;
}

export function Lobby({ lobby, error, onError, onClearError }: LobbyProps) {
  const [playerName, setPlayerName] = useState('');
  const [selectedColor, setSelectedColor] = useState(TOKEN_COLORS[0].value);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreateRoom = (e: FormEvent) => {
    e.preventDefault();
    onClearError();

    if (!playerName.trim()) {
      onError("Введіть ваше ім'я");
      return;
    }

    setIsSubmitting(true);
    socket.emit(
      'room:create',
      { playerName: playerName.trim(), color: selectedColor },
      (res) => {
        setIsSubmitting(false);
        if (!res.ok) {
          onError(res.error);
        }
      }
    );
  };

  const handleJoinRoom = (e: FormEvent) => {
    e.preventDefault();
    onClearError();

    if (!playerName.trim()) {
      onError("Введіть ваше ім'я");
      return;
    }
    if (!roomCodeInput.trim()) {
      onError('Введіть код кімнати');
      return;
    }

    setIsSubmitting(true);
    socket.emit(
      'room:join',
      {
        roomId: roomCodeInput.trim().toUpperCase(),
        playerName: playerName.trim(),
        color: selectedColor,
      },
      (res) => {
        setIsSubmitting(false);
        if (!res.ok) {
          onError(res.error);
        }
      }
    );
  };

  const handleStartGame = () => {
    if (!lobby) return;
    onClearError();
    socket.emit('room:start', lobby.roomId);
  };

  // Екран очікування всередині створеної кімнати
  if (lobby) {
    const isHost = socket.id === lobby.hostId;
    const canStart = lobby.players.length >= 2;

    return (
      <div className="lobby-container">
        <div className="lobby-card">
          <h2>Кімната очікування</h2>
          <div className="room-code-box">
            <span>Код кімнати:</span>
            <strong className="room-code">{lobby.roomId}</strong>
          </div>

          {error && <div className="error-banner">{error}</div>}

          <div className="players-list">
            <h3>Гравці ({lobby.players.length}/4):</h3>
            <ul>
              {lobby.players.map((p) => (
                <li key={p.id} className="player-item">
                  <span
                    className="color-dot"
                    style={{ backgroundColor: p.color }}
                  />
                  <span>{p.name}</span>
                  {p.id === lobby.hostId && <span className="badge">Хост</span>}
                  {p.id === socket.id && <span className="badge">Ви</span>}
                </li>
              ))}
            </ul>
          </div>

          {isHost ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canStart}
              onClick={handleStartGame}
            >
              {canStart ? 'Почати гру' : 'Очікуємо щонайменше 2 гравців...'}
            </button>
          ) : (
            <p className="waiting-text">Очікуємо, поки хост розпочне гру...</p>
          )}
        </div>
      </div>
    );
  }

  // Початковий екран входу / створення кімнати
  return (
    <div className="lobby-container">
      <div className="lobby-card">
        <h1>Монополія Онлайн</h1>

        {error && <div className="error-banner">{error}</div>}

        <div className="form-group">
          <label htmlFor="playerName">Ваше ім&apos;я</label>
          <input
            id="playerName"
            type="text"
            placeholder="Наприклад, Олександр"
            value={playerName}
            maxLength={20}
            onChange={(e) => setPlayerName(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label>Колір фішки</label>
          <div className="color-picker">
            {TOKEN_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                title={c.name}
                className={`color-option ${
                  selectedColor === c.value ? 'selected' : ''
                }`}
                style={{ backgroundColor: c.value }}
                onClick={() => setSelectedColor(c.value)}
              />
            ))}
          </div>
        </div>

        <hr className="divider" />

        <form onSubmit={handleCreateRoom} className="action-section">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
          >
            Створити нову кімнату
          </button>
        </form>

        <form onSubmit={handleJoinRoom} className="action-section join-form">
          <input
            type="text"
            placeholder="Код кімнати (напр. A1B2C)"
            value={roomCodeInput}
            maxLength={6}
            onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
          />
          <button
            type="submit"
            className="btn btn-secondary"
            disabled={isSubmitting}
          >
            Приєднатися
          </button>
        </form>
      </div>
    </div>
  );
}
