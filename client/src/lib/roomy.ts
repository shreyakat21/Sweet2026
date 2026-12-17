import { useEffect, useState } from 'react';

/** True on tablets and up, but not phones held sideways. Follows window resizes. */
export function useRoomy(): boolean {
  const [query] = useState(() => window.matchMedia('(min-width: 640px) and (min-height: 501px)'));
  const [roomy, setRoomy] = useState(query.matches);
  useEffect(() => {
    const update = () => setRoomy(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, [query]);
  return roomy;
}
