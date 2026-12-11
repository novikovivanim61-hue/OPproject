import {
  BOARD_TILES,
  GO_SALARY,
  INITIAL_BALANCE,
  JAIL_INDEX,
  PurchasableTile,
  type GameState,
  type Player,
} from '@monopoly/shared';

export interface PlayerInitData {
  id: string;
  name: string;
  color: string;
}

export class MonopolyEngine {
  private state: GameState;

  constructor(roomId: string, playersData: PlayerInitData[]) {
    if (playersData.length < 2) {
      throw new Error('Для початку гри потрібно щонайменше 2 гравці');
    }

    const players: Player[] = playersData.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      position: 0,
      balance: INITIAL_BALANCE,
      inJail: false,
      jailTurns: 0,
      isBankrupt: false,
      isConnected: true,
    }));
    this.state = {
      roomId,
      status: 'playing',
      players,
      currentPlayerIndex: 0,
      phase: 'waiting-for-roll',
      lastDice: null,
      doublesCount: 0,
      properties: {},
      logs: [`Гру створено. Першим ходить ${players[0].name}.`],
      winnerId: null,
    };
  }

  public getState(): GameState {
    return this.state;
  }

  // Допоміжний метод: повертає гравця, чий зараз хід
  private getCurrentPlayer(): Player {
    return this.state.players[this.state.currentPlayerIndex];
  }

  // Допоміжний метод: додає запис в історію подій гри
  private log(message: string): void {
    this.state.logs.push(message);
    if (this.state.logs.length > 50) {
      this.state.logs.shift();
    }
  }

  public rollDice(playerId: string): [number, number] {
    const player = this.getCurrentPlayer();
    if (player.id !== playerId) {
      throw new Error('Зараз не ваш хід');
    }
    if (this.state.phase !== 'waiting-for-roll') {
      throw new Error('Зараз не можна кидати кубики');
    }

    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    this.state.lastDice = [d1, d2];

    const oldPosition = player.position;
    const newPosition = (oldPosition + d1 + d2) % BOARD_TILES.length;

    this.log(`${player.name} викинув ${d1} і ${d2} (сума ${d1 + d2}).`);
    this.movePlayer(player, newPosition);
    this.checkCrossTheStart(player, oldPosition, newPosition);
    this.handleLanding(player, newPosition);

    return this.state.lastDice;
  }

  private movePlayer(player: Player, goTo: number): number {
    try {
      player.position = goTo;
      return BOARD_TILES[player.position].index;
    } catch (error) {
      console.error('Error occurred while moving player:', error);
      throw new Error('Failed to move player');
    }
  }

  private checkCrossTheStart(
    player: Player,
    oldPosition: number,
    newPosition: number
  ): void {
    try {
      if (newPosition < oldPosition) {
        player.balance += GO_SALARY;
        this.log(
          `${player.name} отримав ${GO_SALARY} за проходження через старт.`
        );
      }
    } catch (error) {
      console.error('Error occurred while checking cross the start:', error);
      throw new Error('Failed to check cross the start');
    }
  }

  private handleLanding(player: Player, playerPosition: number): void {
    const tile = BOARD_TILES[playerPosition];

    if (
      tile.type === 'street' ||
      tile.type === 'railroad' ||
      tile.type === 'utility'
    ) {
      const owned = this.state.properties[tile.index];
      if (!owned) {
        this.state.phase = 'buying-decision';
      } else if (owned.ownerId !== player.id) {
        this.payTheRent(player, tile, owned.ownerId);
        this.state.phase = 'turn-finished';
      } else {
        this.log(
          `${player.name} потрапив на власну нерухомість (${tile.name}).`
        );
        this.state.phase = 'turn-finished';
      }
    } else if (tile.type === 'tax') {
      player.balance -= tile.amount;
      this.log(`${player.name} сплатив податок ${tile.amount} (${tile.name}).`);
      this.state.phase = 'turn-finished';
    } else if (tile.type === 'go-to-jail') {
      this.movePlayer(player, JAIL_INDEX);
      player.inJail = true;
      this.log(`${player.name} вирушає у в'язницю!`);
      this.state.phase = 'turn-finished';
    } else {
      this.state.phase = 'turn-finished';
    }
  }

  private payTheRent(
    player: Player,
    tile: PurchasableTile,
    ownerId: string
  ): void {
    const owner = this.state.players.find((p) => p.id === ownerId);
    if (!owner) return;

    let rentAmount = 0;
    if (tile.type === 'street' || tile.type === 'railroad') {
      rentAmount = tile.rent[0];
    } else if (tile.type === 'utility') {
      const diceSum =
        (this.state.lastDice?.[0] ?? 0) + (this.state.lastDice?.[1] ?? 0);
      rentAmount = diceSum * 4;
    }

    player.balance -= rentAmount;
    owner.balance += rentAmount;
    this.log(
      `${player.name} заплатив ${rentAmount} оренди гравцю ${owner.name} за ${tile.name}.`
    );
  }

  public buyProperty(playerId: string): void {
    const player = this.getCurrentPlayer();
    if (player.id !== playerId) {
      throw new Error('Зараз не ваш хід');
    }
    if (this.state.phase !== 'buying-decision') {
      throw new Error('Зараз не можна купувати нерухомість');
    }

    const tile = BOARD_TILES[player.position];
    if (
      tile.type !== 'street' &&
      tile.type !== 'railroad' &&
      tile.type !== 'utility'
    ) {
      throw new Error('Цю клітинку не можна купити');
    }
    if (this.state.properties[tile.index]) {
      throw new Error('Ця нерухомість уже має власника');
    }
    if (player.balance < tile.price) {
      throw new Error('Недостатньо коштів');
    }

    player.balance -= tile.price;
    this.state.properties[tile.index] = {
      tileIndex: tile.index,
      ownerId: player.id,
      houses: 0,
      isMortgaged: false,
    };
    this.log(`${player.name} купив ${tile.name} за ${tile.price}.`);
    this.state.phase = 'turn-finished';
  }

  public endTurn(playerId: string): void {
    const player = this.getCurrentPlayer();
    if (player.id !== playerId) {
      throw new Error('Зараз не ваш хід');
    }
    if (
      this.state.phase !== 'turn-finished' &&
      this.state.phase !== 'buying-decision'
    ) {
      throw new Error('Спочатку киньте кубики');
    }

    this.state.currentPlayerIndex =
      (this.state.currentPlayerIndex + 1) % this.state.players.length;
    this.state.phase = 'waiting-for-roll';
    this.log(`Хід передано ${this.getCurrentPlayer().name}.`);
  }
}
