import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { store } from '../../store/store';
import { ActionType } from '../../store/action-types';
import { ProtectedRoute } from './ProtectedRoute';

const renderGate = () =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/settings/general']}>
        <Routes>
          <Route path="/settings/app" element={<h1>Sign in</h1>} />
          <Route element={<ProtectedRoute />}>
            <Route
              path="/settings/general"
              element={<h1>General settings</h1>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>
  );

describe('ProtectedRoute', () => {
  it('waits for the session check, then redirects or shows the page', () => {
    const pending = renderGate();

    expect(store.getState().auth.sessionChecked).toBe(false);
    expect(pending.container).toBeEmptyDOMElement();
    pending.unmount();

    act(() => {
      store.dispatch({ type: ActionType.authError });
    });

    const signedOut = renderGate();
    expect(
      screen.getByRole('heading', { name: 'Sign in' })
    ).toBeInTheDocument();
    signedOut.unmount();

    act(() => {
      store.dispatch({
        type: ActionType.autoLogin,
        payload: {
          isAuthenticated: true,
          expiresAt: Date.now() + 60_000,
          method: 'password',
          user: null,
          logoutUrl: null,
        },
      });
    });

    renderGate();
    expect(
      screen.getByRole('heading', { name: 'General settings' })
    ).toBeInTheDocument();
  });
});
