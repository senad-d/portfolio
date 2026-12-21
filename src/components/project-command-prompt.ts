function hasProjectActivationModifiers(event: MouseEvent | KeyboardEvent) {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

function isPrimaryProjectClick(event: MouseEvent) {
  return (
    event.button === 0 &&
    !event.defaultPrevented &&
    !hasProjectActivationModifiers(event)
  );
}

function clearProjectPromptAnimations(animations: Animation[]) {
  for (const animation of animations) {
    animation.cancel();
  }
  animations.length = 0;
}

export function connectHeroProjectLightTrail(
  link: HTMLAnchorElement,
  motion: MediaQueryList,
) {
  const sweep = link.querySelector<HTMLElement>('.hero-project-sweep');
  const prompt = link.querySelector<HTMLElement>('.hero-project-prompt');
  const label = link.querySelector<HTMLElement>('.hero-project-label');
  const view = link.ownerDocument.defaultView;
  if (!sweep || !prompt || !label || !view) {
    return;
  }

  const animations: Animation[] = [];
  let pressedPointer: number | undefined;
  let releasedPointer: number | undefined;
  let enterPressed = false;

  const syncHeroProjectPress = () => {
    link.toggleAttribute(
      'data-project-pressed',
      pressedPointer !== undefined || enterPressed,
    );
  };

  const playHeroProjectLightTrail = () => {
    clearProjectPromptAnimations(animations);
    if (motion.matches || typeof link.animate !== 'function') {
      return;
    }

    const pressedInk = 'var(--hero-project-prompt-ink)';
    const ease =
      view
        .getComputedStyle(link)
        .getPropertyValue('--motion-ease-standard')
        .trim() || 'ease-out';
    const flow = 'cubic-bezier(.33, 0, .16, 1)';
    animations.push(
      sweep.animate(
        [
          { transform: 'translateX(-120%) skewX(-21deg)' },
          { transform: 'translateX(195%) skewX(-21deg)' },
        ],
        { duration: 465, easing: 'cubic-bezier(.37, 0, .48, 1)' },
      ),
      prompt.animate(
        [
          { transform: 'none', color: pressedInk, easing: ease },
          {
            offset: 0.18,
            transform: 'translateX(-.2em) scale(.95)',
            color: pressedInk,
            easing: ease,
          },
          {
            offset: 0.5,
            transform: 'translateX(.32em) scale(1.24)',
            color: pressedInk,
            easing: ease,
          },
          {
            offset: 0.78,
            transform: 'translateX(.1em) scale(1.08)',
            color: pressedInk,
            easing: ease,
          },
          { transform: 'none', color: 'var(--bg-950)' },
        ],
        { duration: 440 },
      ),
      label.animate(
        [
          { transform: 'none', easing: flow },
          { offset: 0.42, transform: 'translateX(.23em)', easing: flow },
          { transform: 'none' },
        ],
        { duration: 440 },
      ),
    );
  };

  const cancelHeroProjectPress = () => {
    if (pressedPointer !== undefined || releasedPointer !== undefined) {
      clearProjectPromptAnimations(animations);
    }
    pressedPointer = undefined;
    releasedPointer = undefined;
    enterPressed = false;
    syncHeroProjectPress();
  };

  link.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || !isPrimaryProjectClick(event)) {
      return;
    }
    pressedPointer = event.pointerId;
    releasedPointer = undefined;
    syncHeroProjectPress();
    playHeroProjectLightTrail();
  });

  view.addEventListener('pointerup', (event) => {
    if (event.pointerId !== pressedPointer) {
      return;
    }
    // Hit-test the release: touch's implicit pointer capture can target the link even outside it.
    const releaseTarget = link.ownerDocument.elementFromPoint(
      event.clientX,
      event.clientY,
    );
    if (!isPrimaryProjectClick(event) || !link.contains(releaseTarget)) {
      clearProjectPromptAnimations(animations);
    }
    releasedPointer = pressedPointer;
    pressedPointer = undefined;
    syncHeroProjectPress();
  });

  view.addEventListener('pointercancel', (event) => {
    if (event.pointerId === pressedPointer) {
      cancelHeroProjectPress();
    }
  });
  link.addEventListener('dragstart', cancelHeroProjectPress);
  link.addEventListener('contextmenu', cancelHeroProjectPress);
  link.addEventListener('blur', cancelHeroProjectPress);
  view.addEventListener('blur', cancelHeroProjectPress);

  link.addEventListener('keydown', (event) => {
    if (
      event.key === 'Enter' &&
      !event.defaultPrevented &&
      !hasProjectActivationModifiers(event)
    ) {
      enterPressed = true;
      syncHeroProjectPress();
    }
  });
  view.addEventListener('keyup', (event) => {
    if (event.key === 'Enter' && enterPressed) {
      enterPressed = false;
      syncHeroProjectPress();
    }
  });

  link.addEventListener('click', (event) => {
    // Some browsers deliver click as a MouseEvent without a pointer ID.
    const handledPress =
      event.detail > 0 &&
      releasedPointer !== undefined &&
      (event.pointerId === undefined || event.pointerId === releasedPointer);
    releasedPointer = undefined;
    if (isPrimaryProjectClick(event)) {
      if (!handledPress) {
        playHeroProjectLightTrail();
      }
    } else if (handledPress) {
      clearProjectPromptAnimations(animations);
    }
  });

  motion.addEventListener('change', () => {
    if (motion.matches) {
      clearProjectPromptAnimations(animations);
    }
  });
  view.addEventListener('pagehide', () => {
    cancelHeroProjectPress();
    clearProjectPromptAnimations(animations);
  });
}

export function createProjectSignalRelay(
  signal: HTMLElement,
  summary: HTMLElement,
  motion: MediaQueryList,
) {
  const tail = signal.querySelector<HTMLElement>('.project-signal-tail');
  const animations: Animation[] = [];
  const clear = () => clearProjectPromptAnimations(animations);

  const play = () => {
    clear();
    if (motion.matches || !tail || typeof signal.animate !== 'function') {
      return;
    }

    const origin = summary.getBoundingClientRect();
    const destination = signal.getBoundingClientRect();
    const distance =
      origin.top + (origin.height - destination.height) / 2 - destination.top;
    const duration = 690;
    const easing = 'cubic-bezier(.33, 0, .16, 1)';
    animations.push(
      signal.animate(
        [
          {
            transform: `translateY(${distance}px) scale(.45)`,
            opacity: 0,
            easing,
          },
          { offset: 0.12, opacity: 1 },
          { offset: 0.49, transform: 'scale(1.23)', opacity: 1, easing },
          { offset: 0.65, transform: 'scale(1)', opacity: 1, easing },
          { transform: 'scale(.75)', opacity: 0 },
        ],
        { duration },
      ),
      tail.animate(
        [
          {
            transform: 'translateX(-50%) scaleY(0)',
            opacity: 0,
            easing: 'ease-out',
          },
          {
            offset: 0.2,
            transform: 'translateX(-50%) scaleY(1.3)',
            opacity: 1,
            easing: 'ease-out',
          },
          {
            offset: 0.43,
            transform: 'translateX(-50%) scaleY(.65)',
            opacity: 1,
            easing: 'ease-out',
          },
          { offset: 0.58, transform: 'translateX(-50%) scaleY(0)', opacity: 0 },
          { transform: 'translateX(-50%) scaleY(0)', opacity: 0 },
        ],
        { duration },
      ),
    );
  };

  return { play, clear };
}
