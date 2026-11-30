/** @vitest-environment jsdom */
import { cleanup, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';

import { SupportLink } from './SupportLink';

afterEach(() => {
  cleanup();
});

/**
 * SupportLink integration tests (AC-22): the component re-validates the config-resolved
 * URL, renders one safe external anchor, and never turns an unsafe or empty value into a
 * link. The HUD/panel "one per component" usage is asserted here through the single-anchor
 * count for every mount.
 */

describe('SupportLink (AC-22)', () => {
  it('renders one external anchor with the pinned text and rel', () => {
    const html = renderToStaticMarkup(
      <SupportLink supportUrl="https://ko-fi.com/cubeclicker" />,
    );

    expect(html).toBe(
      '<a class="free-lootbox-support" href="https://ko-fi.com/cubeclicker" target="_blank" rel="noopener noreferrer">Support CubeClicker</a>',
    );
  });

  it('renders exactly one link per mounted component', () => {
    const { container } = render(
      <SupportLink supportUrl="https://github.com/sponsors/raultorres2603" />,
    );

    const links = container.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0]!.textContent).toBe('Support CubeClicker');
    expect(links[0]!.getAttribute('href')).toBe(
      'https://github.com/sponsors/raultorres2603',
    );
    expect(links[0]!.getAttribute('target')).toBe('_blank');
    expect(links[0]!.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('uses the injected placement class', () => {
    const { container } = render(
      <SupportLink supportUrl="https://ko-fi.com/cubeclicker" className="hud-support" />,
    );

    expect(container.querySelector('a')?.className).toBe('hud-support');
  });

  it('renders nothing when the URL is unset, empty or whitespace', () => {
    for (const supportUrl of [null, undefined, '', '   ']) {
      const { container, unmount } = render(<SupportLink supportUrl={supportUrl} />);
      expect(container.querySelectorAll('a')).toHaveLength(0);
      unmount();
    }
  });

  it('rejects non-HTTPS, relative and malformed URLs', () => {
    for (const supportUrl of [
      'http://ko-fi.com/cubeclicker',
      'javascript:alert(1)',
      'data:text/html,<p>no</p>',
      '//ko-fi.com/cubeclicker',
      '/support',
      'support',
      'https://',
      'not a url',
    ]) {
      const { container, unmount } = render(<SupportLink supportUrl={supportUrl} />);
      expect(container.querySelectorAll('a'), supportUrl).toHaveLength(0);
      unmount();
    }
  });

  it('trims a surrounding-whitespace URL before rendering it', () => {
    const { container } = render(
      <SupportLink supportUrl="  https://ko-fi.com/cubeclicker  " />,
    );

    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      'https://ko-fi.com/cubeclicker',
    );
  });
});
