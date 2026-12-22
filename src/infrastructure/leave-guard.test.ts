import { describe, expect, mock, test } from 'bun:test';

import { watchForLeaving } from './leave-guard.ts';

function fakeTargets(): {
  document: EventTarget & { visibilityState: DocumentVisibilityState };
  window: EventTarget;
} {
  const visibility: { visibilityState: DocumentVisibilityState } = { visibilityState: 'visible' };
  return {
    document: Object.assign(new EventTarget(), visibility),
    window: new EventTarget(),
  };
}

describe('watchForLeaving', () => {
  test('fires when the page becomes hidden', () => {
    const targets = fakeTargets();
    const onLeave = mock();
    watchForLeaving(onLeave, targets);

    targets.document.dispatchEvent(new Event('visibilitychange'));
    expect(onLeave).not.toHaveBeenCalled();

    targets.document.visibilityState = 'hidden';
    targets.document.dispatchEvent(new Event('visibilitychange'));
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  test('fires straight away when the page is already hidden', () => {
    const targets = fakeTargets();
    targets.document.visibilityState = 'hidden';
    const onLeave = mock();
    watchForLeaving(onLeave, targets);
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  test.each(['blur', 'pagehide'])('fires on window %s', (type) => {
    const targets = fakeTargets();
    const onLeave = mock();
    watchForLeaving(onLeave, targets);
    targets.window.dispatchEvent(new Event(type));
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  test('stops listening when stopped', () => {
    const targets = fakeTargets();
    const onLeave = mock();
    const stop = watchForLeaving(onLeave, targets);
    stop();
    targets.document.visibilityState = 'hidden';
    targets.document.dispatchEvent(new Event('visibilitychange'));
    targets.window.dispatchEvent(new Event('blur'));
    targets.window.dispatchEvent(new Event('pagehide'));
    expect(onLeave).not.toHaveBeenCalled();
  });

  test('uses the real document and window by default', () => {
    const onLeave = mock();
    const stop = watchForLeaving(onLeave);
    dispatchEvent(new Event('blur'));
    stop();
    dispatchEvent(new Event('blur'));
    expect(onLeave).toHaveBeenCalledTimes(1);
  });
});
