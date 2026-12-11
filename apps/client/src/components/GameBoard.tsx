import {
  BOARD_TILES,
  JAIL_BAIL,
  type GameState,
  type Player,
  type PropertyColor,
  type StreetTile,
  type Tile,
} from '@monopoly/shared';
import { socket } from '../socket';
import { BoardTile } from './BoardTile';
import '../styles/board.css';

interface GameBoardProps {
  gameState: GameState;
  error: string | null;
}

export function GameBoard({ gameState, error }: GameBoardProps) {
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const isMyTurn = currentPlayer.id === socket.id;
  const currentTile = BOARD_TILES[currentPlayer.position];

  const winner = gameState.winnerId
    ? gameState.players.find((p) => p.id === gameState.winnerId)
    : null;

  const purchasablePrice =
    currentTile.type === 'street' ||
    currentTile.type === 'railroad' ||
    currentTile.type === 'utility'
      ? currentTile.price
      : null;

  const canAfford =
    purchasablePrice !== null && currentPlayer.balance >= purchasablePrice;

  const hasMonopoly = (playerId: string, color: PropertyColor): boolean => {
    const group = BOARD_TILES.filter(
      (t): t is StreetTile => t.type === 'street' && t.color === color
    );
    return group.every(
      (st) => gameState.properties[st.index]?.ownerId === playerId
    );
  };

  const canBuildOnTile = (tile: Tile): boolean => {
    if (
      !isMyTurn ||
      gameState.status !== 'playing' ||
      (gameState.phase !== 'waiting-for-roll' &&
        gameState.phase !== 'turn-finished')
    ) {
      return false;
    }
    if (tile.type !== 'street') return false;

    const prop = gameState.properties[tile.index];
    if (!prop || prop.ownerId !== socket.id || prop.houses >= 5) return false;
    if (currentPlayer.balance < tile.houseCost) return false;
    if (!hasMonopoly(socket.id, tile.color)) return false;

    const group = BOARD_TILES.filter(
      (t): t is StreetTile => t.type === 'street' && t.color === tile.color
    );
    const minHouses = Math.min(
      ...group.map((st) => gameState.properties[st.index]?.houses ?? 0)
    );
    return prop.houses <= minHouses;
  };

  const getPlayerProperties = (player: Player) => {
    return Object.values(gameState.properties)
      .filter((prop) => prop.ownerId === player.id)
      .map((prop) => ({
        tile: BOARD_TILES[prop.tileIndex],
        houses: prop.houses,
      }));
  };

  return (
    <div className="game-layout">
      <div className="board-grid">
        {BOARD_TILES.map((tile) => {
          const property = gameState.properties[tile.index];
          const owner = property
            ? gameState.players.find((p) => p.id === property.ownerId)
            : undefined;
          const playersOnTile = gameState.players.filter(
            (p) => !p.isBankrupt && p.position === tile.index
          );

          return (
            <BoardTile
              key={tile.index}
              tile={tile}
              owner={owner}
              houses={property?.houses ?? 0}
              playersOnTile={playersOnTile}
            />
          );
        })}

        <div className="board-center">
          <div className="center-header">
            <span className="room-badge">Кімната: {gameState.roomId}</span>
            {winner ? (
              <h2 className="turn-title winner-title">
                Переможець:{' '}
                <span style={{ color: winner.color }}>{winner.name}</span>!
              </h2>
            ) : (
              <h2 className="turn-title">
                {isMyTurn ? (
                  <span style={{ color: currentPlayer.color }}>Ваш хід!</span>
                ) : (
                  <>
                    Хід гравця:{' '}
                    <span style={{ color: currentPlayer.color }}>
                      {currentPlayer.name}
                    </span>
                  </>
                )}
              </h2>
            )}
          </div>

          {error && <div className="error-banner">{error}</div>}

          <div className="dice-box">
            <div className="die">
              {gameState.lastDice ? gameState.lastDice[0] : '?'}
            </div>
            <div className="die">
              {gameState.lastDice ? gameState.lastDice[1] : '?'}
            </div>
          </div>

          {gameState.status === 'playing' && (
            <div className="controls-box">
              {isMyTurn ? (
                <>
                  {gameState.phase === 'waiting-for-roll' && (
                    <div className="decision-buttons">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() =>
                          socket.emit('game:roll', gameState.roomId)
                        }
                      >
                        {currentPlayer.inJail
                          ? 'Кинути кубики (спроба дубля)'
                          : 'Кинути кубики'}
                      </button>

                      {currentPlayer.inJail && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={currentPlayer.balance < JAIL_BAIL}
                          onClick={() =>
                            socket.emit('game:payBail', gameState.roomId)
                          }
                        >
                          Сплатити заставу (${JAIL_BAIL})
                        </button>
                      )}
                    </div>
                  )}

                  {gameState.phase === 'buying-decision' && (
                    <div className="decision-buttons">
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={!canAfford}
                        onClick={() =>
                          socket.emit('game:buy', gameState.roomId)
                        }
                      >
                        Купити {currentTile.name} (${purchasablePrice})
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() =>
                          socket.emit('game:endTurn', gameState.roomId)
                        }
                      >
                        Пропустити
                      </button>
                    </div>
                  )}

                  {gameState.phase === 'turn-finished' && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        socket.emit('game:endTurn', gameState.roomId)
                      }
                    >
                      Завершити хід
                    </button>
                  )}
                </>
              ) : (
                <p className="waiting-turn-text">
                  Очікуємо дію від {currentPlayer.name}...
                </p>
              )}
            </div>
          )}

          <div className="logs-panel">
            <h3>Історія ходів</h3>
            <ul className="logs-list">
              {[...gameState.logs].reverse().map((entry, idx) => (
                <li key={idx}>{entry}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <aside className="players-sidebar">
        <h2>Гравці</h2>
        <div className="sidebar-cards">
          {gameState.players.map((player, idx) => {
            const isActive =
              gameState.status === 'playing' &&
              idx === gameState.currentPlayerIndex;
            const ownedItems = getPlayerProperties(player);

            return (
              <div
                key={player.id}
                className={`sidebar-player-card ${isActive ? 'active' : ''} ${
                  player.isBankrupt ? 'bankrupt' : ''
                }`}
                style={{ borderLeftColor: player.color }}
              >
                <div className="sidebar-player-header">
                  <span
                    className="color-dot"
                    style={{ backgroundColor: player.color }}
                  />
                  <strong>{player.name}</strong>
                  {player.id === socket.id && <span className="badge">Ви</span>}
                  {player.isBankrupt && (
                    <span className="badge offline">Банкрут</span>
                  )}
                  {!player.isConnected && !player.isBankrupt && (
                    <span className="badge offline">Офлайн</span>
                  )}
                </div>

                <div className="sidebar-player-stats">
                  <span className="player-balance">${player.balance}</span>
                  {player.inJail && (
                    <span className="jail-tag">У в&apos;язниці</span>
                  )}
                </div>

                <div className="sidebar-properties">
                  {ownedItems.length > 0 ? (
                    <ul>
                      {ownedItems.map(({ tile, houses }) => (
                        <li key={tile.index} className="property-chip">
                          <span>
                            {tile.name}
                            {houses > 0 &&
                              (houses === 5
                                ? ' [Готель]'
                                : ` [${houses} буд.]`)}
                          </span>
                          {tile.type === 'street' && canBuildOnTile(tile) && (
                            <button
                              type="button"
                              className="build-btn"
                              title={`Побудувати за $${tile.houseCost}`}
                              onClick={() =>
                                socket.emit('game:buildHouse', {
                                  roomId: gameState.roomId,
                                  tileIndex: tile.index,
                                })
                              }
                            >
                              +${tile.houseCost}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="no-properties">Немає нерухомості</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
