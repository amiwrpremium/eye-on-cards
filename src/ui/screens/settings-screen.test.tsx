import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { DEFAULT_SETTINGS } from '../../domain/settings.ts';
import { SettingsScreen, type SettingsScreenProps } from './settings-screen.tsx';

function renderSettings(overrides: Partial<SettingsScreenProps> = {}): SettingsScreenProps {
  const props: SettingsScreenProps = {
    settings: DEFAULT_SETTINGS,
    version: '1.4.0',
    install: { kind: 'unavailable' },
    onChange: mock(),
    onResetScores: mock(),
    onBack: mock(),
    ...overrides,
  };
  render(<SettingsScreen {...props} />);
  return props;
}

describe('SettingsScreen', () => {
  test('shows the current settings and version', () => {
    renderSettings();
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1, name: 'Settings' }),
    );
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'System' }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>('switch', { name: /Sound/ }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>('switch', { name: /Four-color/ }).checked).toBe(
      false,
    );
    expect(screen.getByText('Version 1.4.0 · Works offline')).toBeDefined();
  });

  test('changes the theme', () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(props.onChange).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, theme: 'dark' });
  });

  test.each([
    [/Four-color/, { fourColorSuits: true }],
    [/Sound/, { sound: false }],
    [/Vibrate/, { vibrate: false }],
  ])('toggles %s', (name, patch) => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole('switch', { name }));
    expect(props.onChange).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, ...patch });
  });

  test('asks before resetting best scores', () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole('button', { name: 'Reset best scores' }));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Reset best scores?' });
    expect(dialog.open).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(dialog.open).toBe(false);
    expect(props.onResetScores).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Reset best scores' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(props.onResetScores).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(false);
    expect(screen.getByRole('status').textContent).toBe('Best scores cleared');
  });

  test('closes the reset dialog with Escape', () => {
    renderSettings();
    fireEvent.click(screen.getByRole('button', { name: 'Reset best scores' }));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog');
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog.open).toBe(false);
  });

  test('offers the browser install prompt', () => {
    const onInstall = mock();
    renderSettings({ install: { kind: 'prompt', onInstall } });
    fireEvent.click(screen.getByRole('button', { name: 'Install' }));
    expect(onInstall).toHaveBeenCalledTimes(1);
  });

  test('explains the iPhone steps', () => {
    renderSettings({ install: { kind: 'manual' } });
    expect(screen.getByText(/Add to Home Screen/)).toBeDefined();
  });

  test('says when the app is installed', () => {
    renderSettings({ install: { kind: 'installed' } });
    expect(screen.getByText('Installed on this device')).toBeDefined();
  });

  test('hides the install row when installing is not possible', () => {
    renderSettings();
    expect(screen.queryByText(/Install/)).toBeNull();
  });

  test('goes back', () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });
});
