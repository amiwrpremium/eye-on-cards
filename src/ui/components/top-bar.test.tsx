import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { IconButton, TopBar } from './top-bar.tsx';

describe('TopBar', () => {
  test('lays out leading, title and trailing', () => {
    const onClick = mock();
    render(
      <TopBar
        align="center"
        leading={<IconButton icon="close" label="End round" onClick={onClick} />}
        title="Card 1 of 52"
        trailing={<span>t</span>}
      />,
    );
    const header = screen.getByRole('banner');
    expect(header.className).toBe('top-bar top-bar--center');
    fireEvent.click(screen.getByRole('button', { name: 'End round' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Card 1 of 52')).toBeDefined();
  });

  test('aligns the title to the start by default, without empty slots', () => {
    render(<TopBar title="Settings" />);
    const header = screen.getByRole('banner');
    expect(header.className).toBe('top-bar top-bar--start');
    expect(header.children).toHaveLength(1);
  });

  test('keeps both slots around a centered title', () => {
    render(<TopBar align="center" title="Card 1 of 52" />);
    expect(screen.getByRole('banner').children).toHaveLength(3);
  });

  test('passes extra classes to icon buttons', () => {
    render(<IconButton icon="moon" label="Dark theme" onClick={mock()} class="extra" />);
    expect(screen.getByRole('button', { name: 'Dark theme' }).className).toBe('icon-button extra');
  });
});
