const COLOR_HEX_NAMES: Record<string, string> = {
  '#facc15': 'Yellow',
  '#3b82f6': 'Blue',
  '#ef4444': 'Red',
  '#10b981': 'Green',
  '#1f2937': 'Black',
  '#ffffff': 'White',
  '#d946ef': 'Magenta',
  '#a855f7': 'Purple',
  '#ec4899': 'Pink',
  '#f97316': 'Orange',
  '#6b7280': 'Gray',
  '#854d0e': 'Brown',
  '#d2b48c': 'Tan',
  '#1e3a8a': 'Navy',
  '#800000': 'Maroon',
  '#14b8a6': 'Teal',
  '#84cc16': 'Olive',
  '#eab308': 'Gold',
  '#e5e7eb': 'Silver',
  '#f5f5dc': 'Beige',
  '#ffdab9': 'Peach',
  '#e6e6fa': 'Lavender',
  '#fffdd0': 'Cream',
};

const NAMED_COLORS: Record<string, string> = {
  yellow: 'Yellow',
  blue: 'Blue',
  red: 'Red',
  green: 'Green',
  black: 'Black',
  white: 'White',
  magenta: 'Magenta',
  purple: 'Purple',
  pink: 'Pink',
  orange: 'Orange',
  gray: 'Gray',
  grey: 'Gray',
  brown: 'Brown',
  navy: 'Navy',
  maroon: 'Maroon',
  teal: 'Teal',
  olive: 'Olive',
  gold: 'Gold',
  silver: 'Silver',
  beige: 'Beige',
  peach: 'Peach',
  lavender: 'Lavender',
  cream: 'Cream',
  tan: 'Tan',
  'navy blue': 'Navy',
};

function normalizeHexColor(value: string): string | null {
  const match = value.trim().match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (!match) return null;

  const digits = match[1];
  if (digits.length <= 4) {
    return `#${digits.slice(0, 3).split('').map((digit) => `${digit}${digit}`).join('')}`.toLowerCase();
  }
  return `#${digits.slice(0, 6)}`.toLowerCase();
}

function nearestColorName(hex: string): string {
  const rgb = hex.slice(1).match(/.{2}/g)?.map((part) => parseInt(part, 16));
  if (!rgb) return 'Custom';

  return Object.entries(COLOR_HEX_NAMES).reduce(
    (closest, [candidateHex, name]) => {
      const candidateRgb = candidateHex.slice(1).match(/.{2}/g)?.map((part) => parseInt(part, 16));
      if (!candidateRgb) return closest;

      const distance = rgb.reduce(
        (total, channel, index) => total + (channel - candidateRgb[index]) ** 2,
        0,
      );
      return distance < closest.distance ? { name, distance } : closest;
    },
    { name: 'Custom', distance: Number.POSITIVE_INFINITY },
  ).name;
}

export function normalizeColorName(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';

  const hex = normalizeHexColor(raw);
  if (hex) return COLOR_HEX_NAMES[hex] || hex;

  const named = raw.toLowerCase().replace(/^(colour|color)\s*[:=-]?\s*/i, '').trim();
  return NAMED_COLORS[named] || (raw ? raw.replace(/\b\w/g, (letter) => letter.toUpperCase()) : '');
}

export function getColorDisplayName(value: unknown): string {
  const raw = String(value ?? '').trim();
  const hex = normalizeHexColor(raw);
  if (!hex) return normalizeColorName(raw);
  return COLOR_HEX_NAMES[hex] || `${nearestColorName(hex)} (${hex.toUpperCase()})`;
}

export function uniqueColorNames(values: unknown[]): string[] {
  const flattenValues = (value: unknown): unknown[] => {
    if (Array.isArray(value)) return value.flatMap(flattenValues);
    if (typeof value === 'string') return value.split(/[;,|]/);
    return [value];
  };
  const names = values
    .flatMap(flattenValues)
    .map(normalizeColorName)
    .filter(Boolean);

  const seen = new Set<string>();
  return names.filter((name) => {
    const key = name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function isColorAttribute(label: string): boolean {
  const normalized = label
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  return /^(?:colou?rs?|available colou?rs?|colou?rs? available|product colou?rs?|colou?r names?)$/.test(normalized);
}

export function hasColorAttribute(label: string): boolean {
  return /colou?rs?/i.test(label);
}

export function formatColorAttributeValue(value: unknown): string {
  if (Array.isArray(value)) {
    return value.map(formatColorAttributeValue).join(', ');
  }
  if (typeof value !== 'string') return String(value ?? '');

  return value.replace(/#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/gi, normalizeColorName);
}
