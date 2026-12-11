import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  HealthResponse,
  ServerToClientEvents,
} from '@monopoly/shared';
import type { MonopolyEngine } from './game/MonopolyEngine.js';
import { RoomManager } from './rooms/RoomManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer);
const roomManager = new RoomManager();

const PORT = process.env.PORT || 5000;

app.use(express.json());

app.get('/api/health', (_req, res) => {
  const payload: HealthResponse = {
    status: 'ok',
    game: 'Monopoly Online',
    timestamp: Date.now(),
  };
  res.json(payload);
});

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Сталася невідома помилка';
}

io.on('connection', (socket) => {
  let currentRoomId: string | null = null;

  const runGameAction = (
    roomId: string,
    action: (engine: MonopolyEngine) => void
  ): void => {
    try {
      const room = roomManager.getRoom(roomId);
      if (!room || !room.engine) {
        throw new Error('Активну гру в цій кімнаті не знайдено');
      }
      action(room.engine);
      io.to(room.id).emit('game:updated', room.engine.getState());
    } catch (err) {
      socket.emit('game:error', getErrorMessage(err));
    }
  };

  socket.on('room:create', async ({ playerName, color }, callback) => {
    try {
      const trimmedName = playerName.trim();
      if (!trimmedName) {
        throw new Error("Введіть ім'я гравця");
      }

      const room = roomManager.createRoom({
        id: socket.id,
        name: trimmedName,
        color,
      });

      currentRoomId = room.id;
      await socket.join(room.id);

      io.to(room.id).emit('lobby:updated', {
        roomId: room.id,
        hostId: room.hostId,
        players: room.players,
      });

      callback({ ok: true, roomId: room.id });
    } catch (err) {
      callback({ ok: false, error: getErrorMessage(err) });
    }
  });

  socket.on('room:join', async ({ roomId, playerName, color }, callback) => {
    try {
      const trimmedName = playerName.trim();
      if (!trimmedName) {
        throw new Error("Введіть ім'я гравця");
      }

      const room = roomManager.joinRoom(roomId, {
        id: socket.id,
        name: trimmedName,
        color,
      });

      currentRoomId = room.id;
      await socket.join(room.id);

      io.to(room.id).emit('lobby:updated', {
        roomId: room.id,
        hostId: room.hostId,
        players: room.players,
      });

      callback({ ok: true, roomId: room.id });
    } catch (err) {
      callback({ ok: false, error: getErrorMessage(err) });
    }
  });

  socket.on('room:start', (roomId) => {
    try {
      const room = roomManager.startGame(roomId, socket.id);
      if (room.engine) {
        io.to(room.id).emit('game:updated', room.engine.getState());
      }
    } catch (err) {
      socket.emit('game:error', getErrorMessage(err));
    }
  });

  socket.on('game:roll', (roomId) => {
    runGameAction(roomId, (engine) => {
      engine.rollDice(socket.id);
    });
  });

  socket.on('game:buy', (roomId) => {
    runGameAction(roomId, (engine) => {
      engine.buyProperty(socket.id);
    });
  });

  socket.on('game:endTurn', (roomId) => {
    runGameAction(roomId, (engine) => {
      engine.endTurn(socket.id);
    });
  });

  socket.on('game:payBail', (roomId) => {
    runGameAction(roomId, (engine) => {
      engine.payJailBail(socket.id);
    });
  });

  socket.on('game:buildHouse', ({ roomId, tileIndex }) => {
    runGameAction(roomId, (engine) => {
      engine.buildHouse(socket.id, tileIndex);
    });
  });

  socket.on('disconnect', () => {
    if (!currentRoomId) return;

    const room = roomManager.getRoom(currentRoomId);
    if (!room) return;

    if (room.engine === null) {
      const updatedRoom = roomManager.removePlayerFromLobby(
        currentRoomId,
        socket.id
      );
      if (updatedRoom) {
        io.to(updatedRoom.id).emit('lobby:updated', {
          roomId: updatedRoom.id,
          hostId: updatedRoom.hostId,
          players: updatedRoom.players,
        });
      }
    } else {
      const state = room.engine.getState();
      const player = state.players.find((p) => p.id === socket.id);
      if (player) {
        player.isConnected = false;
        io.to(room.id).emit('game:updated', state);
      }
    }
  });
});

const clientDistPath = path.resolve(__dirname, '../../client/dist');
app.use(express.static(clientDistPath));

httpServer.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
