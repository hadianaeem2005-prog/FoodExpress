import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

export const ROLE_HOME_ROUTES = {
  customer: '/',
  restaurant: '/owner',
  rider: '/rider',
  admin: '/admin',
};

export const ROLE_LABELS = {
  customer: 'Customer',
  restaurant: 'Restaurant Owner',
  rider: 'Delivery Rider',
  admin: 'Administrator',
};

export function getHomeRouteForRole(role) {
  return ROLE_HOME_ROUTES[role] || '/login';
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
