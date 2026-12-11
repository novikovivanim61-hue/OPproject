import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@monopoly/shared';

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io();
