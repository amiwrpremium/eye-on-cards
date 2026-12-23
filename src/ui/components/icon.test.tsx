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
  test('shows the logo drawn from the app icon', () => {
    const { container } = render(<AppLogo />);
    const image = container.querySelector('img');
    // A file path in tests, with backslashes on Windows.
    expect(image?.getAttribute('src')).toMatch(/[/\\]app-logo\.png$/u);
    expect(image?.getAttribute('class')).toBe('app-logo');
  });

  test('is decorative, since the app name is beside it', () => {
    const { container } = render(<AppLogo />);
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('');
  });

  test('is sized, 32 pixels by default', () => {
    const { container, rerender } = render(<AppLogo />);
    const image = (): HTMLImageElement | null => container.querySelector('img');
    expect(image()?.getAttribute('width')).toBe('32');
    expect(image()?.getAttribute('height')).toBe('32');
    rerender(<AppLogo size={40} />);
    expect(image()?.getAttribute('width')).toBe('40');
    expect(image()?.getAttribute('height')).toBe('40');
  });
});
