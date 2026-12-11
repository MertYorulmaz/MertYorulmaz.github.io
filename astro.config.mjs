import { defineConfig } from 'astro/config';

const branch = process.env.WORKERS_CI_BRANCH;
const isBranchPreview = branch && branch !== 'main';
const configuredOrigin = isBranchPreview ? undefined : process.env.SITE_URL?.trim();
const site = configuredOrigin ? new URL(configuredOrigin) : undefined;

if (site && (site.protocol !== 'https:' || site.pathname !== '/' || site.search || site.hash || site.username || site.password)) {
  throw new Error('SITE_URL must be the approved HTTPS origin, without a path, query, or credentials.');
}

if (branch === 'main' && !site) {
  throw new Error('Set SITE_URL to the approved public HTTPS origin before running the production build.');
}

export default defineConfig({
  output: 'static',
  site: site?.origin,
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
});
