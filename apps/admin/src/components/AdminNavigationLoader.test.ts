import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdminNavigationLoader } from './AdminNavigationLoader';

describe('AdminNavigationLoader', () => {
  it('announces section changes with the platform icon and currency coins', () => {
    const markup = renderToStaticMarkup(createElement(AdminNavigationLoader));

    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-label="Loading section"');
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('src="/rampflow-icon.png"');
    expect(markup).toContain('$</span>');
    expect(markup).toContain('₹</span>');
    expect(markup).not.toContain('Loading RAMP-FLOW');
    expect(markup).not.toContain('Opening section');
  });
});
