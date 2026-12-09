# Stardust Discovery and Installation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve Stardust's search-engine discoverability and provide a clear, installable PWA experience across supported desktop and mobile browsers.

**Architecture:** Preserve the existing GitHub Pages app at the root URL. Add a dedicated public install guide, metadata and structured data to the existing homepage, and keep the existing manifest and service worker as the PWA foundation.

**Tech Stack:** Static HTML, JSON-LD, XML, robots.txt, Node.js built-in test runner, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-09-stardust-discovery-design.md`

## Global Constraints
- Canonical base URL: `https://time-and-spacement.github.io/Stardust/`.
- Keep the existing app route and all user-data/authentication code unchanged.
- Do not add analytics or advertising trackers.
- Do not link to an APK until a signed release artifact is verified.

## Review Focus
- GitHub Pages project-path handling — all internal links and sitemap URLs must retain `/Stardust/`.
- Unsupported browser install prompts — manual instructions remain visible.
- iOS installation — guide users through Safari's Share menu.
- Service-worker registration failure — app startup must continue normally.
- Cached old assets — bump the cache key and include the new guide.

---

### Task 1: Automated discovery tests

**Files:**
- Create: `tests/site-discovery.test.mjs`
- Create: `.github/workflows/site-discovery.yml`

- [ ] Add tests for homepage metadata, install page, service worker registration, robots.txt and sitemap.xml.
- [ ] Run `node --test tests/site-discovery.test.mjs`; expected: failures because the required discovery assets are not implemented yet.
- [ ] Add a GitHub Actions workflow running the same command on pushes and pull requests.

### Task 2: Public install guide

**Files:**
- Create: `install.html`

- [ ] Build an accessible responsive page with an install CTA, an open-app CTA, and browser-specific Android, iOS and desktop instructions.
- [ ] Handle `beforeinstallprompt` when available; leave manual instructions available otherwise.
- [ ] Register the existing service worker from this page without blocking navigation.

### Task 3: Homepage SEO and PWA wiring

**Files:**
- Modify: `index.html`
- Modify: `sw.js`

- [ ] Add accurate title, description, canonical URL, Open Graph metadata and JSON-LD.
- [ ] Add a visible link to the installation guide.
- [ ] Register `./sw.js` after page load and catch failures.
- [ ] Bump the service-worker cache key and precache `./install.html`.

### Task 4: Search engine discovery files

**Files:**
- Create: `robots.txt`
- Create: `sitemap.xml`

- [ ] Allow normal crawling and point robots.txt to the sitemap.
- [ ] Include only the canonical homepage and public installation guide in the sitemap.

### Task 5: Verification and release handoff

- [ ] Run the Node tests and inspect the GitHub Actions result.
- [ ] Review the complete branch diff for accidental app behavior changes.
- [ ] Open a draft PR; do not merge or publish to the live site without owner review.
- [ ] Provide the owner with the exact steps for Search Console and Bing Webmaster Tools verification.
