import { MonopolyEngine, type PlayerInitData } from '../game/MonopolyEngine.js';

export interface Room {
  id: string;
  hostId: string;
  players: PlayerInitData[];
  engine: MonopolyEngine | null;
}

export class RoomManager {
  private rooms = new Map<string, Room>();

  public createRoom(hostPlayer: PlayerInitData): Room {
    const room: Room = {
      id: Math.random().toString(36).substring(2, 7).toUpperCase(),
      hostId: hostPlayer.id,
      players: [hostPlayer],
      engine: null,
    };
    this.rooms.set(room.id, room);
    return room;
  }

  public joinRoom(roomId: string, player: PlayerInitData): Room {
    const normalizedId = roomId.trim().toUpperCase();
    const room = this.getRoom(normalizedId);

    if (!room) {
      throw new Error('Кімнату не знайдено');
    }
    if (room.engine !== null) {
      throw new Error('Гра в цій кімнаті вже розпочалася');
    }
    if (room.players.length >= 4) {
      throw new Error('Кімната заповнена (максимум 4 гравці)');
    }
    if (room.players.some((p) => p.color === player.color)) {
      throw new Error('Цей колір фішки вже зайнятий');
    }

    room.players.push(player);
    return room;
  }

  public startGame(roomId: string, requesterId: string): Room {
    const room = this.getRoom(roomId);
    if (!room) {
      throw new Error('Кімнату не знайдено');
    }
    if (room.hostId !== requesterId) {
      throw new Error('Тільки творець кімнати може почати гру');
    }
    if (room.engine !== null) {
      throw new Error('Гра вже триває');
    }
    if (room.players.length < 2) {
      throw new Error('Потрібно щонайменше 2 гравці');
    }

    room.engine = new MonopolyEngine(room.id, room.players);
    return room;
  }

  public getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId.trim().toUpperCase());
  }

  public removePlayerFromLobby(roomId: string, playerId: string): Room | null {
    const room = this.getRoom(roomId);
    if (!room || room.engine !== null) return null;

    room.players = room.players.filter((p) => p.id !== playerId);
    if (room.players.length === 0) {
      this.rooms.delete(room.id);
      return null;
    }
    if (room.hostId === playerId) {
      room.hostId = room.players[0].id;
    }
    return room;
  }
}
