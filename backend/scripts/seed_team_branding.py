from __future__ import annotations

import sys
import time
from pathlib import Path

import requests
from sqlalchemy import select, text

sys.path.append(str(Path(__file__).resolve().parents[1]))

from app.db.session import SessionLocal, engine
from app.models.domain import Team


SPORTSDB_URL = "https://www.thesportsdb.com/api/v1/json/123/searchteams.php"

TEAM_SEARCH_NAMES = {
    "Arsenal": "Arsenal",
    "Aston Villa": "Aston Villa",
    "Bournemouth": "Bournemouth",
    "Brentford": "Brentford",
    "Brighton": "Brighton",
    "Burnley": "Burnley",
    "Cardiff": "Cardiff City",
    "Chelsea": "Chelsea",
    "Coventry": "Coventry City",
    "Crystal Palace": "Crystal Palace",
    "Everton": "Everton",
    "Fulham": "Fulham",
    "Huddersfield": "Huddersfield Town",
    "Hull": "Hull City",
    "Ipswich": "Ipswich Town",
    "Leeds": "Leeds United",
    "Leicester": "Leicester City",
    "Liverpool": "Liverpool",
    "Luton": "Luton Town",
    "Man City": "Manchester City",
    "Man United": "Manchester United",
    "Middlesbrough": "Middlesbrough",
    "Newcastle": "Newcastle United",
    "Norwich": "Norwich City",
    "Nott'm Forest": "Nottingham Forest",
    "Sheffield United": "Sheffield United",
    "Southampton": "Southampton",
    "Stoke": "Stoke City",
    "Sunderland": "Sunderland",
    "Swansea": "Swansea City",
    "Tottenham": "Tottenham",
    "Watford": "Watford",
    "West Brom": "West Bromwich Albion",
    "West Ham": "West Ham",
    "Wolves": "Wolverhampton Wanderers",
}


def normalize(value: str) -> str:
    return "".join(character for character in value.lower() if character.isalnum())


def clean_color(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    value = value.strip()
    if len(value) == 7 and value.startswith("#"):
        return value
    return None


def ensure_columns() -> None:
    statements = [
        "alter table teams add column if not exists primary_color varchar(16)",
        "alter table teams add column if not exists secondary_color varchar(16)",
        "alter table teams add column if not exists tertiary_color varchar(16)",
    ]
    with engine.begin() as connection:
        for statement in statements:
            connection.execute(text(statement))


def fetch_team(search_name: str) -> dict[str, object] | None:
    response = requests.get(SPORTSDB_URL, params={"t": search_name}, timeout=20)
    response.raise_for_status()
    teams = response.json().get("teams") or []
    if not teams:
        return None

    exact = normalize(search_name)
    for team in teams:
        if normalize(str(team.get("strTeam") or "")) == exact and team.get("strSport") == "Soccer":
            return team
    for team in teams:
        if team.get("strCountry") == "England" and team.get("strSport") == "Soccer":
            return team
    return teams[0]


def main() -> None:
    ensure_columns()
    updated = []
    missing = []

    with SessionLocal() as db:
        teams = db.scalars(select(Team).order_by(Team.name)).all()
        for team in teams:
            search_name = TEAM_SEARCH_NAMES.get(team.name, team.name)
            payload = fetch_team(search_name)
            if not payload:
                missing.append(team.name)
                continue

            team.logo_url = payload.get("strBadge") or payload.get("strLogo") or team.logo_url
            team.primary_color = clean_color(payload.get("strColour1")) or team.primary_color
            team.secondary_color = clean_color(payload.get("strColour2")) or team.secondary_color
            team.tertiary_color = clean_color(payload.get("strColour3")) or team.tertiary_color
            updated.append(team.name)
            time.sleep(2.1)

        db.commit()

    print({"updated": len(updated), "missing": missing})


if __name__ == "__main__":
    main()
