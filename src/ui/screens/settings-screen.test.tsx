import { fireEvent, render, screen, within } from '@testing-library/preact';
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
    onExport: mock(),
    onImport: mock(),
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

  test.each([
    [/^Decks/, '4', { decks: 4 }],
    [/^Shoe depth/, '75%', { depth: 75 }],
    [/^Answer time/, '3 s to answer', { answerMs: 3000 }],
    [/^Answer time/, '8 s to answer', { answerMs: 8000 }],
    [/^Speed/, 'Very slow, 4 s per card', { cardMs: 4000 }],
    [/^Speed/, 'Very fast, 0.5 s per card', { cardMs: 500 }],
    [/^First question/, '12', { firstQuestion: 12 }],
    [/^Questions/, 'Rarely', { minGap: 5, maxGap: 8 }],
    [/^Question types/, 'Mixed', { questionMix: 'mixed' }],
  ] as const)('changes the round rules in %s to %s', (group, name, patch) => {
    const props = renderSettings();
    fireEvent.click(
      within(screen.getByRole('group', { name: group })).getByRole('radio', { name }),
    );
    expect(props.onChange).toHaveBeenCalledWith({
      ...DEFAULT_SETTINGS,
      round: { ...DEFAULT_SETTINGS.round, ...patch },
    });
  });

  test('describes the chosen round rules', () => {
    renderSettings();
    expect(screen.getByRole('group', { name: 'Decks · 1 deck, 52 cards' })).toBeDefined();
    expect(screen.getByRole('group', { name: 'Shoe depth · all 52 cards' })).toBeDefined();
    expect(screen.getByRole('group', { name: 'Speed · Normal' })).toBeDefined();
    expect(screen.getByRole('group', { name: 'Answer time · 5 s to answer' })).toBeDefined();
    expect(screen.getByRole('group', { name: 'First question after · 8 cards' })).toBeDefined();
    expect(screen.getByRole('group', { name: 'Questions · every 3–5 cards' })).toBeDefined();
    expect(screen.getByRole('group', { name: 'Question types · how many times' })).toBeDefined();
  });

  test.each([
    ['Decks', /decks are shuffled together/],
    ['Shoe depth', /reshuffles early/],
    ['Speed', /each card stays on screen/],
    ['Answer time', /How long you have to answer/],
    ['First question after', /before the first question/],
    ['Questions', /between one question and the next/],
    ['Question types', /played the most/],
    ['Theme', /follows your device/],
  ])('explains %s behind an info button', (topic, text) => {
    renderSettings();
    fireEvent.click(screen.getByRole('button', { name: `About ${topic}` }));
    expect(screen.getByText(text)).toBeDefined();
  });

  test('sets any card time with the speed slider, shortest on the left', () => {
    const props = renderSettings();
    const group = screen.getByRole('group', { name: /^Speed/ });
    const slider = within(group).getByRole<HTMLInputElement>('slider', {
      name: 'Seconds per card',
    });
    expect(slider.getAttribute('aria-valuetext')).toBe('1.5 s per card');
    expect([slider.min, slider.max, slider.value]).toEqual(['300', '10000', '1500']);
    expect(group.querySelector('.slider__ends')?.textContent).toBe('0.3 s10 s');
    // Like every other slider, the value goes up from left to right.
    fireEvent.input(slider, { target: { value: slider.min } });
    expect(props.onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      round: { ...DEFAULT_SETTINGS.round, cardMs: 300 },
    });
    fireEvent.input(slider, { target: { value: slider.max } });
    expect(props.onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      round: { ...DEFAULT_SETTINGS.round, cardMs: 10_000 },
    });
  });

  test('shows a custom card time in the legend, with no speed button chosen', () => {
    renderSettings({
      settings: { ...DEFAULT_SETTINGS, round: { ...DEFAULT_SETTINGS.round, cardMs: 1300 } },
    });
    const group = screen.getByRole('group', { name: 'Speed · 1.3 s per card' });
    expect(
      within(group)
        .getAllByRole<HTMLInputElement>('radio')
        .some((radio) => radio.checked),
    ).toBe(false);
    expect(within(group).getByRole('slider').getAttribute('aria-valuetext')).toBe('1.3 s per card');
  });

  test('sets any shoe depth from 25% to 100% with a slider', () => {
    const props = renderSettings();
    const group = screen.getByRole('group', { name: /^Shoe depth/ });
    const slider = within(group).getByRole<HTMLInputElement>('slider', {
      name: 'Share of the shoe dealt',
    });
    expect([slider.min, slider.max, slider.step, slider.value]).toEqual(['25', '100', '5', '100']);
    expect(slider.getAttribute('aria-valuetext')).toBe('all 52 cards');
    fireEvent.input(slider, { target: { value: '55' } });
    expect(props.onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      round: { ...DEFAULT_SETTINGS.round, depth: 55 },
    });
  });

  test('shows a custom shoe depth with its cards in the legend, with no button chosen', () => {
    renderSettings({
      settings: { ...DEFAULT_SETTINGS, round: { ...DEFAULT_SETTINGS.round, decks: 2, depth: 55 } },
    });
    const group = screen.getByRole('group', { name: 'Shoe depth · 55%, 57 of 104 cards' });
    expect(
      within(group)
        .getAllByRole<HTMLInputElement>('radio')
        .some((radio) => radio.checked),
    ).toBe(false);
  });

  test('sets any answer time from 2 to 15 seconds with a slider', () => {
    const props = renderSettings();
    const group = screen.getByRole('group', { name: /^Answer time/ });
    const slider = within(group).getByRole<HTMLInputElement>('slider', {
      name: 'Seconds to answer',
    });
    expect([slider.min, slider.max, slider.step, slider.value]).toEqual([
      '2000',
      '15000',
      '500',
      '5000',
    ]);
    expect(group.querySelector('.slider__ends')?.textContent).toBe('2 s15 s');
    fireEvent.input(slider, { target: { value: '3500' } });
    expect(props.onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      round: { ...DEFAULT_SETTINGS.round, answerMs: 3500 },
    });
  });

  test('shows a custom answer time in the legend, with no button chosen', () => {
    renderSettings({
      settings: { ...DEFAULT_SETTINGS, round: { ...DEFAULT_SETTINGS.round, answerMs: 3500 } },
    });
    const group = screen.getByRole('group', { name: 'Answer time · 3.5 s to answer' });
    expect(
      within(group)
        .getAllByRole<HTMLInputElement>('radio')
        .some((radio) => radio.checked),
    ).toBe(false);
    expect(within(group).getByRole('slider').getAttribute('aria-valuetext')).toBe(
      '3.5 s to answer',
    );
  });

  test('sets up to 8 decks with a slider', () => {
    const props = renderSettings();
    const group = screen.getByRole('group', { name: /^Decks/ });
    const slider = within(group).getByRole<HTMLInputElement>('slider', { name: 'Number of decks' });
    expect([slider.min, slider.max, slider.value]).toEqual(['1', '8', '1']);
    expect(slider.getAttribute('aria-valuetext')).toBe('1 deck');
    fireEvent.input(slider, { target: { value: '6' } });
    expect(props.onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      round: { ...DEFAULT_SETTINGS.round, decks: 6 },
    });
  });

  test('shows decks set with the slider in the legend, with no button chosen', () => {
    renderSettings({
      settings: { ...DEFAULT_SETTINGS, round: { ...DEFAULT_SETTINGS.round, decks: 6 } },
    });
    const group = screen.getByRole('group', { name: 'Decks · 6 decks, 312 cards' });
    expect(
      within(group)
        .getAllByRole<HTMLInputElement>('radio')
        .some((radio) => radio.checked),
    ).toBe(false);
    expect(within(group).getByRole('slider').getAttribute('aria-valuetext')).toBe('6 decks');
  });

  test('sets any number of cards before the first question with a slider', () => {
    const props = renderSettings();
    const group = screen.getByRole('group', { name: /^First question after/ });
    const slider = within(group).getByRole<HTMLInputElement>('slider', {
      name: 'Cards before the first question',
    });
    expect([slider.min, slider.max, slider.value]).toEqual(['3', '30', '8']);
    expect(slider.getAttribute('aria-valuetext')).toBe('8 cards');
    fireEvent.input(slider, { target: { value: '21' } });
    expect(props.onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      round: { ...DEFAULT_SETTINGS.round, firstQuestion: 21 },
    });
  });

  test('shows a custom first question in the legend, with no button chosen', () => {
    renderSettings({
      settings: { ...DEFAULT_SETTINGS, round: { ...DEFAULT_SETTINGS.round, firstQuestion: 21 } },
    });
    const group = screen.getByRole('group', { name: 'First question after · 21 cards' });
    expect(
      within(group)
        .getAllByRole<HTMLInputElement>('radio')
        .some((radio) => radio.checked),
    ).toBe(false);
  });

  test('sets any range of cards between questions with two handles', () => {
    const props = renderSettings();
    const group = screen.getByRole('group', { name: /^Questions ·/ });
    const fewest = within(group).getByRole<HTMLInputElement>('slider', {
      name: 'Fewest cards between questions',
    });
    const most = within(group).getByRole<HTMLInputElement>('slider', {
      name: 'Most cards between questions',
    });
    expect([fewest.value, most.value]).toEqual(['3', '5']);
    expect(fewest.getAttribute('aria-valuetext')).toBe('3 cards');
    fireEvent.input(most, { target: { value: '10' } });
    expect(props.onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      round: { ...DEFAULT_SETTINGS.round, minGap: 3, maxGap: 10 },
    });
    fireEvent.input(fewest, { target: { value: '1' } });
    expect(props.onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      round: { ...DEFAULT_SETTINGS.round, minGap: 1, maxGap: 5 },
    });
  });

  test('says a single card for a gap of 1', () => {
    renderSettings({
      settings: { ...DEFAULT_SETTINGS, round: { ...DEFAULT_SETTINGS.round, minGap: 1, maxGap: 1 } },
    });
    const group = screen.getByRole('group', { name: 'Questions · after every card' });
    expect(
      within(group)
        .getAllByRole('slider')
        .map((slider) => slider.getAttribute('aria-valuetext')),
    ).toEqual(['1 card', '1 card']);
    expect(
      within(group)
        .getAllByRole<HTMLInputElement>('radio')
        .some((radio) => radio.checked),
    ).toBe(false);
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

  test('offers to export and import a backup beside the reset', () => {
    const props = renderSettings();
    const data = screen.getByRole('region', { name: 'Your data' });
    expect(within(data).getByText('Backup')).toBeDefined();
    fireEvent.click(within(data).getByRole('button', { name: 'Export' }));
    expect(props.onExport).toHaveBeenCalledTimes(1);
    expect(within(data).getByRole('button', { name: 'Import' })).toBeDefined();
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
    expect(screen.getByText('Best scores cleared').getAttribute('role')).toBe('status');
  });

  test('closes the reset dialog with Escape', () => {
    renderSettings();
    fireEvent.click(screen.getByRole('button', { name: 'Reset best scores' }));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog');
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog.open).toBe(false);
  });

  test('restores every setting to its default after asking', () => {
    const custom = {
      ...DEFAULT_SETTINGS,
      theme: 'dark',
      sound: false,
      round: { ...DEFAULT_SETTINGS.round, decks: 6, depth: 50, answerMs: 3000 },
    } as const;
    const props = renderSettings({ settings: custom });
    fireEvent.click(screen.getByRole('button', { name: 'Restore default settings' }));
    const dialog = screen.getByRole('dialog', { name: 'Restore default settings?' });
    expect(dialog.textContent).toContain('Best scores stay as they are.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restore' }));
    expect(props.onChange).toHaveBeenCalledWith(DEFAULT_SETTINGS);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Settings restored')).toBeDefined();
  });

  test('keeps the settings when restoring defaults is cancelled, by button or with Escape', () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole('button', { name: 'Restore default settings' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Restore default settings?' })).getByRole(
        'button',
        { name: 'Cancel' },
      ),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Restore default settings' }));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', {
      name: 'Restore default settings?',
    });
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog.open).toBe(false);
    expect(props.onChange).not.toHaveBeenCalled();
    expect(screen.queryByText('Settings restored')).toBeNull();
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

  test('shows the disclaimer', () => {
    renderSettings();
    expect(screen.getByRole('region', { name: 'About' }).textContent).toContain(
      'not gambling advice',
    );
  });

  test('goes back', () => {
    const props = renderSettings();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });
});
