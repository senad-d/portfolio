import { createLiquidFrame } from '../components/liquid-frame.ts';

export function createNavigationLiquidFrame(
  list: HTMLElement,
  frame: HTMLElement,
  inlineNavigation: MediaQueryList,
  reducedMotion: MediaQueryList,
) {
  return createLiquidFrame(list, frame, reducedMotion, {
    inline: inlineNavigation,
    movingFlag: 'navLiquidMoving',
  });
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
