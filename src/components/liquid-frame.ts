type LiquidFrameBounds = Pick<
  DOMRectReadOnly,
  'left' | 'right' | 'top' | 'width' | 'height'
>;

// Only the absolutely positioned frame is animated. Scaling would distort
// its border and corners, and transforming the controls would move their text.
export function createLiquidFrame(
  track: HTMLElement,
  frame: HTMLElement,
  reducedMotion: MediaQueryList,
  {
    movingFlag = 'liquidMoving',
    inline,
    requireAlignedRow = false,
  }: {
    movingFlag?: string;
    inline?: MediaQueryList;
    requireAlignedRow?: boolean;
  } = {},
) {
  let animation: Animation | null = null;

  function clear() {
    if (!animation) return;
    animation.cancel();
    animation = null;
    frame.hidden = true;
    delete track.dataset[movingFlag];
  }

  function getOrigin(from: HTMLElement) {
    if (
      inline?.matches === false ||
      reducedMotion.matches ||
      typeof frame.animate !== 'function'
    ) {
      return null;
    }

    const previous = from.getBoundingClientRect();
    return {
      bounds: animation ? frame.getBoundingClientRect() : previous,
      previousLeft: previous.left,
    };
  }

  function move(
    origin: NonNullable<ReturnType<typeof getOrigin>>,
    to: HTMLElement,
  ) {
    clear();
    const from = origin.bounds;
    const destination = to.getBoundingClientRect();
    if (!canPlaceLiquidFrame(from, destination, requireAlignedRow)) return;

    const trackBounds = track.getBoundingClientRect();
    if (!hasLiquidFrameBounds(trackBounds)) return;

    // Absolute insets use the padding box, not the measured border box.
    const style = track.ownerDocument.defaultView?.getComputedStyle(track);
    const left =
      trackBounds.left + (Number.parseFloat(style?.borderLeftWidth ?? '') || 0);
    const right =
      trackBounds.right -
      (Number.parseFloat(style?.borderRightWidth ?? '') || 0);
    const top =
      trackBounds.top + (Number.parseFloat(style?.borderTopWidth ?? '') || 0);
    const start = {
      left: `${from.left - left}px`,
      right: `${right - from.right}px`,
    };
    const end = {
      left: `${destination.left - left}px`,
      right: `${right - destination.right}px`,
    };
    if (start.left === end.left && start.right === end.right) return;

    const leadingEdge = liquidFrameLeadingEdge(
      from,
      destination,
      origin.previousLeft,
    );
    const trailingEdge = leadingEdge === 'left' ? 'right' : 'left';
    const ease = 'cubic-bezier(.5,0,.3,1)';

    frame.style.top = `${destination.top - top}px`;
    frame.style.height = `${destination.height}px`;
    const trip = frame.animate(
      [
        { ...start, easing: ease, offset: 0 },
        {
          [trailingEdge]: start[trailingEdge],
          easing: ease,
          offset: 120 / 400,
        },
        { [leadingEdge]: end[leadingEdge], offset: 280 / 400 },
        { ...end, offset: 1 },
      ],
      { duration: 400, fill: 'both' },
    );
    animation = trip;
    frame.hidden = false;
    track.dataset[movingFlag] = '';
    trip.onfinish = () => {
      if (animation === trip) clear();
    };
  }

  return { getOrigin, move, clear };
}

function liquidFrameLeadingEdge(
  from: LiquidFrameBounds,
  to: LiquidFrameBounds,
  previousLeft: number,
) {
  // Within the stretch use the previous choice for direction. Outside the
  // stretch lead with the nearer edge so the edges cannot cross on reversal.
  if (to.right <= from.left) return 'left';
  if (to.left >= from.right) return 'right';
  return to.left < previousLeft ? 'left' : 'right';
}

function hasLiquidFrameBounds(bounds: LiquidFrameBounds) {
  return bounds.width > 0 && bounds.height > 0;
}

function canPlaceLiquidFrame(
  from: LiquidFrameBounds,
  to: LiquidFrameBounds,
  requireAlignedRow: boolean,
) {
  if (!hasLiquidFrameBounds(from) || !hasLiquidFrameBounds(to)) return false;
  if (!requireAlignedRow) return true;
  return (
    Math.abs(from.top - to.top) < 0.5 && Math.abs(from.height - to.height) < 0.5
  );
}
