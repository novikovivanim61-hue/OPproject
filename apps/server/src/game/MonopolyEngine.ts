import {
  BOARD_TILES,
  CHANCE_CARDS,
  CHEST_CARDS,
  GO_SALARY,
  INITIAL_BALANCE,
  JAIL_BAIL,
  JAIL_INDEX,
  type GameCard,
  type GameState,
  type Player,
  type PropertyColor,
  type PurchasableTile,
  type StreetTile,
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

  private getCurrentPlayer(): Player {
    return this.state.players[this.state.currentPlayerIndex];
  }

  private log(message: string): void {
    this.state.logs.push(message);
    if (this.state.logs.length > 60) {
      this.state.logs.shift();
    }
  }

  private ensureActiveTurn(playerId: string): Player {
    if (this.state.status !== 'playing') {
      throw new Error('Гру вже завершено');
    }
    const player = this.getCurrentPlayer();
    if (player.id !== playerId) {
      throw new Error('Зараз не ваш хід');
    }
    return player;
  }

  public payJailBail(playerId: string): void {
    const player = this.ensureActiveTurn(playerId);
    if (!player.inJail) {
      throw new Error('Ви не у в’язниці');
    }
    if (this.state.phase !== 'waiting-for-roll') {
      throw new Error('Заставу можна сплатити лише до кидка кубиків');
    }
    if (player.balance < JAIL_BAIL) {
      throw new Error('Недостатньо коштів для сплати застави');
    }

    player.balance -= JAIL_BAIL;
    player.inJail = false;
    player.jailTurns = 0;
    this.log(
      `${player.name} сплатив заставу $${JAIL_BAIL} і вийшов із в’язниці.`
    );
  }

  public rollDice(playerId: string): [number, number] {
    const player = this.ensureActiveTurn(playerId);
    if (this.state.phase !== 'waiting-for-roll') {
      throw new Error('Зараз не можна кидати кубики');
    }

    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const isDouble = d1 === d2;
    this.state.lastDice = [d1, d2];

    this.log(`${player.name} викинув ${d1} і ${d2} (сума ${d1 + d2}).`);

    // Логіка перебування у в'язниці
    if (player.inJail) {
      if (isDouble) {
        player.inJail = false;
        player.jailTurns = 0;
        this.state.doublesCount = 0;
        this.log(`${player.name} викинув дубль і вийшов із в’язниці!`);
        this.advancePlayerBySteps(player, d1 + d2, false);
      } else {
        player.jailTurns += 1;
        if (player.jailTurns >= 3) {
          player.balance -= JAIL_BAIL;
          player.inJail = false;
          player.jailTurns = 0;
          this.log(
            `${player.name} не викинув дубль 3 рази, сплатив $${JAIL_BAIL} і вийшов.`
          );
          this.checkBankruptcy(player);
          if (!player.isBankrupt) {
            this.advancePlayerBySteps(player, d1 + d2, false);
          } else if (this.state.status === 'playing') {
            this.advanceToNextPlayer();
          }
        } else {
          this.log(
            `${player.name} залишається у в’язниці (спроба ${player.jailTurns}/3).`
          );
          this.state.phase = 'turn-finished';
        }
      }
      return this.state.lastDice;
    }

    // Перевірка на 3 дублі поспіль
    if (isDouble) {
      this.state.doublesCount += 1;
      if (this.state.doublesCount >= 3) {
        this.sendToJail(
          player,
          `${player.name} викинув 3 дублі поспіль і вирушає у в’язницю!`
        );
        this.state.phase = 'turn-finished';
        return this.state.lastDice;
      }
    } else {
      this.state.doublesCount = 0;
    }

    this.advancePlayerBySteps(player, d1 + d2, isDouble);
    return this.state.lastDice;
  }

  private advancePlayerBySteps(
    player: Player,
    steps: number,
    canRollAgainOnDouble: boolean
  ): void {
    const oldPosition = player.position;
    const newPosition =
      (oldPosition + steps + BOARD_TILES.length) % BOARD_TILES.length;

    player.position = newPosition;
    if (steps > 0 && oldPosition + steps >= BOARD_TILES.length) {
      player.balance += GO_SALARY;
      this.log(`${player.name} отримав $${GO_SALARY} за проходження Старта.`);
    }

    this.handleLanding(player, newPosition);

    if (this.state.status !== 'playing') return;

    if (player.isBankrupt) {
      this.advanceToNextPlayer();
      return;
    }

    if (
      canRollAgainOnDouble &&
      this.state.doublesCount > 0 &&
      !player.inJail &&
      this.state.phase === 'turn-finished'
    ) {
      this.state.phase = 'waiting-for-roll';
      this.log(`Дубль! ${player.name} кидає кубики ще раз.`);
    }
  }

  private sendToJail(player: Player, reason: string): void {
    player.position = JAIL_INDEX;
    player.inJail = true;
    player.jailTurns = 0;
    this.state.doublesCount = 0;
    this.log(reason);
  }

  private handleLanding(player: Player, position: number): void {
    const tile = BOARD_TILES[position];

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
        this.log(`${player.name} потрапив на власну клітинку (${tile.name}).`);
        this.state.phase = 'turn-finished';
      }
    } else if (tile.type === 'tax') {
      player.balance -= tile.amount;
      this.log(
        `${player.name} сплатив податок $${tile.amount} (${tile.name}).`
      );
      this.checkBankruptcy(player);
      this.state.phase = 'turn-finished';
    } else if (tile.type === 'go-to-jail') {
      this.sendToJail(player, `${player.name} вирушає у в’язницю!`);
      this.state.phase = 'turn-finished';
    } else if (tile.type === 'chance' || tile.type === 'chest') {
      const deck = tile.type === 'chance' ? CHANCE_CARDS : CHEST_CARDS;
      const card = deck[Math.floor(Math.random() * deck.length)];
      this.applyCard(player, tile.name, card);
    } else {
      this.state.phase = 'turn-finished';
    }
  }

  private applyCard(player: Player, deckName: string, card: GameCard): void {
    this.log(`${player.name} витягнув картку «${deckName}»: ${card.text}`);

    if (card.type === 'money') {
      player.balance += card.amount;
      if (card.amount < 0) {
        this.checkBankruptcy(player);
      }
      this.state.phase = 'turn-finished';
      return;
    }

    if (card.type === 'relative-move') {
      const target =
        (player.position + card.steps + BOARD_TILES.length) %
        BOARD_TILES.length;
      player.position = target;
      this.handleLanding(player, target);
      return;
    }

    // card.type === 'move'
    if (card.targetIndex === JAIL_INDEX && !card.collectGo) {
      this.sendToJail(
        player,
        `${player.name} відправлений у в’язницю за карткою.`
      );
      this.state.phase = 'turn-finished';
      return;
    }

    if (card.collectGo && card.targetIndex <= player.position) {
      player.balance += GO_SALARY;
      this.log(`${player.name} отримав $${GO_SALARY} за проходження Старта.`);
    }
    player.position = card.targetIndex;
    this.handleLanding(player, card.targetIndex);
  }

  private hasMonopoly(playerId: string, color: PropertyColor): boolean {
    const colorStreets = BOARD_TILES.filter(
      (t): t is StreetTile => t.type === 'street' && t.color === color
    );
    return colorStreets.every(
      (street) => this.state.properties[street.index]?.ownerId === playerId
    );
  }

  private payTheRent(
    player: Player,
    tile: PurchasableTile,
    ownerId: string
  ): void {
    const owner = this.state.players.find((p) => p.id === ownerId);
    if (!owner || owner.isBankrupt) return;

    const owned = this.state.properties[tile.index];
    let rentAmount = 0;

    if (tile.type === 'street') {
      if (owned && owned.houses > 0) {
        rentAmount = tile.rent[owned.houses + 1];
      } else if (this.hasMonopoly(ownerId, tile.color)) {
        rentAmount = tile.rent[1];
      } else {
        rentAmount = tile.rent[0];
      }
    } else if (tile.type === 'railroad') {
      const ownedRailroads = Object.values(this.state.properties).filter(
        (prop) =>
          prop.ownerId === ownerId &&
          BOARD_TILES[prop.tileIndex].type === 'railroad'
      ).length;
      rentAmount = tile.rent[Math.min(ownedRailroads, 4) - 1];
    } else if (tile.type === 'utility') {
      const ownedUtilities = Object.values(this.state.properties).filter(
        (prop) =>
          prop.ownerId === ownerId &&
          BOARD_TILES[prop.tileIndex].type === 'utility'
      ).length;
      const diceSum =
        (this.state.lastDice?.[0] ?? 0) + (this.state.lastDice?.[1] ?? 0);
      rentAmount = diceSum * (ownedUtilities >= 2 ? 10 : 4);
    }

    const actualPayment = Math.min(Math.max(player.balance, 0), rentAmount);
    player.balance -= rentAmount;
    owner.balance += actualPayment;

    this.log(
      `${player.name} заплатив $${rentAmount} оренди гравцю ${owner.name} за ${tile.name}.`
    );
    this.checkBankruptcy(player);
  }

  public buyProperty(playerId: string): void {
    const player = this.ensureActiveTurn(playerId);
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
    this.log(`${player.name} купив ${tile.name} за $${tile.price}.`);

    if (this.state.doublesCount > 0 && !player.inJail) {
      this.state.phase = 'waiting-for-roll';
      this.log(`Дубль! ${player.name} кидає кубики ще раз.`);
    } else {
      this.state.phase = 'turn-finished';
    }
  }

  public buildHouse(playerId: string, tileIndex: number): void {
    const player = this.ensureActiveTurn(playerId);
    if (
      this.state.phase !== 'waiting-for-roll' &&
      this.state.phase !== 'turn-finished'
    ) {
      throw new Error('Зараз не можна будувати');
    }

    const tile = BOARD_TILES[tileIndex];
    if (!tile || tile.type !== 'street') {
      throw new Error('Будувати можна лише на вулицях');
    }

    const owned = this.state.properties[tileIndex];
    if (!owned || owned.ownerId !== player.id) {
      throw new Error('Ви не власник цієї вулиці');
    }
    if (!this.hasMonopoly(player.id, tile.color)) {
      throw new Error('Для будівництва потрібно зібрати всю колірну групу');
    }
    if (owned.houses >= 5) {
      throw new Error('На цій вулиці вже побудовано готель');
    }

    // Правило рівномірної забудови
    const groupStreets = BOARD_TILES.filter(
      (t): t is StreetTile => t.type === 'street' && t.color === tile.color
    );
    const minHouses = Math.min(
      ...groupStreets.map((st) => this.state.properties[st.index]?.houses ?? 0)
    );
    if (owned.houses > minHouses) {
      throw new Error('Будуйте будинки рівномірно на всіх вулицях групи');
    }

    if (player.balance < tile.houseCost) {
      throw new Error('Недостатньо коштів для будівництва');
    }

    player.balance -= tile.houseCost;
    owned.houses += 1;

    const label = owned.houses === 5 ? 'готель' : `будинок (${owned.houses}/4)`;
    this.log(
      `${player.name} побудував ${label} на ${tile.name} за $${tile.houseCost}.`
    );
  }

  public endTurn(playerId: string): void {
    const player = this.ensureActiveTurn(playerId);
    if (
      this.state.phase !== 'turn-finished' &&
      this.state.phase !== 'buying-decision'
    ) {
      throw new Error('Спочатку киньте кубики');
    }

    if (this.state.doublesCount > 0 && !player.inJail && !player.isBankrupt) {
      this.state.phase = 'waiting-for-roll';
      this.log(`Дубль! ${player.name} кидає кубики ще раз.`);
      return;
    }

    this.advanceToNextPlayer();
  }

  private advanceToNextPlayer(): void {
    this.state.doublesCount = 0;
    const total = this.state.players.length;

    for (let step = 1; step <= total; step++) {
      const candidateIndex = (this.state.currentPlayerIndex + step) % total;
      if (!this.state.players[candidateIndex].isBankrupt) {
        this.state.currentPlayerIndex = candidateIndex;
        this.state.phase = 'waiting-for-roll';
        this.log(`Хід передано ${this.getCurrentPlayer().name}.`);
        return;
      }
    }
  }

  private checkBankruptcy(player: Player): void {
    if (player.balance >= 0) return;

    player.isBankrupt = true;
    player.balance = 0;
    player.inJail = false;
    this.state.doublesCount = 0;

    for (const [key, prop] of Object.entries(this.state.properties)) {
      if (prop.ownerId === player.id) {
        delete this.state.properties[Number(key)];
      }
    }

    this.log(
      `${player.name} збанкрутував і вибуває з гри! Нерухомість повернуто банку.`
    );

    const activePlayers = this.state.players.filter((p) => !p.isBankrupt);
    if (activePlayers.length === 1) {
      this.state.status = 'finished';
      this.state.winnerId = activePlayers[0].id;
      this.log(`Гру завершено! Переможець — ${activePlayers[0].name}!`);
    }
  }
}
