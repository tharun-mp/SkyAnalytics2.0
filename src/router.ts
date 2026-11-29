import { useEffect, useState } from 'react';

export type Route =
  | 'overview'
  | 'airlines'
  | 'delays'
  | 'airports'
  | 'status'
  | 'explorer'
  | 'prediction'
  | 'pipeline';

const ROUTES: Route[] = [
  'overview',
  'airlines',
  'delays',
  'airports',
  'status',
  'explorer',
  'prediction',
  'pipeline',
];

function parseHash(): Route {
  const h = window.location.hash
    .replace(/^#\/?/, '')
    .replace(/\/+$/, '')
    .toLowerCase();
  return (ROUTES.includes(h as Route) ? h : 'overview') as Route;
}

export function useRouter() {
  const [route, setRoute] = useState<Route>(parseHash);

  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = (r: Route) => {
    window.location.hash = `/${r}`;
  };

  return { route, navigate };
}

export { ROUTES };
