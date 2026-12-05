import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BASE_LOADING_DURATION_MS,
  PlatformLoadingAnimation,
  getDynamicLoadingDurationMs,
} from './PlatformLoadingAnimation';

describe('PlatformLoadingAnimation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows only the platform icon and currency coins while announcing loading accessibly', () => {
    const markup = renderToStaticMarkup(createElement(PlatformLoadingAnimation));

    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-label="Loading"');
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('src="/rampflow-icon.png"');
    expect(markup).toContain('$</span>');
    expect(markup).toContain('₹</span>');
    expect(markup).not.toContain('Loading RAMP-FLOW');
    expect(markup).not.toContain('Opening your page');
  });

  it('scales loading duration dynamically from 0.5s baseline based on connection speed', () => {
    expect(getDynamicLoadingDurationMs()).toBe(BASE_LOADING_DURATION_MS);

    vi.stubGlobal('navigator', { connection: { effectiveType: '4g', downlink: 15 } });
    expect(getDynamicLoadingDurationMs()).toBe(350);

    vi.stubGlobal('navigator', { connection: { effectiveType: '3g' } });
    expect(getDynamicLoadingDurationMs()).toBe(700);

    vi.stubGlobal('navigator', { connection: { effectiveType: '2g' } });
    expect(getDynamicLoadingDurationMs()).toBe(950);
  });
});
