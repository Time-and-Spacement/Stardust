# Stardust discovery and installation design

## Intent
Make Stardust easier to discover through search engines and make its existing web app installable from the public GitHub Pages site on supported desktop and mobile browsers, without requiring Google Play.

## Goals
- Give the homepage accurate Russian-language search metadata and canonical URL.
- Publish a small, public installation guide at `install.html`.
- Make the install guide explain browser-specific installation paths and offer an install prompt where supported.
- Register the existing service worker safely and cache the installation guide.
- Publish `robots.txt` and an XML sitemap containing only canonical public pages.
- Add automated checks for these assets.

## Non-goals
- Do not change app data, authentication, Supabase behavior, or user accounts.
- Do not publish an unsigned or unverified APK.
- Do not claim first-place search ranking or guaranteed indexing.
- Do not add analytics, advertising pixels, or third-party tracking.
- Do not change Google Play settings or publish the app.

## Approaches considered
1. Keep the existing app as the homepage and add SEO metadata plus a separate installation guide. Lowest risk; preserves existing routes and user data.
2. Replace the homepage with a marketing landing page and move the app to a subpath. Better marketing structure but high routing and regression risk.
3. Build a separate domain and marketing site. Adds cost and domain management.

## Chosen approach
Approach 1. Keep the existing GitHub Pages URL and app entry point, add a crawlable installation guide, and use the existing PWA manifest and service worker. This preserves current users' bookmarks and the working app.

## Constraints
- Canonical base URL: `https://time-and-spacement.github.io/Stardust/`.
- Existing app remains at `/`.
- No paid hosting or domain required.
- PWA installation UI must degrade gracefully when the browser does not expose an install prompt.
- Separate Android APK distribution remains a later task and requires a safely managed signing key.
- All claims on the public page must match current app behavior.

## Acceptance criteria
- Homepage has title, description, canonical URL, Open Graph metadata and SoftwareApplication structured data.
- Installation guide works on mobile and desktop, includes Android, iOS and desktop instructions, and does not promise identical native behavior on every browser.
- Service worker registration fails harmlessly without blocking app startup.
- Sitemap is valid and uses absolute GitHub Pages URLs; homepage has an index/follow robots directive.
- Node built-in tests cover the SEO, PWA, robots and sitemap requirements.
