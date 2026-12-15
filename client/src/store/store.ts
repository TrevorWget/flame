import { createStore, applyMiddleware, compose } from 'redux';
import thunk from 'redux-thunk';
import { reducers } from './reducers';

// redux-devtools-extension is deprecated. The browser extension still exposes
// the same composer on window, and createStore uses Redux's compose without it.
const devtoolsCompose =
  typeof window !== 'undefined'
    ? (
        window as Window & {
          __REDUX_DEVTOOLS_EXTENSION_COMPOSE__?: typeof compose;
        }
      ).__REDUX_DEVTOOLS_EXTENSION_COMPOSE__
    : undefined;

export const store = createStore(
  reducers,
  {},
  (devtoolsCompose || compose)(applyMiddleware(thunk))
);
