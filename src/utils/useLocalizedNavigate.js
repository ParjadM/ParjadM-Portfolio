import { useLocation, useNavigate } from 'react-router-dom';
import { getLocaleFromPath, localizePath } from './i18nRouting.js';

export function useLocalizedNavigate() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return destination => navigate(typeof destination === 'number'
    ? destination
    : localizePath(destination, getLocaleFromPath(pathname)));
}
