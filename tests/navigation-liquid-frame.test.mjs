import assert from 'node:assert/strict';
import test from 'node:test';
import { createLiquidFrame } from '../src/components/liquid-frame.ts';
import {
  createNavigationLiquidFrame,
  findNavigationFragmentTarget,
  trackNavigationScroll,
} from '../src/layouts/navigation-liquid-frame.ts';

function navigationLink(left, right, top = 20) {
  const bounds = { left, right, width: right - left, top, height: 44 };
  return { getBoundingClientRect: () => bounds };
}

function navigationFrame() {
  const inline = { matches: true };
  const reduced = { matches: false };
  const dataset = {};
  const list = {
    ...navigationLink(100, 550),
    dataset,
    ownerDocument: { defaultView: null },
  };
  const frame = Object.assign(navigationLink(100, 380), {
    hidden: true,
    style: {},
    animate(keyframes, timing) {
      const trip = {
        keyframes,
        timing,
        cancelled: false,
        cancel() {
          this.cancelled = true;
        },
      };
      this.trip = trip;
      return trip;
    },
  });
  return {
    frame,
    inline,
    reduced,
    dataset,
    list,
    liquid: createNavigationLiquidFrame(list, frame, inline, reduced),
  };
}

function navigationScroll(hasNativeScrollEnd = true) {
  let idle;
  const reconciliationMotion = [];
  const view = {
    setTimeout(callback) {
      idle = callback;
      return 1;
    },
    clearTimeout() {
      idle = undefined;
    },
  };
  return {
    scroll: trackNavigationScroll(
      view,
      (animate) => {
        reconciliationMotion.push(animate);
      },
      hasNativeScrollEnd,
    ),
    runIdle: () => idle?.(),
    reconciliations: () => reconciliationMotion.length,
    reconciliationMotion,
  };
}

test('stretches the right edge first for 280 ms and fits the wider destination at 400 ms', () => {
  const { frame, liquid, dataset } = navigationFrame();
  liquid.move(
    liquid.getOrigin(navigationLink(100, 162)),
    navigationLink(194, 285),
  );
  const { keyframes, timing } = frame.trip;
  assert.equal(timing.duration, 400);
  assert.deepEqual(keyframes, [
    {
      left: '0px',
      right: '388px',
      offset: 0,
      easing: 'cubic-bezier(.5,0,.3,1)',
    },
    { left: '0px', offset: 0.3, easing: 'cubic-bezier(.5,0,.3,1)' },
    { right: '265px', offset: 0.7 },
    { left: '94px', right: '265px', offset: 1 },
  ]);
  assert.equal(frame.hidden, false);
  assert.equal(dataset.navLiquidMoving, '');
  frame.trip.onfinish();
  assert.equal(frame.hidden, true);
  assert.equal(Object.hasOwn(dataset, 'navLiquidMoving'), false);
});

test('retargets from the visible bounds with the left edge leading on reversal', () => {
  const { frame, liquid } = navigationFrame();
  const home = navigationLink(100, 162);
  const contact = navigationLink(422, 506);
  liquid.move(liquid.getOrigin(home), contact);
  const superseded = frame.trip;
  liquid.move(liquid.getOrigin(contact), navigationLink(194, 285));
  const { keyframes } = frame.trip;
  assert.equal(superseded.cancelled, true);
  assert.deepEqual(keyframes[0], {
    left: '0px',
    right: '170px',
    offset: 0,
    easing: 'cubic-bezier(.5,0,.3,1)',
  });
  assert.equal(keyframes[1].right, '170px');
  assert.equal(keyframes[2].left, '94px');
  superseded.onfinish();
  assert.equal(frame.hidden, false);
});

test('leaves the static selection in place when motion is reduced, collapsed or unavailable', () => {
  const { frame, inline, reduced, liquid } = navigationFrame();
  const home = navigationLink(100, 162);
  inline.matches = false;
  assert.equal(liquid.getOrigin(home), null);
  inline.matches = true;
  reduced.matches = true;
  assert.equal(liquid.getOrigin(home), null);
  reduced.matches = false;
  delete frame.animate;
  assert.equal(liquid.getOrigin(home), null);
  assert.equal(frame.hidden, true);
});

test('keeps the static frame when the target has no usable bounds', () => {
  const { frame, liquid, dataset } = navigationFrame();
  liquid.move(
    liquid.getOrigin(navigationLink(100, 162)),
    navigationLink(194, 194),
  );
  assert.equal(frame.trip, undefined);
  assert.equal(frame.hidden, true);
  assert.equal(Object.hasOwn(dataset, 'navLiquidMoving'), false);
});

test('aligns the moving project frame to the padding box of its bordered group', () => {
  const { frame, list, reduced, dataset } = navigationFrame();
  list.ownerDocument.defaultView = {
    getComputedStyle: () => ({
      borderLeftWidth: '1px',
      borderRightWidth: '2px',
      borderTopWidth: '1px',
    }),
  };
  const liquid = createLiquidFrame(list, frame, reduced);
  liquid.move(
    liquid.getOrigin(navigationLink(104, 148, 24)),
    navigationLink(151, 264, 24),
  );

  assert.equal(dataset.liquidMoving, '');
  assert.equal(frame.style.top, '3px');
  assert.equal(frame.trip.keyframes[0].left, '3px');
  assert.equal(frame.trip.keyframes.at(-1).right, '284px');
});

test('keeps animating inline navigation links with different heights', () => {
  const { frame, liquid, dataset } = navigationFrame();
  const taller = {
    getBoundingClientRect: () => ({
      left: 194,
      right: 285,
      top: 16,
      width: 91,
      height: 52,
    }),
  };
  liquid.move(liquid.getOrigin(navigationLink(100, 162)), taller);
  assert.equal(frame.trip?.timing.duration, 400);
  assert.equal(frame.style.height, '52px');
  assert.equal(dataset.navLiquidMoving, '');
});

test('does not bridge project categories on separate rows', () => {
  const { frame, list, reduced, dataset } = navigationFrame();
  const liquid = createLiquidFrame(list, frame, reduced, {
    requireAlignedRow: true,
  });
  liquid.move(
    liquid.getOrigin(navigationLink(104, 148, 24)),
    navigationLink(104, 217, 72),
  );

  assert.equal(frame.trip, undefined);
  assert.equal(frame.hidden, true);
  assert.equal(Object.hasOwn(dataset, 'liquidMoving'), false);
});

test('cancels the in-flight surface and restores the static frame when asked to realign', () => {
  const { frame, liquid, dataset } = navigationFrame();
  liquid.move(
    liquid.getOrigin(navigationLink(100, 162)),
    navigationLink(194, 285),
  );
  liquid.clear();
  assert.equal(frame.trip.cancelled, true);
  assert.equal(frame.hidden, true);
  assert.equal(Object.hasOwn(dataset, 'navLiquidMoving'), false);
});

test('keeps the latest explicit target through scroll until its own scroll ends', () => {
  const { scroll, reconciliations, runIdle } = navigationScroll();
  scroll.begin('contact', 'home');
  scroll.onScroll();
  scroll.begin('projects', 'contact');
  scroll.onScrollEnd();
  assert.equal(scroll.pending, 'projects');
  assert.equal(reconciliations(), 0);
  scroll.onScroll();
  scroll.onScrollEnd();
  runIdle();
  assert.equal(scroll.pending, '');
  assert.equal(reconciliations(), 1);
});

test('a queued layout sync skips a newer selection but still runs when idle', () => {
  const { scroll, reconciliations } = navigationScroll();
  const queuedLayoutSync = scroll.reconcileWhenIdle;
  scroll.begin('contact', 'home');
  queuedLayoutSync();
  assert.equal(scroll.pending, 'contact');
  assert.equal(reconciliations(), 0);

  scroll.clear();
  queuedLayoutSync();
  assert.equal(reconciliations(), 1);
});

test('requests liquid motion for scroll tracking without overriding a pending anchor', () => {
  const { scroll, reconciliationMotion } = navigationScroll();
  scroll.reconcileWhenIdle();
  scroll.begin('contact', 'home');
  scroll.reconcileFromScroll();
  assert.deepEqual(reconciliationMotion, [false]);

  scroll.onScroll();
  scroll.onScrollEnd();
  scroll.reconcileFromScroll();
  assert.deepEqual(reconciliationMotion, [false, false, true]);
});

test('manual scrolling can resume liquid tracking immediately after interrupting an anchor', () => {
  const { scroll, reconciliationMotion } = navigationScroll();
  scroll.finish(true);
  assert.deepEqual(reconciliationMotion, []);

  scroll.begin('contact', 'home');
  scroll.finish(true);
  assert.equal(scroll.pending, '');
  assert.deepEqual(reconciliationMotion, [true]);

  scroll.begin('projects', 'contact', false, 'fragment');
  scroll.finish(true);
  scroll.reconcileFromScroll();
  assert.deepEqual(reconciliationMotion, [true, true, true]);
});

test('tracks a direct fragment without motion until its native scroll ends', () => {
  const { scroll, reconciliationMotion, runIdle } = navigationScroll();
  scroll.begin('contact', 'home', false, 'fragment');
  assert.equal(scroll.consumeHash('contact'), true);
  scroll.onScroll();
  runIdle();
  scroll.reconcileFromScroll();
  assert.equal(scroll.pending, 'contact');
  assert.deepEqual(reconciliationMotion, [false]);

  scroll.onScrollEnd();
  scroll.reconcileFromScroll();
  assert.deepEqual(reconciliationMotion, [false, false, true]);
});

test('decodes an encoded navigation fragment unless a literal ID already matches', () => {
  const contact = { id: 'contact' };
  const literal = { id: '%63ontact' };
  const elements = new Map([[contact.id, contact]]);
  const document = { getElementById: (id) => elements.get(id) ?? null };

  assert.equal(findNavigationFragmentTarget('contact', document), contact);
  assert.equal(findNavigationFragmentTarget('%63ontact', document), contact);
  elements.set(literal.id, literal);
  assert.equal(findNavigationFragmentTarget('%63ontact', document), literal);
});

test('a malformed fragment stays a literal lookup without throwing', () => {
  const literal = { id: '%zz' };
  const document = {
    getElementById: (id) => (id === literal.id ? literal : null),
  };

  assert.equal(findNavigationFragmentTarget('%zz', document), literal);
  assert.equal(findNavigationFragmentTarget('%e0%a4', document), null);
});

test('recognizes the native hash change even when scrolling completes first', () => {
  const { scroll } = navigationScroll();
  scroll.begin('experience', 'home');
  scroll.onScroll();
  scroll.onScrollEnd();
  assert.equal(scroll.pending, '');
  assert.equal(scroll.consumeHash('experience'), true);
  assert.equal(scroll.consumeHash('experience'), false);
});

test('keeps the selection through idle gaps before and during native fragment scrolling', () => {
  const { scroll, reconciliations, runIdle } = navigationScroll();
  scroll.begin('contact', 'home');
  runIdle();
  assert.equal(scroll.pending, 'contact');
  scroll.onScroll();
  runIdle();
  assert.equal(scroll.pending, 'contact');
  assert.equal(reconciliations(), 0);
  scroll.onScrollEnd();
  assert.equal(scroll.pending, '');
  assert.equal(reconciliations(), 1);
});

test('reconciles a same-position anchor even when native scrollend will not fire', () => {
  const { scroll, reconciliations, runIdle } = navigationScroll();
  scroll.begin('home', 'home', true);
  runIdle();
  assert.equal(scroll.pending, '');
  assert.equal(reconciliations(), 1);
});

test('reconciles by idle time in a browser without native scrollend', () => {
  const { scroll, reconciliations, runIdle } = navigationScroll(false);
  scroll.begin('contact', 'home');
  scroll.onScroll();
  runIdle();
  assert.equal(scroll.pending, '');
  assert.equal(reconciliations(), 1);
});

test('resumes scroll tracking immediately when a user interrupts the selection', () => {
  const { scroll, reconciliations, runIdle } = navigationScroll();
  scroll.begin('contact', 'home');
  scroll.finish();
  assert.equal(scroll.pending, '');
  assert.equal(reconciliations(), 1);
  runIdle();
  assert.equal(reconciliations(), 1);
});
