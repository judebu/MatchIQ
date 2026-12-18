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
    if from_season > through_season:
        raise ValueError("The starting season must be before or equal to the ending season.")

    league = ensure_league(db, league_code)
    season_frames = {}
    for start_year in range(from_season, through_season + 1):
        frame = fetch_season_frame(league_code, start_year)
        if frame.empty:
            raise ValueError(f"No completed matches found for {start_year}-{start_year + 1}.")
        frame["Date"] = frame["Date"].map(normalize_date)
        season_frames[f"{start_year}-{start_year + 1}"] = frame.sort_values("Date", kind="stable")

    imported = 0
    imported_team_ids: set[int] = set()

    # Replace only the requested seasons, keeping the rest of the league's history.
    db.execute(delete(Match).where(Match.league_id == league.id, Match.season.in_(season_frames)))
    db.flush()

    teams_by_name = {
        team.name: team
        for team in db.scalars(select(Team).where(Team.league_id == league.id)).all()
    }
    elo_by_team: dict[int, float] = {}

    # Carry forward the existing ratings at the start of the refreshed range.
    earlier_matches = db.scalars(
        select(Match)
        .where(Match.league_id == league.id, Match.season < min(season_frames))
        .order_by(Match.match_date, Match.id)
    )
    for match in earlier_matches:
        elo_by_team[match.home_team_id] = match.home_elo_post
        elo_by_team[match.away_team_id] = match.away_elo_post

    for season_label, frame in season_frames.items():
        for row in frame.itertuples(index=False):
            home = get_or_create_team(db, league, str(row.HomeTeam), teams_by_name)
            away = get_or_create_team(db, league, str(row.AwayTeam), teams_by_name)
            imported_team_ids.update((home.id, away.id))
            home_pre = elo_by_team.get(home.id, DEFAULT_ELO)
            away_pre = elo_by_team.get(away.id, DEFAULT_ELO)
            home_post, away_post = update_elo(home_pre, away_pre, int(row.FTHG), int(row.FTAG))
            elo_by_team[home.id] = home_post
            elo_by_team[away.id] = away_post

            db.add(
                Match(
                    league_id=league.id,
                    season=season_label,
                    match_date=row.Date,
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

    # Refresh subsequent ratings if an older season was reimported.
    later_matches = db.scalars(
        select(Match)
        .where(Match.league_id == league.id, Match.season > max(season_frames))
        .order_by(Match.match_date, Match.id)
    )
    for match in later_matches:
        match.home_elo_pre = elo_by_team.get(match.home_team_id, DEFAULT_ELO)
        match.away_elo_pre = elo_by_team.get(match.away_team_id, DEFAULT_ELO)
        match.home_elo_post, match.away_elo_post = update_elo(
            match.home_elo_pre, match.away_elo_pre, match.home_goals, match.away_goals
        )
        elo_by_team[match.home_team_id] = match.home_elo_post
        elo_by_team[match.away_team_id] = match.away_elo_post

    db.commit()
    return {"matches_imported": imported, "teams": len(imported_team_ids)}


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
