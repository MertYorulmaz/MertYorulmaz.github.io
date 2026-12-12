import type { APIRoute } from 'astro';
import { getPublishedProjects, projectUrl } from '../lib/projects';

export const GET: APIRoute = async ({ site }) => {
  const urls = site ? ['/', ...(await getPublishedProjects()).map(({ id }) => projectUrl(id))] : [];
  const entries = urls.map((path) => `<url><loc>${new URL(path, site)}</loc></url>`).join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
