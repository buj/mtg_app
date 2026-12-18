import { COUNTER_BY_ID } from './counters';
import { EFFECT_BY_ID } from './effects';
import { PLAYER_LOOK } from './players';
import type { LogEntry, PlayerId } from './types';

export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0';
}

export function describeEntry(entry: LogEntry): string {
  const name = (id: PlayerId) => PLAYER_LOOK[id].label;
  switch (entry.kind) {
    case 'life':
      return `${name(entry.playerId)} ${signed(entry.delta)} life (${entry.endTotal})`;
    case 'setLife':
      return `${name(entry.playerId)} set to ${entry.endTotal} life (${signed(entry.delta)})`;
    case 'counter':
      return `${name(entry.playerId)} ${signed(entry.delta)} ${COUNTER_BY_ID[entry.counter].label.toLowerCase()} (${entry.endTotal})`;
    case 'commander': {
      const who = entry.sourceId === entry.playerId ? `${name(entry.playerId)} (own commander)` : `${name(entry.sourceId)} → ${name(entry.playerId)}`;
      return `${who}: ${signed(entry.delta)} commander damage (${entry.endTotal} total)`;
    }
    case 'effect':
      return `${entry.playerIds.map(name).join(', ')}: ${signed(entry.delta)} ${EFFECT_BY_ID[entry.effect].label.toLowerCase()}`;
  }
}
