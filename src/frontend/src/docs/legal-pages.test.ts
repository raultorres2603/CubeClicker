import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

/**
 * Pins the six committed static information/legal pages (spec AC-24).
 *
 * Every page lives in `src/frontend/public/` so Vite copies it into `dist/` and
 * Vercel/nginx serve it without the SPA rewrite. The tests read the committed
 * files directly: headings are pinned exactly, the internal link set is pinned
 * per page, and the help page must stay script-free and contain the pinned
 * unconfirmed-reward guidance and contact route.
 */
const CONTACT_URL = 'https://github.com/raultorres2603/CubeClicker/issues';

interface PageContract {
  file: string;
  h1: string;
  sections: string[];
  nav: string[];
}

const PAGES: PageContract[] = [
  {
    file: 'privacy.html',
    h1: 'Privacy',
    sections: [
      'What data we collect',
      'Account and session cookie',
      'Game statistics',
      'Advertising and consent data',
      'Third parties',
      'Retention',
      'Your rights',
      'Contact',
    ],
    nav: ['/about.html', '/how-to-play.html', '/cookies.html', '/terms.html', '/help.html'],
  },
  {
    file: 'cookies.html',
    h1: 'Cookies',
    sections: ['Session cookie', 'Advertising and consent cookies', 'How to manage cookies'],
    nav: ['/about.html', '/how-to-play.html', '/privacy.html', '/terms.html', '/help.html'],
  },
  {
    file: 'terms.html',
    h1: 'Terms of service',
    sections: [
      'General-audience service',
      'Accounts',
      'Virtual items have no cash value',
      'Optional ads',
      'Donations',
      'Acceptable use',
      'Changes',
      'Contact',
    ],
    nav: ['/about.html', '/how-to-play.html', '/privacy.html', '/cookies.html', '/help.html'],
  },
  {
    file: 'about.html',
    h1: 'About CubeClicker',
    sections: ['What CubeClicker is', 'Guest and account play', 'Free play'],
    nav: ['/how-to-play.html', '/privacy.html', '/cookies.html', '/terms.html', '/help.html'],
  },
  {
    file: 'how-to-play.html',
    h1: 'How to play',
    sections: ['Clicking', 'Cubes', 'Lootboxes and keys', 'Optional ads', 'Donation'],
    nav: ['/about.html', '/privacy.html', '/cookies.html', '/terms.html', '/help.html'],
  },
  {
    file: 'help.html',
    h1: 'Reward not confirmed — what to do',
    sections: ['Keep this tab open', 'What to include', 'Contact'],
    nav: ['/about.html', '/how-to-play.html', '/privacy.html', '/cookies.html', '/terms.html'],
  },
];

/** Reads one committed public page. */
function readPage(file: string): string {
  return readFileSync(new URL(`../../public/${file}`, import.meta.url), 'utf8');
}

/** Collapses source line wrapping so prose assertions compare whole sentences. */
function textOf(html: string): string {
  return html.replace(/\s+/g, ' ');
}

/** The text of the single `<h1>`; the pages contain no nested inline markup there. */
function h1Of(html: string): string {
  const match = /<h1>([^<]*)<\/h1>/.exec(html);
  return match === null ? '' : match[1];
}

/** The text of every `<h2>` in document order. */
function sectionsOf(html: string): string[] {
  return [...html.matchAll(/<h2>([^<]*)<\/h2>/g)].map((match) => match[1]);
}

/** The internal `href` targets inside the page's `<nav>`. */
function navLinksOf(html: string): string[] {
  const nav = /<nav[^>]*>([\s\S]*?)<\/nav>/.exec(html);
  if (nav === null) return [];
  return [...nav[1].matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
}

describe('committed legal and information pages', () => {
  it('exists with the exact required h1 and section headings', () => {
    const actual = PAGES.map((page) => {
      const html = readPage(page.file);
      return { file: page.file, h1: h1Of(html), sections: sectionsOf(html) };
    });

    expect(actual).toEqual(
      PAGES.map((page) => ({ file: page.file, h1: page.h1, sections: page.sections })),
    );
  });

  it('links the information pages together, including /help.html', () => {
    const actual = PAGES.map((page) => ({
      file: page.file,
      nav: navLinksOf(readPage(page.file)),
    }));

    expect(actual).toEqual(PAGES.map((page) => ({ file: page.file, nav: page.nav })));
  });

  it('keeps the privacy page contact route and third-party disclosures', () => {
    const html = readPage('privacy.html');
    const text = textOf(html);

    expect(html).toContain(`href="${CONTACT_URL}"`);
    expect(html).toContain('rel="noopener noreferrer"');
    expect(text).toContain('Google AdSense');
    expect(text).toContain('consent management platform (CMP)');
  });

  it('states that virtual items have no cash value on the terms page', () => {
    const text = textOf(readPage('terms.html'));

    expect(text).toContain('virtual, non-transferable and have no cash value');
  });

  it('pins the help page retry, keep-tab-open and what-to-include guidance', () => {
    const text = textOf(readPage('help.html'));

    expect(text).toContain('Keep this tab open while the game retries the claim automatically.');
    expect(text).toContain(
      'If the reward still does not appear, reload the page and sign in again; the pending claim is retried after you reconnect.',
    );
    expect(text).toContain('Your account email or username.');
    expect(text).toContain(
      'The approximate time you watched the ad, with the date, time and your time zone.',
    );
    expect(text).toContain(
      'Never include your password. CubeClicker staff will never ask for your password or session cookie.',
    );
  });

  it('keeps the help contact route distinct from any donation link', () => {
    const html = readPage('help.html');
    const text = textOf(html);

    expect(html).toContain(`href="${CONTACT_URL}"`);
    expect(text).toContain('It is not the donation page');
    expect(text).not.toContain('Support CubeClicker');
  });

  it('ships every page as script-free static HTML without PII-collecting forms', () => {
    const unsafe = PAGES.map((page) => {
      const html = readPage(page.file);
      return {
        file: page.file,
        scripts: /<script/i.test(html),
        forms: /<form/i.test(html),
        inlineHandlers: /\son[a-z]+\s*=/i.test(html),
        javascriptUrls: /javascript:/i.test(html),
        lang: /<html lang="en">/.test(html),
        charset: /<meta charset="utf-8" \/>/.test(html),
        title: /<title>[^<]+<\/title>/.test(html),
      };
    });

    expect(unsafe).toEqual(
      PAGES.map((page) => ({
        file: page.file,
        scripts: false,
        forms: false,
        inlineHandlers: false,
        javascriptUrls: false,
        lang: true,
        charset: true,
        title: true,
      })),
    );
  });
});
