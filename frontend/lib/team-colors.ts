const FALLBACK_COLORS = [
  "#4f8cff",
  "#14b8a6",
  "#f43f5e",
  "#f59e0b",
  "#22c55e",
  "#8b5cf6",
  "#06b6d4",
  "#ef4444",
];

export function getTeamColor(teamName: string, fallback = "#4f8cff") {
  const normalized = teamName.trim();
  if (!normalized) return fallback;

  let hash = 0;
  for (let index = 0; index < normalized.length; index += 1) {
    hash = (hash * 31 + normalized.charCodeAt(index)) >>> 0;
  }

  return FALLBACK_COLORS[hash % FALLBACK_COLORS.length] ?? fallback;
}

function parseHexColor(color: string): [number, number, number] | null {
  const trimmed = color.trim();
  const shortMatch = /^#([0-9a-f]{3})$/i.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split("").map((ch) => parseInt(ch + ch, 16));
    return [r, g, b];
  }

  const fullMatch = /^#([0-9a-f]{6})$/i.exec(trimmed);
  if (fullMatch) {
    const hex = fullMatch[1];
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }

  return null;
}

function toLinearChannel(channel: number) {
  const normalized = channel / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

// Compare WCAG contrast against white (#ffffff, L=1) and pitch-950 (#08090c, L≈0.0028).
export function isLightColor(color: string): boolean {
  const rgb = parseHexColor(color);
  if (!rgb) return false;

  const luminance = 0.2126 * toLinearChannel(rgb[0]) + 0.7152 * toLinearChannel(rgb[1]) + 0.0722 * toLinearChannel(rgb[2]);
  const contrastWithWhite = 1.05 / (luminance + 0.05);
  const contrastWithDark = (luminance + 0.05) / (0.0028 + 0.05);
  return contrastWithDark > contrastWithWhite;
}
