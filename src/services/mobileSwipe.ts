export type SwipeAxis = 'undecided' | 'vertical' | 'horizontal' | 'cancelled';

export interface SwipeState {
  active: boolean;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  startTime: number;
  axis: SwipeAxis;
  triggered: boolean;
}

export interface SwipeConfig {
  /** Minimum movement (px) before locking direction */
  lockThresholdPx: number;
  /** Minimum horizontal distance (px) required on touchend */
  minDistancePx: number;
  /** Horizontal must exceed vertical by at least this ratio on touchend */
  minHorizontalRatio: number;
  /** Early vertical cancel: if |dy| >= |dx| * verticalCancelRatio during move, cancel swipe */
  verticalCancelRatio: number;
  /** Edge zone (px) reserved for OS back/forward gestures */
  edgeGuardPx: number;
  /** Maximum swipe duration (ms) to ignore slow drags */
  maxDurationMs: number;
  /** Only active below this viewport width (matches Tailwind `lg:` mobile/tablet breakpoint) */
  maxMobileWidthPx: number;
}

export const DEFAULT_SWIPE_CONFIG: SwipeConfig = {
  lockThresholdPx: 14,
  minDistancePx: 68,
  minHorizontalRatio: 1.8,
  verticalCancelRatio: 0.75,
  edgeGuardPx: 24,
  maxDurationMs: 750,
  maxMobileWidthPx: 1024,
};

export function createIdleSwipeState(): SwipeState {
  return {
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTime: 0,
    axis: 'undecided',
    triggered: false,
  };
}

/** Returns true if a touch started inside an element that handles its own gestures/input */
export function shouldIgnoreSwipeTarget(target: EventTarget | null): boolean {
  if (!target || typeof Element === 'undefined' || !(target instanceof Element)) return false;

  const interactiveSelector =
    'input, textarea, select, option, [contenteditable="true"], [role="slider"], [role="listbox"], [role="menu"], [data-no-swipe]';
  if (target.closest(interactiveSelector)) return true;

  // Respect nested horizontally scrollable containers (tables, code blocks, filter strips)
  let node: Element | null = target;
  while (node && node !== document.body && node !== document.documentElement) {
    if (typeof window !== 'undefined') {
      const style = window.getComputedStyle(node);
      const overflowX = style.overflowX;
      if (
        (overflowX === 'auto' || overflowX === 'scroll') &&
        node.scrollWidth > node.clientWidth + 4
      ) {
        return true;
      }
    }
    node = node.parentElement;
  }

  return false;
}

export function startSwipeGesture(
  x: number,
  y: number,
  timestamp: number,
  viewportWidth: number,
  touchCount: number,
  cfg: SwipeConfig = DEFAULT_SWIPE_CONFIG
): SwipeState {
  if (viewportWidth >= cfg.maxMobileWidthPx) return createIdleSwipeState();
  if (touchCount !== 1) return createIdleSwipeState();
  if (x < cfg.edgeGuardPx || x > viewportWidth - cfg.edgeGuardPx) return createIdleSwipeState();

  return {
    active: true,
    startX: x,
    startY: y,
    lastX: x,
    lastY: y,
    startTime: timestamp,
    axis: 'undecided',
    triggered: false,
  };
}

export function updateSwipeGesture(
  state: SwipeState,
  x: number,
  y: number,
  touchCount: number,
  cfg: SwipeConfig = DEFAULT_SWIPE_CONFIG
): SwipeState {
  if (!state.active || state.triggered || state.axis === 'cancelled') return state;
  if (touchCount !== 1) {
    return { ...state, axis: 'cancelled', active: false };
  }

  const dx = Math.abs(x - state.startX);
  const dy = Math.abs(y - state.startY);
  let nextAxis = state.axis;

  if (nextAxis === 'undecided' && Math.max(dx, dy) >= cfg.lockThresholdPx) {
    if (dy >= dx * cfg.verticalCancelRatio) {
      nextAxis = 'vertical';
    } else if (dx > dy * 1.6) {
      nextAxis = 'horizontal';
    }
  } else if (nextAxis === 'horizontal' && dy >= dx * 0.85) {
    // Turned diagonal/vertical mid-gesture — abort safely so vertical scroll wins
    nextAxis = 'vertical';
  }

  return {
    ...state,
    lastX: x,
    lastY: y,
    axis: nextAxis,
  };
}

/**
 * Resolves a completed touch gesture.
 * Returns:
 *  +1 -> swipe LEFT (right-to-left) => next hub
 *  -1 -> swipe RIGHT (left-to-right) => previous hub
 *   0 -> no navigation (vertical scroll, small move, diagonal, slow drag, cancelled)
 */
export function resolveSwipeGesture(
  state: SwipeState,
  endX: number,
  endY: number,
  endTime: number,
  cfg: SwipeConfig = DEFAULT_SWIPE_CONFIG
): -1 | 0 | 1 {
  if (!state.active || state.triggered) return 0;
  if (state.axis !== 'horizontal') return 0;

  const duration = endTime - state.startTime;
  if (duration < 0 || duration > cfg.maxDurationMs) return 0;

  const dx = endX - state.startX;
  const dy = endY - state.startY;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absX < cfg.minDistancePx) return 0;
  if (absX < absY * cfg.minHorizontalRatio) return 0;

  // Match original LIFEWISE AI swipe direction: swipe left (dx < 0) => next hub (+1)
  return dx < 0 ? 1 : -1;
}
