type NavigationBounds = Pick<
  DOMRectReadOnly,
  'left' | 'right' | 'top' | 'width' | 'height'
>;

// Only the absolutely positioned frame is animated. Scaling would distort
// its border and corners, and transforming the anchors would move their text.
export function createNavigationLiquidFrame(
  list: HTMLElement,
  frame: HTMLElement,
  inlineNavigation: MediaQueryList,
  reducedMotion: MediaQueryList,
) {
  let animation: Animation | null = null;

  function clear() {
    if (!animation) return;
    animation.cancel();
    animation = null;
    frame.hidden = true;
    delete list.dataset.navLiquidMoving;
  }

  function getOrigin(from: HTMLElement) {
    if (
      !inlineNavigation.matches ||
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
    if (!hasNavigationBounds(from) || !hasNavigationBounds(destination)) return;

    const track = list.getBoundingClientRect();
    const start = {
      left: `${from.left - track.left}px`,
      right: `${track.right - from.right}px`,
    };
    const end = {
      left: `${destination.left - track.left}px`,
      right: `${track.right - destination.right}px`,
    };
    if (start.left === end.left && start.right === end.right) return;

    const leadingEdge = navigationLeadingEdge(
      from,
      destination,
      origin.previousLeft,
    );
    const trailingEdge = leadingEdge === 'left' ? 'right' : 'left';
    const ease = 'cubic-bezier(.5,0,.3,1)';

    frame.style.top = `${destination.top - track.top}px`;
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
    list.dataset.navLiquidMoving = '';
    trip.onfinish = () => {
      if (animation === trip) clear();
    };
  }

  return { getOrigin, move, clear };
}

function navigationLeadingEdge(
  from: NavigationBounds,
  to: NavigationBounds,
  previousLeft: number,
) {
  // Within the stretch use the previous choice for direction. Outside the
  // stretch lead with the nearer edge so the edges cannot cross on reversal.
  if (to.right <= from.left) return 'left';
  if (to.left >= from.right) return 'right';
  return to.left < previousLeft ? 'left' : 'right';
}

function hasNavigationBounds(bounds: NavigationBounds) {
  return bounds.width > 0 && bounds.height > 0;
}

export function findNavigationFragmentTarget(
  fragment: string,
  page: Pick<Document, 'getElementById'>,
) {
  // Native fragment navigation tries the literal ID before decoding.
  const literalTarget = page.getElementById(fragment);
  if (literalTarget || !fragment.includes('%')) return literalTarget;

  try {
    return page.getElementById(decodeURIComponent(fragment));
  } catch (error) {
    if (error instanceof URIError) return null;
    throw error;
  }
}

// Native anchor scrolling has no completion promise. On browsers with
// scrollend, a gap before or between scroll events is not completion.
export function trackNavigationScroll(
  view: Pick<Window, 'setTimeout' | 'clearTimeout'>,
  reconcile: (animate: boolean) => void,
  hasNativeScrollEnd: boolean,
) {
  let pending: { fragment: string; source: 'header' | 'fragment' } | null =
    null;
  let expectedHash = '';
  let timer: number | undefined;
  let scrolled = false;

  function clear() {
    view.clearTimeout(timer);
    pending = null;
    scrolled = false;
  }

  function finish(animate = false) {
    if (!pending) return;
    clear();
    reconcile(animate);
  }

  function waitForScrollIdle() {
    view.clearTimeout(timer);
    timer = view.setTimeout(finish, 150);
  }

  return {
    get pending() {
      return pending?.fragment ?? '';
    },
    reconcileWhenIdle() {
      if (pending?.source !== 'header') reconcile(false);
    },
    reconcileFromScroll() {
      if (pending?.source !== 'header') reconcile(!pending);
    },
    begin(
      fragment: string,
      currentHash: string,
      alreadyAtTarget = false,
      source: 'header' | 'fragment' = 'header',
    ) {
      clear();
      pending = { fragment, source };
      if (fragment !== currentHash) expectedHash = fragment;
      // A same-position anchor emits no scrollend; older browsers always
      // need the idle fallback.
      if (!hasNativeScrollEnd || alreadyAtTarget) waitForScrollIdle();
    },
    consumeHash(fragment: string) {
      // A native jump can finish scrolling before its hashchange is sent.
      const fromSelection = expectedHash !== '' && expectedHash === fragment;
      expectedHash = '';
      return fromSelection;
    },
    onScroll() {
      if (!pending) return;
      if (hasNativeScrollEnd) {
        if (!scrolled) view.clearTimeout(timer);
      } else {
        waitForScrollIdle();
      }
      scrolled = true;
    },
    onScrollEnd() {
      // A newer choice can arrive before an earlier scroll's end event.
      if (scrolled) finish();
    },
    clear,
    finish,
  };
}
