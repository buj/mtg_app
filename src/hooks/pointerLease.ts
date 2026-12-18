/** How a leased pointer's press ended. */
export type LeaseEnd =
  /** The pointer was lifted; `event` says where. */
  | { kind: 'released'; event: PointerEvent }
  /** Anything else: cancelled, capture lost, element removed, page hidden or unfocused. */
  | { kind: 'lost' };

/** How often to double-check that the browser still considers the pointer held. */
const WATCHDOG_MS = 250;

/**
 * A scoped hold on one pointer: a press, as a resource with a guaranteed end.
 *
 * Acquiring the lease starts the press; `onEnd` is then called exactly once, the
 * first time the press ends by *any* route: the pointer is lifted, the browser
 * cancels it or takes the capture away, the element leaves the page, the page is
 * hidden or loses focus. Nothing relies on an event arriving at the element, so a
 * press cannot be left dangling by one that never comes.
 *
 * `onMove`, if given, sees every move of the pointer while it is held.
 *
 * The returned function releases the lease early (without calling `onEnd`). Call
 * it when whatever owns the press goes away, so listeners never outlive their owner.
 */
export function leasePointer(
  element: HTMLElement,
  pointerId: number,
  onEnd: (end: LeaseEnd) => void,
  onMove?: (event: PointerEvent) => void,
): () => void {
  let active = true;

  const release = (): boolean => {
    if (!active) return false;
    active = false;
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onCancel, true);
    window.removeEventListener('pointermove', onMoveEvent, true);
    window.removeEventListener('blur', onLost);
    window.removeEventListener('pagehide', onLost);
    document.removeEventListener('visibilitychange', onVisibility);
    element.removeEventListener('lostpointercapture', onCancel);
    window.clearInterval(watchdog);
    try {
      element.releasePointerCapture(pointerId);
    } catch {
      // Already released, which is what we wanted.
    }
    return true;
  };
  const end = (e: LeaseEnd) => {
    if (release()) onEnd(e);
  };

  // Listening on window (capture phase) rather than on the element means the end
  // is seen even if the element is gone or something stops the event's propagation.
  const onUp = (e: PointerEvent) => e.pointerId === pointerId && end({ kind: 'released', event: e });
  const onCancel = (e: PointerEvent) => e.pointerId === pointerId && end({ kind: 'lost' });
  const onMoveEvent = (e: PointerEvent) => e.pointerId === pointerId && onMove?.(e);
  const onLost = () => end({ kind: 'lost' });
  const onVisibility = () => document.visibilityState !== 'visible' && end({ kind: 'lost' });
  // Browsers don't always report that a pointer is gone, so ask them as well.
  const watchdog = window.setInterval(() => {
    if (!element.isConnected || !element.hasPointerCapture(pointerId)) end({ kind: 'lost' });
  }, WATCHDOG_MS);

  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onCancel, true);
  if (onMove) window.addEventListener('pointermove', onMoveEvent, true);
  window.addEventListener('blur', onLost);
  window.addEventListener('pagehide', onLost);
  document.addEventListener('visibilitychange', onVisibility);
  element.addEventListener('lostpointercapture', onCancel);

  try {
    element.setPointerCapture(pointerId);
  } catch {
    // The pointer is already gone (or can't be held), so there is no press to hold.
    end({ kind: 'lost' });
  }

  return () => void release();
}
