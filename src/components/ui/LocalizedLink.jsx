import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getLocaleFromPath, localizePath } from '../../utils/i18nRouting.js';

export function LocalizedLink({ to, children, ...props }) {
  const { pathname } = useLocation();
  const href = localizePath(to, getLocaleFromPath(pathname));

  return (
    // viewTransition enables the browser View Transitions API cross-fade on
    // supporting browsers (progressive enhancement, no-op elsewhere).
    <Link to={href} viewTransition {...props}>
      {children}
    </Link>
  );
}
