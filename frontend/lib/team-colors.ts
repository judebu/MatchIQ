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
