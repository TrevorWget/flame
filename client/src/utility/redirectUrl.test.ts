import { afterEach, describe, expect, it, vi } from 'vitest';

import { redirectUrl } from './redirectUrl';

describe('redirectUrl', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not navigate when the URL is blocked or empty', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);

    redirectUrl('javascript:alert(1)', false);
    redirectUrl('   ', false);
    redirectUrl('obsidian://open', false);

    expect(open).not.toHaveBeenCalled();
  });

  it('opens an allowed URL in a new window', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);

    redirectUrl('https://example.com/a', false);
    redirectUrl('nas.local:5000', false, 'obsidian');

    expect(open).toHaveBeenNthCalledWith(1, 'https://example.com/a');
    expect(open).toHaveBeenNthCalledWith(2, 'http://nas.local:5000');
  });

  it('follows an extra scheme only when settings allow it', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);

    redirectUrl('obsidian://open?vault=notes', false);
    expect(open).not.toHaveBeenCalled();

    redirectUrl('obsidian://open?vault=notes', false, 'obsidian');
    expect(open).toHaveBeenCalledWith('obsidian://open?vault=notes');
  });

});
