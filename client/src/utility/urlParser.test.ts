import { describe, expect, it } from 'vitest';

import { urlParser } from './urlParser';

describe('urlParser', () => {
  it('shows a web host without the scheme and keeps the link target', () => {
    expect(urlParser('https://www.example.com/path/')).toEqual([
      'example.com/path',
      'https://www.example.com/path/',
    ]);
    expect(urlParser('nas.local:5000/admin')).toEqual([
      'nas.local:5000/admin',
      'http://nas.local:5000/admin',
    ]);
  });

  it('labels a Steam link instead of printing the target', () => {
    expect(urlParser('steam://rungameid/570')).toEqual([
      'Run Steam App',
      'steam://rungameid/570',
    ]);
  });

  it('does not produce a link for script, data or unknown schemes', () => {
    for (const raw of [
      'javascript:alert(1)',
      'java\tscript:alert(1)',
      'data:text/html,hi',
      'obsidian://open?vault=notes',
    ]) {
      const [display, href] = urlParser(raw);

      expect(href, raw).toBeUndefined();
      expect(display, raw).toBe(raw);
    }
  });

  it('allows an extra scheme from settings and still blocks script schemes', () => {
    expect(urlParser('obsidian://open?vault=notes', 'obsidian')).toEqual([
      'obsidian://open?vault=notes',
      'obsidian://open?vault=notes',
    ]);
    expect(
      urlParser('javascript:alert(1)', 'javascript, obsidian')[1]
    ).toBeUndefined();
  });
});
