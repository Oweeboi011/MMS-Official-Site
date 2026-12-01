import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SITE_ORIGIN } from '../lib/siteUrl';

const DESCRIPTION_MAX = 160;

// Tab title, meta description and canonical link for the page on screen; the previous values come back when it leaves.
export function useDocumentMeta(title: string, description: string) {
  const { pathname } = useLocation();
  useEffect(() => {
    const previousTitle = document.title;
    const meta = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = meta?.content ?? '';
    const canonical = document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'canonical', href: `${SITE_ORIGIN}${pathname}` }));
    document.title = `${title} | MMS`;
    if (meta) meta.content = description.slice(0, DESCRIPTION_MAX);
    return () => {
      document.title = previousTitle;
      if (meta) meta.content = previousDescription;
      canonical.remove();
    };
  }, [title, description, pathname]);
}
