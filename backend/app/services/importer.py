from datetime import date
from io import StringIO

import pandas as pd
import requests
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.leagues import LEAGUES, football_data_csv_url
from app.core.world_cup import WORLD_CUP_2026_TEAMS, WORLD_CUP_DATA_URL, is_world_cup_2026_team
from app.models.domain import League, Match, Team
from app.services.elo import DEFAULT_ELO, update_elo


REQUIRED_COLUMNS = {"Date", "HomeTeam", "AwayTeam", "FTHG", "FTAG", "FTR"}


def ensure_league(db: Session, league_code: str) -> League:
    config = LEAGUES[league_code]
    league = db.scalar(select(League).where(League.code == league_code))
    if league:
        return league
    league = League(
        code=config.code,
        name=config.name,
        country=config.country,
        football_data_code=config.football_data_code,
    )
    db.add(league)
    db.flush()
    return league


def get_or_create_team(db: Session, league: League, name: str, teams_by_name: dict[str, Team]) -> Team:
    team = teams_by_name.get(name)
    if team:
        return team
    short_name = name.replace(" FC", "").replace(" AFC", "")[:28]
    team = Team(league_id=league.id, name=name, short_name=short_name, logo_url=None)
    db.add(team)
    db.flush()
    teams_by_name[name] = team
    return team


def normalize_date(value: object) -> date:
    parsed = pd.to_datetime(value, dayfirst=True, errors="raise")
    return parsed.date()


def fetch_season_frame(league_code: str, start_year: int) -> pd.DataFrame:
    response = requests.get(football_data_csv_url(league_code, start_year), timeout=30)
    response.raise_for_status()
    frame = pd.read_csv(StringIO(response.text))
    missing = REQUIRED_COLUMNS - set(frame.columns)
    if missing:
        raise ValueError(f"football-data CSV missing required columns: {sorted(missing)}")
    frame = frame.dropna(subset=list(REQUIRED_COLUMNS))
    return frame[list(REQUIRED_COLUMNS)]


def import_league_matches(db: Session, league_code: str, from_season: int, through_season: int) -> dict[str, int]:
    league = ensure_league(db, league_code)
    seasons = range(from_season, through_season + 1)
    imported = 0

    db.execute(delete(Match).where(Match.league_id == league.id))
    db.flush()

    teams_by_name = {
        team.name: team
        for team in db.scalars(select(Team).where(Team.league_id == league.id)).all()
    }
    elo_by_team: dict[int, float] = {}

    for start_year in seasons:
        frame = fetch_season_frame(league_code, start_year)
        frame = frame.sort_values("Date")
        season_label = f"{start_year}-{start_year + 1}"

        for row in frame.itertuples(index=False):
            home = get_or_create_team(db, league, str(row.HomeTeam), teams_by_name)
            away = get_or_create_team(db, league, str(row.AwayTeam), teams_by_name)
            home_pre = elo_by_team.get(home.id, DEFAULT_ELO)
            away_pre = elo_by_team.get(away.id, DEFAULT_ELO)
            home_post, away_post = update_elo(home_pre, away_pre, int(row.FTHG), int(row.FTAG))
            elo_by_team[home.id] = home_post
            elo_by_team[away.id] = away_post

            db.add(
                Match(
                    league_id=league.id,
                    season=season_label,
                    match_date=normalize_date(row.Date),
                    home_team_id=home.id,
                    away_team_id=away.id,
                    home_goals=int(row.FTHG),
                    away_goals=int(row.FTAG),
                    result=str(row.FTR),
                    home_elo_pre=home_pre,
                    away_elo_pre=away_pre,
                    home_elo_post=home_post,
                    away_elo_post=away_post,
                )
            )
            imported += 1

    db.commit()
    return {"matches_imported": imported, "teams": len(elo_by_team)}


def fetch_international_results_frame() -> pd.DataFrame:
    response = requests.get(WORLD_CUP_DATA_URL, timeout=45)
    response.raise_for_status()
    frame = pd.read_csv(StringIO(response.text))
    required_columns = {"date", "home_team", "away_team", "home_score", "away_score"}
    missing = required_columns - set(frame.columns)
    if missing:
        raise ValueError(f"international results CSV missing required columns: {sorted(missing)}")
    frame = frame.dropna(subset=list(required_columns))
    return frame


def import_world_cup_2026_matches(db: Session, from_year: int = 2010) -> dict[str, int]:
    league = ensure_league(db, "FWC")
    imported = 0

    db.execute(delete(Match).where(Match.league_id == league.id))
    db.flush()

    frame = fetch_international_results_frame()
    frame["date"] = pd.to_datetime(frame["date"], errors="coerce")
    frame = frame.dropna(subset=["date"])
    frame = frame[frame["date"].dt.year >= from_year]
    frame = frame[
        frame["home_team"].isin(WORLD_CUP_2026_TEAMS)
        | frame["away_team"].isin(WORLD_CUP_2026_TEAMS)
    ].sort_values("date")

    teams_by_name = {
        team.name: team
        for team in db.scalars(select(Team).where(Team.league_id == league.id)).all()
    }
    elo_by_team: dict[int, float] = {}

    for row in frame.itertuples(index=False):
        home_score = int(row.home_score)
        away_score = int(row.away_score)
        home = get_or_create_team(db, league, str(row.home_team), teams_by_name)
        away = get_or_create_team(db, league, str(row.away_team), teams_by_name)
        home_pre = elo_by_team.get(home.id, DEFAULT_ELO)
        away_pre = elo_by_team.get(away.id, DEFAULT_ELO)
        home_post, away_post = update_elo(home_pre, away_pre, home_score, away_score, home_advantage=0)
        elo_by_team[home.id] = home_post
        elo_by_team[away.id] = away_post
        result = "H" if home_score > away_score else "A" if away_score > home_score else "D"

        db.add(
            Match(
                league_id=league.id,
                season="all",
                match_date=row.date.date(),
                home_team_id=home.id,
                away_team_id=away.id,
                home_goals=home_score,
                away_goals=away_score,
                result=result,
                home_elo_pre=home_pre,
                away_elo_pre=away_pre,
                home_elo_post=home_post,
                away_elo_post=away_post,
            )
        )
        imported += 1

    db.commit()
    selectable_teams = sum(1 for team in teams_by_name if is_world_cup_2026_team(team))
    return {"matches_imported": imported, "teams": len(elo_by_team), "world_cup_teams": selectable_teams}
