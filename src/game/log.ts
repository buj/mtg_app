import { COUNTER_BY_ID } from './counters';
import type { LogEntry, Player } from './types';

export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0';
}

export function describeEntry(entry: LogEntry, players: Player[]): string {
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? '?';
  switch (entry.kind) {
    case 'life':
      return `${name(entry.playerId)} ${signed(entry.delta)} life (${entry.value})`;
    case 'counter':
      return `${name(entry.playerId)} ${signed(entry.delta)} ${COUNTER_BY_ID[entry.counter].label.toLowerCase()} (${entry.value})`;
    case 'commander':
      return `${name(entry.sourceId)} → ${name(entry.playerId)}: ${signed(entry.delta)} commander damage (${entry.value} total)`;
    case 'drain':
      return `Each opponent of ${name(entry.playerId)} ${signed(entry.delta)} life`;
  }
}
