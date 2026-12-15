import { beforeEach, describe, expect, it } from 'vitest';

import { store } from '../store/store';
import { ActionType } from '../store/action-types';
import { Config } from '../interfaces';
import { configTemplate } from './templateObjects/configTemplate';
import { searchParser } from './searchParser';

const useConfig = (overrides: Partial<Config> = {}) => {
  store.dispatch({
    type: ActionType.getAdminConfig,
    payload: { ...configTemplate, ...overrides },
  });
  store.dispatch({
    type: ActionType.fetchQueries,
    payload: [
      {
        name: 'Kagi',
        prefix: 'kg',
        template: 'https://kagi.com/search?q=',
      },
    ],
  });
};

describe('searchParser', () => {
  beforeEach(() => {
    useConfig();
  });

  it('uses the primary provider, and local search, when there is no prefix', () => {
    const result = searchParser('sonarr');

    expect(result.isLocal).toBe(true);
    expect(result.isURL).toBe(false);
    expect(result.sameTab).toBe(false);
    expect(result.encodedURL).toBe('sonarr');
    expect(result.primarySearch).toMatchObject({ prefix: 'l', template: '#' });
    expect(result.secondarySearch).toMatchObject({
      prefix: 'd',
      template: 'https://duckduckgo.com/?q=',
    });
    expect(result.rawQuery).toBe('sonarr');
  });

  it('resolves a prefix and encodes the remainder for the provider template', () => {
    useConfig({ searchSameTab: true });

    const result = searchParser('/g a b/c');

    expect(result.isLocal).toBe(false);
    expect(result.isURL).toBe(false);
    expect(result.sameTab).toBe(true);
    expect(result.encodedURL).toBe('a%20b%2Fc');
    expect(result.primarySearch).toMatchObject({
      prefix: 'g',
      template: 'https://www.google.com/search?q=',
    });
  });

  it('resolves a custom provider and keeps a built-in prefix when both match', () => {
    store.dispatch({
      type: ActionType.fetchQueries,
      payload: [
        {
          name: 'Kagi',
          prefix: 'kg',
          template: 'https://kagi.com/search?q=',
        },
        {
          name: 'Not Google',
          prefix: 'g',
          template: 'https://not-google.example/?q=',
        },
      ],
    });

    const custom = searchParser('/kg flame');

    expect(custom.primarySearch).toMatchObject({
      name: 'Kagi',
      prefix: 'kg',
      template: 'https://kagi.com/search?q=',
    });
    expect(custom.encodedURL).toBe('flame');

    const builtin = searchParser('/g flame');
    expect(builtin.primarySearch).toMatchObject({
      name: 'Google',
      prefix: 'g',
      template: 'https://www.google.com/search?q=',
    });
  });

  it('marks addresses as URLs even when the primary provider is local search', () => {
    const site = searchParser('https://example.com/path');
    const ip = searchParser('192.0.2.10');

    expect(site.isURL).toBe(true);
    expect(site.isLocal).toBe(true);
    expect(ip.isURL).toBe(true);
    expect(ip.encodedURL).toBe('192.0.2.10');
  });

  it('leaves the providers empty when the prefix is not known', () => {
    const result = searchParser('/zz flame');

    expect(result.primarySearch.prefix).toBe('');
    expect(result.secondarySearch.prefix).toBe('');
    expect(result.encodedURL).toBe('');
    expect(result.isLocal).toBe(false);
    expect(result.rawQuery).toBe('/zz flame');
  });
});
