/** Seats in clockwise order; a game with N players uses the first N. */
export const PLAYER_IDS = ['p1', 'p2', 'p3', 'p4', 'p5'] as const;

export type PlayerId = (typeof PLAYER_IDS)[number];

/** Background pattern per player; drawn by the `[data-pattern]` rules in index.css. */
export type PlayerPattern = 'dots' | 'stripes' | 'grid' | 'vertical' | 'checks';

/** How each player is shown: players are told apart by colour and pattern, not by name. */
export const PLAYER_LOOK: Record<PlayerId, { label: string; color: string; pattern: PlayerPattern }> = {
  p1: { label: 'Blue', color: '#2f6fdf', pattern: 'dots' },
  p2: { label: 'Red', color: '#d9423b', pattern: 'stripes' },
  p3: { label: 'Green', color: '#2e9d58', pattern: 'grid' },
  p4: { label: 'Purple', color: '#9150d6', pattern: 'vertical' },
  p5: { label: 'Orange', color: '#e08a1e', pattern: 'checks' },
};
