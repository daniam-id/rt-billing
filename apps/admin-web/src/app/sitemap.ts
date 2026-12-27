import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return process.env.PUBLIC_INDEX_ENABLED === 'true' ? [{ url: `${process.env.NEXT_PUBLIC_SITE_URL}/` }] : [];
}
