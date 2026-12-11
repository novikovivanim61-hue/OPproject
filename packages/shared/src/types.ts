export interface HealthResponse {
  status: 'ok';
  game: string;
  timestamp: number;
}

export type PropertyColor =
  | 'brown'
  | 'lightblue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkblue';

export interface BaseTile {
  index: number; // Від 0 до 39
  name: string;
}

export interface StreetTile extends BaseTile {
  type: 'street';
  color: PropertyColor;
  price: number;
  houseCost: number;
  mortgageValue: number;
  /** [базова, з монополією, 1 буд., 2 буд., 3 буд., 4 буд., готель] */
  rent: [number, number, number, number, number, number, number];
}

export interface RailroadTile extends BaseTile {
  type: 'railroad';
  price: number;
  mortgageValue: number;
  /** Оренда залежно від кількості вокзалів у власника: [1, 2, 3, 4] */
  rent: [number, number, number, number];
}

export interface UtilityTile extends BaseTile {
  type: 'utility';
  price: number;
  mortgageValue: number;
}

export interface TaxTile extends BaseTile {
  type: 'tax';
  amount: number;
}

export interface SpecialTile extends BaseTile {
  type: 'go' | 'jail' | 'parking' | 'go-to-jail' | 'chance' | 'chest';
}

export type Tile =
  StreetTile | RailroadTile | UtilityTile | TaxTile | SpecialTile;

export type PurchasableTile = StreetTile | RailroadTile | UtilityTile;

export interface OwnedProperty {
  tileIndex: number;
  ownerId: string;
  houses: number; // 0..4 — будинки, 5 — готель
  isMortgaged: boolean;
}

export interface Player {
  id: string;
  name: string;
  color: string;
  position: number;
  balance: number;
  inJail: boolean;
  jailTurns: number;
  isBankrupt: boolean;
  isConnected: boolean;
}

export type TurnPhase =
  | 'waiting-for-roll' // Гравець має кинути кубики
  | 'buying-decision' // Потрапив на вільну клітинку: купити або пропустити
  | 'turn-finished'; // Дії виконано, можна передавати хід

export interface GameState {
  roomId: string;
  status: 'lobby' | 'playing' | 'finished';
  players: Player[];
  currentPlayerIndex: number;
  phase: TurnPhase;
  lastDice: [number, number] | null;
  doublesCount: number;
  properties: Record<number, OwnedProperty>; // Ключ — індекс клітинки (0..39)
  logs: string[];
  winnerId: string | null;
}

export interface LobbyPlayer {
  id: string;
  name: string;
  color: string;
}

export interface LobbyState {
  roomId: string;
  hostId: string;
  players: LobbyPlayer[];
}

export type RoomActionResponse =
  { ok: true; roomId: string } | { ok: false; error: string };

export interface ClientToServerEvents {
  'room:create': (
    payload: { playerName: string; color: string },
    callback: (res: RoomActionResponse) => void
  ) => void;
  'room:join': (
    payload: { roomId: string; playerName: string; color: string },
    callback: (res: RoomActionResponse) => void
  ) => void;
  'room:start': (roomId: string) => void;
  'game:roll': (roomId: string) => void;
  'game:buy': (roomId: string) => void;
  'game:endTurn': (roomId: string) => void;
  'game:payBail': (roomId: string) => void;
  'game:buildHouse': (payload: { roomId: string; tileIndex: number }) => void;
}

export interface ServerToClientEvents {
  'lobby:updated': (lobby: LobbyState) => void;
  'game:updated': (state: GameState) => void;
  'game:error': (message: string) => void;
}
