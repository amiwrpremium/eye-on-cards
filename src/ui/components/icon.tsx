import type { JSX } from 'preact';

interface IconShape {
  readonly paths: readonly string[];
  readonly circles?: readonly (readonly [cx: number, cy: number, r: number])[];
  readonly filled?: boolean;
}

const ICONS = {
  back: { paths: ['M19 12H5', 'M11 5l-7 7 7 7'] },
  check: { paths: ['M5 12.5l4.5 4.5L19 7.5'] },
  close: { paths: ['M6 6l12 12', 'M18 6L6 18'] },
  cross: { paths: ['M7 7l10 10', 'M17 7L7 17'] },
  download: { paths: ['M12 4v11', 'M7 10l5 5 5-5', 'M5 20h14'] },
  'eye-off': {
    paths: [
      'M3 3l18 18',
      'M10.6 6.1A9.8 9.8 0 0 1 12 6c5.5 0 9 6 9 6a15.8 15.8 0 0 1-2.6 3.4',
      'M6.6 6.6C4.1 8.2 3 12 3 12s3.5 6 9 6a9.3 9.3 0 0 0 4.4-1.1',
      'M9.9 9.9a3 3 0 0 0 4.2 4.2',
    ],
  },
  info: { paths: ['M12 11v5', 'M12 8h.01'], circles: [[12, 12, 9]] },
  moon: { paths: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'] },
  play: { paths: ['M8 5.5v13l10-6.5z'], filled: true },
  settings: {
    paths: ['M4 7h9', 'M19 7h1', 'M4 17h3', 'M13 17h7'],
    circles: [
      [16, 7, 2.5],
      [10, 17, 2.5],
    ],
  },
  share: { paths: ['M12 3v12', 'M8 7l4-4 4 4', 'M7 11H5v10h14V11h-2'] },
  sun: {
    paths: [
      'M12 2v2',
      'M12 20v2',
      'M4.9 4.9l1.4 1.4',
      'M17.7 17.7l1.4 1.4',
      'M2 12h2',
      'M20 12h2',
      'M4.9 19.1l1.4-1.4',
      'M17.7 6.3l1.4-1.4',
    ],
    circles: [[12, 12, 4]],
  },
} as const satisfies Record<string, IconShape>;

export type IconName = keyof typeof ICONS;

interface IconProps {
  readonly name: IconName;
  readonly size?: number;
  readonly class?: string | undefined;
}

/** A decorative line icon. Give the surrounding control its accessible name. */
export function Icon({ name, size = 24, class: className }: IconProps): JSX.Element {
  const shape: IconShape = ICONS[name];
  const isFilled = shape.filled === true;
  return (
    <svg
      class={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={isFilled ? 'currentColor' : 'none'}
      stroke={isFilled ? 'none' : 'currentColor'}
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
      data-icon={name}
    >
      {shape.paths.map((d) => (
        <path key={d} d={d} />
      ))}
      {shape.circles?.map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
      ))}
    </svg>
  );
}

/** The app mark: a white card with an eye, on an indigo tile. */
export function AppLogo({ size = 32 }: { readonly size?: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="12" fill="#4355b9" />
      <rect x="14" y="9" width="20" height="30" rx="3.5" fill="#fff" />
      <path
        d="M17.5 24s2.4-4.2 6.5-4.2 6.5 4.2 6.5 4.2-2.4 4.2-6.5 4.2-6.5-4.2-6.5-4.2z"
        fill="none"
        stroke="#4355b9"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <circle cx="24" cy="24" r="2.1" fill="#4355b9" />
    </svg>
  );
}
