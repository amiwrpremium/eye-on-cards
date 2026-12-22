import { render } from '@testing-library/preact';
import { describe, expect, test } from 'bun:test';

import { AppLogo, Icon } from './icon.tsx';

describe('Icon', () => {
  test('draws a hidden line icon', () => {
    const { container } = render(<Icon name="close" />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('fill')).toBe('none');
    expect(svg?.getAttribute('width')).toBe('24');
    expect(svg?.querySelectorAll('path')).toHaveLength(2);
  });

  test('draws circles and filled shapes', () => {
    const { container } = render(
      <>
        <Icon name="settings" size={20} class="extra" />
        <Icon name="play" />
      </>,
    );
    const [settings, play] = container.querySelectorAll('svg');
    expect(settings?.querySelectorAll('circle')).toHaveLength(2);
    expect(settings?.getAttribute('class')).toBe('extra');
    expect(play?.getAttribute('fill')).toBe('currentColor');
  });
});

describe('AppLogo', () => {
  test('is decorative and sized', () => {
    const { container } = render(<AppLogo size={40} />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('width')).toBe('40');
  });

  test('defaults to 32 pixels', () => {
    const { container } = render(<AppLogo />);
    expect(container.querySelector('svg')?.getAttribute('height')).toBe('32');
  });
});
