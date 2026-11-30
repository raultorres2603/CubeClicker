import type { ReactElement } from 'react';

/**
 * The one outbound donation destination (spec AC-22).
 *
 * `VITE_SUPPORT_URL` is owner-supplied. `ads/config.ts` already resolves an invalid or
 * unset value to `null`, and this component re-validates defensively so no caller can
 * render `javascript:`, `http:`, protocol-relative or relative URLs. The link is a plain
 * anchor: no fetch, backend call, cookie, tracking parameter or payment handling, and it
 * is independent of whether ads are enabled.
 *
 * Exactly one `<a>` is rendered per mounted component; `Hud` and the free-lootbox panel
 * each render one in their own placement, which the spec counts as one link per component.
 */
export function SupportLink({
  supportUrl,
  className = 'free-lootbox-support',
}: {
  /** The config-resolved donation URL; `null`/`undefined` renders nothing. */
  supportUrl: string | null | undefined;
  /** Optional placement class; the default is the free-lootbox placement. */
  className?: string;
}): ReactElement | null {
  if (supportUrl === null || supportUrl === undefined) {
    return null;
  }
  const href = supportUrl.trim();
  if (href === '') {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(href);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.hostname.length === 0) {
    return null;
  }
  return (
    <a className={className} href={href} target="_blank" rel="noopener noreferrer">
      Support CubeClicker
    </a>
  );
}
