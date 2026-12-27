// Los tags propios de todos (`GET /api/tag-propio/todos`), una sola vez por visita: las ligas y el muro de Tu cuenta piden la misma copia
import { createContext, useEffect, useState } from 'react';

const TAGS = { d: null, p: null };
export const TagsCtx = createContext({});
/** `{ clave: [dirección, color] }`. Mientras no llega, `{}`: los nombres van en letra normal */
export function useTags() {
  const [, setN] = useState(0);
  useEffect(() => {
    let vivo = true;
    if (!TAGS.p) {
      TAGS.p = fetch('/api/tag-propio/todos', { headers: { accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { TAGS.d = (j && j.ok && j.tags) || {}; })
        .catch(() => { TAGS.d = {}; });
    }
    TAGS.p.then(() => { if (vivo) setN((n) => n + 1); });
    return () => { vivo = false; };
  }, []);
  return TAGS.d || {};
}
