import type { PlayerId } from '../game/players';
import { leasePointer, type LeaseEnd } from './pointerLease';

/** One finger (or mouse button) that is down. */
export interface Touch {
  readonly pointerId: number;
  /** Whose area it is on, or null for a touch that has nothing to do with a player. */
  readonly playerId: PlayerId | null;
  readonly origin: { readonly x: number; readonly y: number };
  /** Where it is now. */
  x: number;
  y: number;
}

/** Whatever reacts to a touch: a button, a life total. */
export interface TouchClient {
  /** The touch moved. Not called once it has been absorbed into a multi-player touch. */
  moved?(touch: Touch, event: PointerEvent): void;
  /** Other players are being touched too, so this is a multi-player touch: stop acting on your own. */
  absorbed?(touch: Touch): void;
  /**
   * The touch is over, however it ended. Called exactly once. `absorbed` says
   * whether it ended up as part of a multi-player touch (so it should not act).
   */
  ended(touch: Touch, end: LeaseEnd, absorbed: boolean): void;
}

interface Entry {
  touch: Touch;
  client: TouchClient;
  absorbed: boolean;
  release: () => void;
}

/**
 * Owns every press in the app. A pointer can be held by only one element, so
 * rather than each button holding its own pointer, they all hand it to the
 * registry (as clients) and the registry holds it, through a lease, until it
 * ends. That also lets presses know about each other: touching two different
 * players at once is a multi-player touch (a "group"), and then none of the
 * touches acts on its own, wherever on the player's area it landed.
 */
export class PressRegistry {
  private entries = new Map<number, Entry>();
  private group: readonly PlayerId[] = [];
  private listeners = new Set<() => void>();

  private groupHandler: (players: PlayerId[]) => void = () => {};

  /**
   * Say what happens when a multi-player touch is complete (all its fingers
   * lifted); the handler gets the players in touch order. Returns a function
   * that takes the handler away again.
   */
  setGroupHandler(handler: (players: PlayerId[]) => void): () => void {
    this.groupHandler = handler;
    return () => {
      if (this.groupHandler === handler) this.groupHandler = () => {};
    };
  }

  /** For useSyncExternalStore: the players held down in a multi-player touch right now. */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  getGroup = () => this.group;

  private setGroup(group: readonly PlayerId[]) {
    this.group = group;
    this.listeners.forEach((l) => l());
  }

  /** Start a press: take the pointer, and report everything about it to `client`. */
  begin(
    element: HTMLElement,
    pointer: { pointerId: number; clientX: number; clientY: number },
    playerId: PlayerId | null,
    client: TouchClient,
  ): void {
    const { pointerId } = pointer;
    if (this.entries.has(pointerId)) return;
    if (import.meta.env.DEV && getComputedStyle(element).touchAction !== 'none') {
      // Otherwise the browser may take a moving touch over (to scroll or zoom) and cancel the press.
      console.warn('A press element needs `touch-action: none`:', element);
    }
    const origin = { x: pointer.clientX, y: pointer.clientY };
    const touch: Touch = { pointerId, playerId, origin, x: origin.x, y: origin.y };
    const entry: Entry = { touch, client, absorbed: false, release: () => {} };
    this.entries.set(pointerId, entry);
    entry.release = leasePointer(
      element,
      pointerId,
      (end) => this.finish(entry, end),
      (event) => {
        touch.x = event.clientX;
        touch.y = event.clientY;
        if (!entry.absorbed) client.moved?.(touch, event);
      },
    );
    // The lease may have ended straight away (a pointer that can't be held).
    if (!this.entries.has(pointerId) || playerId === null) return;

    const touched = new Set(this.playerTouches().map((t) => t.playerId));
    if (touched.size >= 2 || this.group.length > 0) {
      this.setGroup([...new Set([...this.group, ...touched])]);
      for (const e of this.entries.values()) {
        if (e.touch.playerId !== null && !e.absorbed) {
          e.absorbed = true;
          e.client.absorbed?.(e.touch);
        }
      }
    }
  }

  private playerTouches(): (Touch & { playerId: PlayerId })[] {
    return [...this.entries.values()].map((e) => e.touch).filter((t): t is Touch & { playerId: PlayerId } => t.playerId !== null);
  }

  private finish(entry: Entry, end: LeaseEnd) {
    if (!this.entries.delete(entry.touch.pointerId)) return;
    entry.client.ended(entry.touch, end, entry.absorbed);
    // A multi-player touch is complete when its last finger is up.
    if (this.group.length > 0 && this.playerTouches().length === 0) {
      const players = [...this.group];
      this.setGroup([]);
      if (end.kind === 'released') this.groupHandler(players);
    }
  }

  /** Let go of every pointer (the app is going away). */
  dispose() {
    for (const e of [...this.entries.values()]) e.release();
    this.entries.clear();
    if (this.group.length > 0) this.setGroup([]);
  }
}
