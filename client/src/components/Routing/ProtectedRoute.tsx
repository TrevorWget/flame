import { useSelector } from 'react-redux';
import { Navigate, Outlet } from 'react-router-dom';

import { State } from '../../store/reducers';

export const ProtectedRoute = () => {
  const { isAuthenticated, sessionChecked } = useSelector(
    (state: State) => state.auth
  );

  if (isAuthenticated) {
    return <Outlet />;
  } else if (!sessionChecked) {
    return null;
  } else {
    return <Navigate to="/settings/app" />;
  }
};
