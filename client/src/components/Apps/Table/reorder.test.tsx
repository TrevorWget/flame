import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import axios from 'axios';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { App, Bookmark, Category } from '../../../interfaces';
import { ActionType } from '../../../store/action-types';
import { store } from '../../../store/store';
import { configTemplate } from '../../../utility';
import { AppsTable as LegacyAppsTable } from '../AppTable/AppTable';
import { Apps } from '../Apps';
import { Bookmarks } from '../../Bookmarks/Bookmarks';

vi.mock('axios');

const put = vi.mocked(axios.put);

const model = { createdAt: new Date(), updatedAt: new Date() };

const app = (id: number, categoryId: number): App => ({
  ...model,
  id,
  name: `App ${id}`,
  url: `http://app${id}.local`,
  categoryId,
  icon: '',
  isPublic: true,
  description: '',
  statusCheck: true,
  statusUrl: null,
  orderId: id,
  isPinned: false,
});

const bookmark = (id: number, categoryId: number): Bookmark => ({
  ...model,
  id,
  name: `Bookmark ${id}`,
  url: `http://bookmark${id}.local`,
  categoryId,
  icon: '',
  isPublic: true,
  orderId: id,
});

const category = (
  id: number,
  type: string,
  items: (App | Bookmark)[]
): Category => ({
  ...model,
  id,
  name: `Category ${id}`,
  type,
  isPublic: true,
  isPinned: false,
  orderId: id,
  apps: type === 'apps' ? (items as App[]) : [],
  bookmarks: type === 'bookmarks' ? (items as Bookmark[]) : [],
});

const rect = (top: number, height = 48) =>
  ({
    x: 0,
    y: top,
    left: 0,
    top,
    width: 600,
    height,
    right: 600,
    bottom: top + height,
    toJSON: () => ({}),
  }) as DOMRect;

// jsdom has no layout. Stack body rows so keyboard and pointer drags have a
// direction to move in.
const fakeLayout = function (this: Element): DOMRect {
  if (this.tagName === 'TR' && this.parentElement?.tagName === 'TBODY') {
    const index = Array.from(this.parentElement.children).indexOf(this);
    return rect(Math.max(index, 0) * 48);
  }

  return rect(0, 1);
};

const tick = () => act(() => new Promise((resolve) => setTimeout(resolve, 10)));

const press = async (code: string, target: Element) => {
  fireEvent.keyDown(target, { code, key: code === 'Space' ? ' ' : code });
  await tick();
};

const setup = (useOrdering = 'orderId') => {
  store.dispatch({
    type: ActionType.getConfig,
    payload: { ...configTemplate, useOrdering },
  });
  store.dispatch({
    type: ActionType.getCategoriesSuccess,
    payload: [
      category(1, 'apps', [app(1, 1), app(2, 1), app(3, 1)]),
      category(2, 'apps', [app(4, 2)]),
      category(3, 'bookmarks', [
        bookmark(5, 3),
        bookmark(6, 3),
        bookmark(7, 3),
      ]),
      category(4, 'bookmarks', [bookmark(8, 4)]),
    ],
  });
  store.dispatch({
    type: ActionType.login,
    payload: {
      isAuthenticated: true,
      expiresAt: Date.now() + 60_000,
      method: 'password',
      user: null,
      logoutUrl: null,
    },
  });
};

const renderPage = (page: JSX.Element) =>
  render(
    <Provider store={store}>
      <MemoryRouter>{page}</MemoryRouter>
    </Provider>
  );

const names = () =>
  within(screen.getByRole('table'))
    .getAllByRole('button')
    .map((row) => row.querySelector('td')?.textContent);

const rowNamed = (name: string) =>
  within(screen.getByRole('table')).getByRole('button', {
    name: new RegExp(`^${name}\\b`),
  });

const dragByKeyboard = async (name: string, key: 'ArrowDown' | 'ArrowUp') => {
  const row = rowNamed(name);
  row.focus();
  await press('Space', row);
  await press(key, row);
  await press('Space', row);
};

const notifications = () => store.getState().notification.notifications;

beforeEach(() => {
  put.mockReset();
  put.mockResolvedValue({ data: { success: true, data: {} } });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    fakeLayout
  );
});

afterEach(async () => {
  vi.restoreAllMocks();
  // dnd-kit swallows the click that ends a drag, and removes that listener
  // on a short timer. Let it finish so the next test can click.
  await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
});

describe('app and bookmark tables', () => {
  it('reorders app categories from the keyboard and keeps that order', async () => {
    setup();
    renderPage(<Apps searching={false} />);
    fireEvent.click(screen.getByText('Edit Categories'));
    await tick();

    expect(
      screen.getByText(
        'You can drag and drop single rows to reorder categories'
      )
    ).toBeInTheDocument();

    const row = rowNamed('Category 1');
    expect(row.querySelector('[tabindex="0"]')).not.toBeNull();
    row.focus();
    await press('Space', row);
    expect(row.querySelector('[tabindex="0"]')).toBeNull();
    await press('ArrowDown', row);
    await press('Space', row);

    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith(
      '/api/categories/0/reorder',
      {
        categories: [
          { id: 2, orderId: 1 },
          { id: 1, orderId: 2 },
        ],
      },
      { headers: { 'X-Flame-CSRF': '1' } }
    );
    expect(names()).toEqual(['Category 2', 'Category 1']);
    expect(store.getState().apps.categories.map(({ id }) => id)).toEqual([
      2, 1,
    ]);

    cleanup();
    renderPage(<Apps searching={false} />);
    fireEvent.click(screen.getByText('Edit Categories'));

    expect(names()).toEqual(['Category 2', 'Category 1']);
  });

  it('reorders apps inside a category and saves that order', async () => {
    setup();
    renderPage(<Apps searching={false} />);
    fireEvent.click(screen.getByRole('heading', { name: 'Category 1' }));
    await tick();

    expect(screen.getByText(/Editing apps from/)).toBeInTheDocument();
    await dragByKeyboard('App 1', 'ArrowDown');

    expect(put).toHaveBeenCalledWith(
      '/api/apps/0/reorder',
      {
        apps: [
          { id: 2, orderId: 1 },
          { id: 1, orderId: 2 },
          { id: 3, orderId: 3 },
        ],
      },
      { headers: { 'X-Flame-CSRF': '1' } }
    );
    expect(names()).toEqual(['App 2', 'App 1', 'App 3']);
    expect(
      store
        .getState()
        .apps.categories.find((item) => item.id === 1)
        ?.apps.map(({ id }) => id)
    ).toEqual([2, 1, 3]);

    cleanup();
    renderPage(<Apps searching={false} />);
    fireEvent.click(screen.getByRole('heading', { name: 'Category 1' }));

    expect(names()).toEqual(['App 2', 'App 1', 'App 3']);
  });

  it('does not save an app reorder while sorting is not custom order', async () => {
    setup('name');
    renderPage(<Apps searching={false} />);
    fireEvent.click(screen.getByRole('heading', { name: 'Category 1' }));
    await tick();

    const before = notifications().length;
    await dragByKeyboard('App 1', 'ArrowDown');

    expect(put).not.toHaveBeenCalled();
    expect(names()).toEqual(['App 1', 'App 2', 'App 3']);
    expect(notifications().slice(before)).toEqual([
      expect.objectContaining({
        title: 'Error',
        message: 'Custom order is disabled',
      }),
    ]);
  });

  it('leaves category order unchanged when custom order is off', async () => {
    setup('createdAt');
    renderPage(<Apps searching={false} />);
    fireEvent.click(screen.getByText('Edit Categories'));
    await tick();

    expect(screen.getByText(/Custom order is disabled/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'settings' })).toHaveAttribute(
      'href',
      '/settings/general'
    );

    const before = notifications().length;
    await dragByKeyboard('Category 1', 'ArrowDown');

    expect(put).not.toHaveBeenCalled();
    expect(names()).toEqual(['Category 1', 'Category 2']);
    expect(notifications()).toHaveLength(before + 1);
    expect(notifications().at(-1)?.message).toBe('Custom order is disabled');
  });

  it('does not save when a category drag is cancelled', async () => {
    setup();
    renderPage(<Apps searching={false} />);
    fireEvent.click(screen.getByText('Edit Categories'));
    await tick();

    const before = notifications().length;
    const row = rowNamed('Category 1');
    row.focus();
    await press('Space', row);
    await press('ArrowDown', row);
    await press('Escape', row);

    expect(put).not.toHaveBeenCalled();
    expect(names()).toEqual(['Category 1', 'Category 2']);
    expect(notifications()).toHaveLength(before);
  });

  it('does not reorder when a row is clicked without being dragged', async () => {
    setup();
    renderPage(<Apps searching={false} />);
    fireEvent.click(screen.getByText('Edit Categories'));
    await tick();

    fireEvent.click(rowNamed('Category 1'));
    await tick();

    expect(put).not.toHaveBeenCalled();
    expect(names()).toEqual(['Category 1', 'Category 2']);
  });

  it('reorders app categories with the pointer', async () => {
    setup();
    renderPage(<Apps searching={false} />);
    fireEvent.click(screen.getByText('Edit Categories'));
    await tick();

    const row = rowNamed('Category 1');
    fireEvent.mouseDown(row, { button: 0, clientX: 30, clientY: 24 });
    fireEvent.mouseMove(document, { button: 0, clientX: 30, clientY: 40 });
    fireEvent.mouseMove(document, { button: 0, clientX: 30, clientY: 94 });
    fireEvent.mouseUp(document, { button: 0, clientX: 30, clientY: 94 });
    await tick();

    expect(put).toHaveBeenCalledWith(
      '/api/categories/0/reorder',
      {
        categories: [
          { id: 2, orderId: 1 },
          { id: 1, orderId: 2 },
        ],
      },
      expect.anything()
    );
    expect(names()).toEqual(['Category 2', 'Category 1']);
  });

  it('reorders bookmark categories and bookmarks', async () => {
    setup();
    renderPage(<Bookmarks searching={false} />);
    fireEvent.click(screen.getByText('Edit Categories'));
    await tick();

    await dragByKeyboard('Category 4', 'ArrowUp');

    expect(put).toHaveBeenCalledWith(
      '/api/categories/0/reorder',
      {
        categories: [
          { id: 4, orderId: 1 },
          { id: 3, orderId: 2 },
        ],
      },
      expect.anything()
    );
    expect(names()).toEqual(['Category 4', 'Category 3']);

    cleanup();
    setup();
    renderPage(<Bookmarks searching={false} />);
    fireEvent.click(screen.getByRole('heading', { name: 'Category 3' }));
    await tick();

    expect(screen.getByText(/Editing bookmarks from/)).toBeInTheDocument();
    await dragByKeyboard('Bookmark 5', 'ArrowDown');

    expect(put).toHaveBeenCalledWith(
      '/api/bookmarks/0/reorder',
      {
        bookmarks: [
          { id: 6, orderId: 1 },
          { id: 5, orderId: 2 },
          { id: 7, orderId: 3 },
        ],
      },
      expect.anything()
    );
    expect(names()).toEqual(['Bookmark 6', 'Bookmark 5', 'Bookmark 7']);
    expect(
      store
        .getState()
        .bookmarks.categories.find((item) => item.id === 3)
        ?.bookmarks.map(({ id }) => id)
    ).toEqual([6, 5, 7]);
  });

  it('reorders apps from the legacy app table', async () => {
    setup();
    store.dispatch({
      type: ActionType.setEditCategory,
      payload: store.getState().apps.categories[0],
    });
    renderPage(<LegacyAppsTable openFormForUpdating={() => undefined} />);
    await tick();

    await dragByKeyboard('App 1', 'ArrowDown');

    expect(put).toHaveBeenCalledWith(
      '/api/apps/0/reorder',
      {
        apps: [
          { id: 2, orderId: 1 },
          { id: 1, orderId: 2 },
          { id: 3, orderId: 3 },
        ],
      },
      expect.anything()
    );
    expect(names()).toEqual(['App 2', 'App 1', 'App 3']);
  });
});
