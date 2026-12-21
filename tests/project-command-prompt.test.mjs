import assert from 'node:assert/strict';
import test from 'node:test';
import {
  connectHeroProjectLightTrail,
  createProjectSignalRelay,
} from '../src/components/project-command-prompt.ts';

function projectPromptMotion() {
  return Object.assign(new EventTarget(), { matches: false });
}

function projectPromptAnimationTarget(top = 0, height = 0) {
  let current = null;
  return {
    get current() {
      return current;
    },
    getBoundingClientRect: () => ({ top, height }),
    animate(keyframes, timing) {
      const animation = {
        keyframes,
        timing,
        cancel() {
          if (current === animation) current = null;
        },
      };
      current = animation;
      return animation;
    },
  };
}

function emitProjectPromptEvent(target, type, properties = {}) {
  return target.dispatchEvent(
    Object.assign(new Event(type, { cancelable: true }), properties),
  );
}

function heroProjectLightTrail() {
  const sweep = projectPromptAnimationTarget();
  const prompt = projectPromptAnimationTarget();
  const label = projectPromptAnimationTarget();
  const motion = projectPromptMotion();
  const targets = new Map([
    ['.hero-project-sweep', sweep],
    ['.hero-project-prompt', prompt],
    ['.hero-project-label', label],
  ]);
  const attributes = new Set();
  const view = Object.assign(new EventTarget(), {
    getComputedStyle: () => ({
      getPropertyValue: () => 'cubic-bezier(.2, .8, .2, 1)',
    }),
  });
  const link = Object.assign(new EventTarget(), {
    animate: sweep.animate,
    querySelector: (selector) => targets.get(selector),
    ownerDocument: {
      defaultView: view,
      elementFromPoint: (x) => (x >= 0 ? prompt : null),
    },
    contains: (element) => element === prompt,
    toggleAttribute(name, on) {
      if (on) attributes.add(name);
      else attributes.delete(name);
    },
  });
  connectHeroProjectLightTrail(link, motion);
  return { link, view, sweep, prompt, label, motion, attributes };
}

const primaryProjectPress = {
  button: 0,
  isPrimary: true,
  pointerId: 1,
  clientX: 12,
  clientY: 10,
};

test('starts the light trail on press and does not replay it on the resulting click', () => {
  const { link, view, sweep, prompt, label } = heroProjectLightTrail();

  emitProjectPromptEvent(link, 'pointerdown', primaryProjectPress);
  const effect = sweep.current;
  assert.equal(effect?.timing.duration, 465);
  assert.equal(prompt.current?.timing.duration, 440);
  assert.equal(label.current?.timing.duration, 440);

  emitProjectPromptEvent(view, 'pointerup', primaryProjectPress);
  assert.equal(
    emitProjectPromptEvent(link, 'click', { button: 0, detail: 1 }),
    true,
  );
  assert.equal(sweep.current, effect);
});

test('ignores modified and secondary project link presses without consuming clicks', () => {
  const { link, sweep } = heroProjectLightTrail();

  for (const modifier of [{ ctrlKey: true }, { button: 1 }]) {
    emitProjectPromptEvent(link, 'pointerdown', {
      ...primaryProjectPress,
      ...modifier,
    });
    assert.equal(
      emitProjectPromptEvent(link, 'click', {
        button: 0,
        detail: 1,
        ...modifier,
      }),
      true,
    );
    assert.equal(sweep.current, null);
  }
});

test('drops a cancelled light trail when the pointer is released away from the link', () => {
  const { link, view, sweep, attributes } = heroProjectLightTrail();
  emitProjectPromptEvent(link, 'pointerdown', primaryProjectPress);

  emitProjectPromptEvent(view, 'pointerup', {
    ...primaryProjectPress,
    clientX: -1,
  });
  assert.equal(sweep.current, null);
  assert.equal(attributes.has('data-project-pressed'), false);

  // A browser may still deliver a click to a touch target that captured the pointer.
  assert.equal(
    emitProjectPromptEvent(link, 'click', {
      button: 0,
      detail: 1,
      pointerId: 1,
    }),
    true,
  );
  assert.equal(sweep.current, null);
});

test('starts a new light trail for click-only activation without changing link behaviour', () => {
  const { link, sweep } = heroProjectLightTrail();
  const click = { button: 0, detail: 0 };
  assert.equal(emitProjectPromptEvent(link, 'click', click), true);
  const previous = sweep.current;
  assert.ok(previous);

  assert.equal(emitProjectPromptEvent(link, 'click', click), true);
  assert.ok(sweep.current);
  assert.notEqual(sweep.current, previous);
});

test('reduced motion drops an in-flight trail, keeps the press state and does not replay', () => {
  const { link, view, sweep, motion, attributes } = heroProjectLightTrail();
  emitProjectPromptEvent(link, 'pointerdown', primaryProjectPress);
  assert.ok(sweep.current);

  motion.matches = true;
  emitProjectPromptEvent(motion, 'change');
  assert.equal(sweep.current, null);
  assert.equal(attributes.has('data-project-pressed'), true);

  emitProjectPromptEvent(view, 'pointerup', primaryProjectPress);
  emitProjectPromptEvent(link, 'click', { button: 0, detail: 1 });
  assert.equal(attributes.has('data-project-pressed'), false);

  motion.matches = false;
  emitProjectPromptEvent(motion, 'change');
  assert.equal(sweep.current, null);
});

function projectSignalRelay(motion = projectPromptMotion(), summaryTop = 216) {
  const tail = projectPromptAnimationTarget();
  const signal = Object.assign(projectPromptAnimationTarget(35, 7), {
    querySelector: () => tail,
  });
  const summary = projectPromptAnimationTarget(summaryTop, 44);
  return {
    signal,
    tail,
    relay: createProjectSignalRelay(signal, summary, motion),
  };
}

test('starts the 690 ms signal at the actual Details height and ends it at the title', () => {
  const { signal, tail, relay } = projectSignalRelay();
  relay.play();

  assert.equal(
    signal.current?.keyframes[0].transform,
    'translateY(199.5px) scale(.45)',
  );
  assert.equal(signal.current?.keyframes.at(-1).transform, 'scale(.75)');
  assert.equal(signal.current?.keyframes.at(-1).opacity, 0);
  assert.equal(signal.current?.timing.duration, 690);
  assert.equal(tail.current?.timing.duration, 690);
});

test('clears only that card’s relay and starts a fresh signal when replayed', () => {
  const first = projectSignalRelay();
  const second = projectSignalRelay(projectPromptMotion(), 180);
  first.relay.play();
  second.relay.play();
  const previous = first.signal.current;
  const other = second.signal.current;

  first.relay.clear();
  assert.equal(first.signal.current, null);
  assert.equal(first.tail.current, null);
  assert.equal(second.signal.current, other);

  first.relay.play();
  assert.ok(first.signal.current);
  assert.notEqual(first.signal.current, previous);
});

test('does not start a relay or tail with reduced motion', () => {
  const motion = projectPromptMotion();
  motion.matches = true;
  const { signal, tail, relay } = projectSignalRelay(motion);

  relay.play();

  assert.equal(signal.current, null);
  assert.equal(tail.current, null);
});
