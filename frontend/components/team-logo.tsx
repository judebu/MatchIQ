import Image from "next/image";

import { getCountryFlagUrl } from "@/lib/league-flags";
import { getTeamColor, isLightColor } from "@/lib/team-colors";

type TeamLogoProps = {
  name: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
  size?: "sm" | "md" | "lg";
};

const sizeClass = {
  sm: "h-9 w-9 text-xs",
  md: "h-12 w-12 text-sm",
  lg: "h-16 w-16 text-lg",
};

export function TeamLogo({ name, logoUrl, primaryColor, size = "md" }: TeamLogoProps) {
  const teamColor = primaryColor ?? getTeamColor(name);
  const flagUrl = getCountryFlagUrl(name);

  if (logoUrl) {
    return (
      <Image
        src={logoUrl}
        alt={`${name} logo`}
        width={64}
        height={64}
        className={`${sizeClass[size]} shrink-0 rounded-full border border-white/10 bg-white/10 object-contain p-1`}
      />
    );
  }

  if (flagUrl) {
    return (
      <Image
        src={flagUrl}
        alt={`${name} flag`}
        width={64}
        height={64}
        className={`${sizeClass[size]} shrink-0 rounded-full border border-white/10 bg-white/10 object-cover`}
      />
    );
  }

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const isLight = isLightColor(teamColor);

  return (
    <div
      className={`${sizeClass[size]} grid shrink-0 place-items-center rounded-full border font-semibold ${
        isLight ? "border-black/15 text-pitch-950" : "border-white/10 text-white"
      }`}
      style={{ backgroundColor: teamColor }}
      aria-label={`${name} logo fallback`}
    >
      {initials}
    </div>
  );
}
