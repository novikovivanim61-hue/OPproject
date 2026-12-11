import type { CSSProperties } from 'react';
import type { Player, PropertyColor, Tile } from '@monopoly/shared';

const STREET_COLORS: Record<PropertyColor, string> = {
  brown: '#8d5524',
  lightblue: '#5bc0de',
  pink: '#d9539f',
  orange: '#f0ad4e',
  red: '#d9534f',
  yellow: '#f7e018',
  green: '#2ecc71',
  darkblue: '#2c3e99',
};

function getTileGridPosition(index: number): CSSProperties {
  if (index <= 10) {
    return { gridRow: 11, gridColumn: 11 - index };
  }
  if (index <= 20) {
    return { gridRow: 21 - index, gridColumn: 1 };
  }
  if (index <= 30) {
    return { gridRow: 1, gridColumn: index - 19 };
  }
  return { gridRow: index - 29, gridColumn: 11 };
}

function getTileSubtitle(tile: Tile): string | null {
  if (
    tile.type === 'street' ||
    tile.type === 'railroad' ||
    tile.type === 'utility'
  ) {
    return `$${tile.price}`;
  }
  if (tile.type === 'tax') {
    return `-$${tile.amount}`;
  }
  return null;
}

interface BoardTileProps {
  tile: Tile;
  owner?: Player;
  houses?: number;
  playersOnTile: Player[];
}

export function BoardTile({
  tile,
  owner,
  houses = 0,
  playersOnTile,
}: BoardTileProps) {
  const isCorner = tile.index % 10 === 0;
  const subtitle = getTileSubtitle(tile);

  const tileStyle: CSSProperties = {
    ...getTileGridPosition(tile.index),
    borderColor: owner ? owner.color : undefined,
    boxShadow: owner ? `inset 0 0 0 2px ${owner.color}` : undefined,
  };

  return (
    <div
      className={`board-tile ${isCorner ? 'board-tile--corner' : ''}`}
      style={tileStyle}
      title={owner ? `${tile.name} (Власник: ${owner.name})` : tile.name}
    >
      {tile.type === 'street' && (
        <div
          className="tile-color-bar"
          style={{ backgroundColor: STREET_COLORS[tile.color] }}
        >
          {houses > 0 && houses < 5 && (
            <div className="tile-houses">
              {Array.from({ length: houses }).map((_, i) => (
                <span key={i} className="house-icon" />
              ))}
            </div>
          )}
          {houses === 5 && <span className="hotel-icon">H</span>}
        </div>
      )}

      <div className="tile-name">{tile.name}</div>

      <div className="tile-tokens">
        {playersOnTile.map((player) => (
          <span
            key={player.id}
            className="player-token"
            style={{ backgroundColor: player.color }}
            title={player.name}
          />
        ))}
      </div>

      {subtitle && <div className="tile-price">{subtitle}</div>}
    </div>
  );
}
