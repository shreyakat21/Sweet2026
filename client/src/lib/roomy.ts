import { useEffect, useState } from 'react';

/** True on tablets and up. Follows window resizes. */
export function useRoomy(): boolean {
  const [query] = useState(() => window.matchMedia('(min-width: 640px)'));
  const [roomy, setRoomy] = useState(query.matches);
  useEffect(() => {
    const update = () => setRoomy(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, [query]);
  return roomy;
}
