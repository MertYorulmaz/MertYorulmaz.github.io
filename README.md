# Mert Yorulmaz — Portfolio

Static Astro and TypeScript site. The first case study covers Devotia 3D’s Stylized Sky & Weather for Unreal Engine.

## Run locally

Use Node.js 24 and npm. Run these commands in this directory.

```powershell
$env:ASTRO_TELEMETRY_DISABLED = '1'
npm ci
npm run check
npm run build
npm run preview -- --port 4731
```

Open `http://127.0.0.1:4731/`. Use `npm run dev` for editing. The local and branch-preview builds disable indexing. A `main` build in Cloudflare Workers Builds requires `SITE_URL` to be the approved HTTPS origin. The origin supplies the canonical links, sitemap and absolute Open Graph image URLs. The CDN serves `dist/` with a custom 404.

## Update a case study

1. Copy `src/content/projects/stylized-sky-weather.yaml` to `src/content/projects/<project-slug>.yaml`. The filename sets the route. Start with `draft: true`. Use `order` to set the display order.
2. Place approved captures in `src/assets/<project-slug>/`. Keep an editorial selection and write alt text for each frame. The site emits responsive AVIF images from the source captures. The home page, case studies and sitemap use the same project collection.
3. Set the platform, role, release label, case sections and verified links. Add a 1200 × 630 social image in `public/social/` and set `socialImage`. To render one matching the site's layout, use an optimized WebP capture with `npm run social -- <slug> "Project title" "Short label" path/to/capture.webp`.
4. Test the production build with the case enabled in a local branch. After the case and its media are approved, set `draft: false` in the release change.

The English and Turkish public CV PDFs are in `public/cv/`. Keep their editable masters in the CV working folder and regenerate both the public copies and the application versions when career details change.

Instrument Sans and Instrument Serif are self-hosted. Their SIL Open Font License files are included in `public/licenses/`.

## Browser checks

Start the local production preview first. Use the installed Chrome browser for these checks.

```powershell
$env:PORTFOLIO_BROWSER_CHANNEL = 'chrome'
$env:PORTFOLIO_PREVIEW = 'http://127.0.0.1:4731'
$env:PORTFOLIO_SCREENSHOTS = '../phase-05/screenshots'
npm run test:browser
```

You can also run `npx playwright install chromium` and omit `PORTFOLIO_BROWSER_CHANNEL`. Omit `PORTFOLIO_SCREENSHOTS` to check without writing captures. The script exercises navigation, keyboard focus, responsive sizing, axe rules, PDFs, and the HTTP 404 response. `npm run social` renders the current social images and favicon with the same browser setup.

Configure production through Cloudflare Workers Builds and the separate site repository. Use `wrangler deploy --dry-run` for a local build check. Deployment commands require first-publication approval.
