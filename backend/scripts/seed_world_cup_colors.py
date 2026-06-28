from __future__ import annotations

import re
import sys
import time
from pathlib import Path

import requests
from sqlalchemy import select

sys.path.append(str(Path(__file__).resolve().parents[1]))

from app.core.country_flags import COUNTRY_FLAG_CODES
from app.core.world_cup import WORLD_CUP_2026_TEAMS
from app.db.session import SessionLocal
from app.models.domain import League, Team


FLAGCDN_SVG_URL = "https://flagcdn.com/{code}.svg"
HEX_COLOR_RE = re.compile(r"#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-fA-F])")
NAMED_COLOR_RE = re.compile(r"""(?:fill|stroke)=["']([a-zA-Z]+)["']""")
NEUTRAL_COLORS = {"#ffffff", "#fff"}
NAMED_COLORS = {
    "black": "#000000",
    "blue": "#0000ff",
    "green": "#008000",
    "red": "#ff0000",
    "white": "#ffffff",
    "yellow": "#ffff00",
}
COUNTRY_COLOR_OVERRIDES: dict[str, tuple[str, str | None, str | None]] = {
    "Argentina": ("#74acdf", "#ffffff", "#f6b40e"),
    "Belgium": ("#000000", "#fdda25", "#ef3340"),
    "Brazil": ("#009c3b", "#ffdf00", "#002776"),
    "Croatia": ("#ff0000", "#ffffff", "#171796"),
    "Ecuador": ("#ffdd00", "#034ea2", "#ed1c24"),
    "Egypt": ("#ce1126", "#ffffff", "#000000"),
    "France": ("#002654", "#ffffff", "#ce1126"),
    "Germany": ("#000000", "#dd0000", "#ffce00"),
    "Haiti": ("#00209f", "#d21034", "#ffffff"),
    "Mexico": ("#006847", "#ffffff", "#ce1126"),
    "Paraguay": ("#d52b1e", "#ffffff", "#0038a8"),
    "Portugal": ("#006600", "#ff0000", "#ffff00"),
    "Senegal": ("#00853f", "#fdef42", "#e31b23"),
    "South Africa": ("#007a4d", "#ffb81c", "#000000"),
    "South Korea": ("#cd2e3a", "#0047a0", "#000000"),
    "Uruguay": ("#0038a8", "#ffffff", "#fcd116"),
    "Uzbekistan": ("#0099b5", "#ffffff", "#1eb53a"),
}


def expand_hex(color: str) -> str:
    value = color.lower()
    if len(value) == 4:
        return "#" + "".join(character * 2 for character in value[1:])
    return value


def ordered_unique(colors: list[str]) -> list[str]:
    seen = set()
    ordered = []
    for color in colors:
        normalized = expand_hex(color)
        if normalized in seen:
            continue
        seen.add(normalized)
        ordered.append(normalized)
    return ordered


def is_neutral(color: str) -> bool:
    return expand_hex(color) in {expand_hex(item) for item in NEUTRAL_COLORS}


def choose_palette(colors: list[str]) -> tuple[str | None, str | None, str | None]:
    ordered = ordered_unique(colors)
    if not ordered:
        return None, None, None

    non_neutral = [color for color in ordered if not is_neutral(color)]
    palette = []
    if non_neutral:
        palette.append(non_neutral[0])
    else:
        palette.append(ordered[0])

    for color in ordered:
        if color not in palette and not is_neutral(color):
            palette.append(color)
        if len(palette) == 3:
            break

    for color in ordered:
        if color not in palette:
            palette.append(color)
        if len(palette) == 3:
            break

    while len(palette) < 3:
        palette.append(None)

    return palette[0], palette[1], palette[2]


def fetch_flag_palette(country_name: str) -> tuple[str | None, str | None, str | None]:
    if country_name in COUNTRY_COLOR_OVERRIDES:
        return COUNTRY_COLOR_OVERRIDES[country_name]

    flag_code = COUNTRY_FLAG_CODES[country_name]
    response = requests.get(FLAGCDN_SVG_URL.format(code=flag_code), timeout=20)
    response.raise_for_status()
    named_colors = [
        NAMED_COLORS[color.lower()]
        for color in NAMED_COLOR_RE.findall(response.text)
        if color.lower() in NAMED_COLORS
    ]
    return choose_palette(named_colors + HEX_COLOR_RE.findall(response.text))


def main() -> None:
    updated = []
    missing_codes = []

    with SessionLocal() as db:
        league = db.scalar(select(League).where(League.code == "FWC"))
        if not league:
            raise RuntimeError("FIFA World Cup 2026 league has not been imported.")

        teams = db.scalars(
            select(Team)
            .where(Team.league_id == league.id, Team.name.in_(WORLD_CUP_2026_TEAMS))
            .order_by(Team.name)
        ).all()

        for team in teams:
            if team.name not in COUNTRY_FLAG_CODES:
                missing_codes.append(team.name)
                continue

            primary, secondary, tertiary = fetch_flag_palette(team.name)
            team.primary_color = primary or team.primary_color
            team.secondary_color = secondary or team.secondary_color
            team.tertiary_color = tertiary or team.tertiary_color
            updated.append((team.name, team.primary_color, team.secondary_color, team.tertiary_color))
            time.sleep(0.2)

        db.commit()

    print({"updated": len(updated), "missing_codes": missing_codes})
    for row in updated:
        print(row)


if __name__ == "__main__":
    main()
