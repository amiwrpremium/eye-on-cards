import { describe, expect, mock, test } from 'bun:test';

import { createReplayChannel } from './replay-channel.ts';

describe('createReplayChannel', () => {
  test('replays the last value to a listener that arrives late', () => {
    const channel = createReplayChannel<string>();
    channel.announce('first');
    const late = mock();
    const stop = channel.watch(late);
    expect(late).toHaveBeenCalledWith('first');

    channel.announce('second');
    expect(late).toHaveBeenLastCalledWith('second');
    stop();
    channel.announce('third');
    expect(late).toHaveBeenCalledTimes(2);
  });

  test('tells current listeners straight away and nothing before', () => {
    const channel = createReplayChannel<number>();
    const listener = mock();
    channel.watch(listener);
    expect(listener).not.toHaveBeenCalled();
    channel.announce(0);
    expect(listener).toHaveBeenCalledWith(0);
  });
});
