/**
 * Per-route <title>, description and robots for the SPA. The static defaults in index.html are what
 * crawlers see first; Google renders JavaScript, so these refine titles per page.
 */
import { useEffect } from 'react';

const SITE = 'Wasted or Florida?';
export const DEFAULT_DESCRIPTION =
  'A daily 60-second trivia game: is each headline real Florida news or an event from a Grand Theft Auto (GTA) game? Unofficial fan-made game.';

function setMeta(name: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.name = name;
    document.head.appendChild(el);
  }
  el.content = content;
}

export function usePageMeta({ title, description = DEFAULT_DESCRIPTION, noindex = false }: { title?: string; description?: string; noindex?: boolean }) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE}` : `${SITE} Real Florida news or GTA?`;
    setMeta('description', description);
    setMeta('robots', noindex ? 'noindex, nofollow' : 'index, follow');
  }, [title, description, noindex]);
}
