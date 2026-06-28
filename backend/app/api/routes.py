from datetime import datetime
from typing import Optional

from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.leagues import LEAGUES
from app.core.world_cup import WORLD_CUP_2026_TEAMS
from app.db.session import get_db
from app.models.domain import League, Match, ProfitEntry, Team, User
from app.schemas.prediction import LeagueOut, PredictionRequest, PredictionResponse, TeamOut
from app.schemas.profit import ProfitEntriesRequest, ProfitEntriesResponse, ProfitEntryOut, ProfitSyncRequest
from app.services.importer import import_league_matches, import_world_cup_2026_matches
from app.services.predictor import predict_match

router = APIRouter(prefix="/api")

WORLD_CUP_RECENT_SEASON = "2022-current"
WORLD_CUP_RECENT_START = date(2022, 1, 1)


def get_or_create_user(db: Session, email: str, name: Optional[str] = None) -> User:
    normalized_email = email.strip().lower()
    if not normalized_email or "@" not in normalized_email:
        raise HTTPException(status_code=400, detail="A valid user email is required.")
    user = db.scalar(select(User).where(User.email == normalized_email))
    if user:
        if name and user.name != name:
            user.name = name
        return user
    user = User(email=normalized_email, name=name)
    db.add(user)
    db.flush()
    return user


@router.get("/leagues", response_model=list[LeagueOut])
def list_leagues(db: Session = Depends(get_db)) -> list[LeagueOut]:
    leagues = db.scalars(select(League).join(Team).distinct().order_by(League.name)).all()
    return [
        LeagueOut(code=league.code, name=league.name, country=league.country, enabled=True)
        for league in leagues
    ]


@router.get("/teams", response_model=list[TeamOut])
def list_teams(league_code: str, season: Optional[str] = None, db: Session = Depends(get_db)) -> list[TeamOut]:
    league = db.scalar(select(League).where(League.code == league_code))
    if not league:
        return []
    query = select(Team).where(Team.league_id == league.id)
    if league_code == "FWC":
        query = query.where(Team.name.in_(WORLD_CUP_2026_TEAMS))
    if season:
        season_query = select(Match).where(Match.league_id == league.id)
        if league_code == "FWC" and season == WORLD_CUP_RECENT_SEASON:
            season_query = season_query.where(Match.match_date >= WORLD_CUP_RECENT_START)
        else:
            season_query = season_query.where(Match.season == season)
        season_matches = db.scalars(season_query).all()
        team_ids = {match.home_team_id for match in season_matches} | {match.away_team_id for match in season_matches}
        if not team_ids:
            return []
        query = query.where(Team.id.in_(team_ids))
    teams = db.scalars(query.order_by(Team.name)).all()
    return [
        TeamOut(
            id=team.id,
            name=team.name,
            short_name=team.short_name,
            logo_url=team.logo_url,
            primary_color=team.primary_color,
            secondary_color=team.secondary_color,
            tertiary_color=team.tertiary_color,
        )
        for team in teams
    ]


@router.get("/seasons", response_model=list[str])
def list_seasons(league_code: str, db: Session = Depends(get_db)) -> list[str]:
    if league_code == "FWC":
        return [WORLD_CUP_RECENT_SEASON]
    league = db.scalar(select(League).where(League.code == league_code))
    if not league:
        return []
    return list(db.scalars(select(Match.season).where(Match.league_id == league.id).distinct().order_by(Match.season.desc())))


@router.post("/predict", response_model=PredictionResponse)
def predict(payload: PredictionRequest, db: Session = Depends(get_db)) -> PredictionResponse:
    try:
        return predict_match(
            db,
            payload.league_code,
            payload.home_team_id,
            payload.away_team_id,
            get_settings().monte_carlo_runs,
            payload.season,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/profit-tracker/entries", response_model=ProfitEntriesResponse)
def get_profit_entries(payload: ProfitEntriesRequest, db: Session = Depends(get_db)) -> ProfitEntriesResponse:
    user = get_or_create_user(db, payload.email, payload.name)
    start = date(payload.year, 1, 1)
    end = date(payload.year, 12, 31)
    entries = db.scalars(
        select(ProfitEntry)
        .where(ProfitEntry.user_id == user.id, ProfitEntry.entry_date >= start, ProfitEntry.entry_date <= end)
        .order_by(ProfitEntry.entry_date)
    ).all()
    db.commit()
    return ProfitEntriesResponse(
        year=payload.year,
        entries=[ProfitEntryOut(entry_date=entry.entry_date, amount=float(entry.amount)) for entry in entries],
    )


@router.put("/profit-tracker/entries", response_model=ProfitEntriesResponse)
def sync_profit_entries(payload: ProfitSyncRequest, db: Session = Depends(get_db)) -> ProfitEntriesResponse:
    user = get_or_create_user(db, payload.email, payload.name)
    start = date(payload.year, 1, 1)
    end = date(payload.year, 12, 31)
    existing_entries = db.scalars(
        select(ProfitEntry).where(
            ProfitEntry.user_id == user.id,
            ProfitEntry.entry_date >= start,
            ProfitEntry.entry_date <= end,
        )
    ).all()
    existing_by_date = {entry.entry_date: entry for entry in existing_entries}
    incoming_by_date = {entry.entry_date: entry.amount for entry in payload.entries if entry.entry_date.year == payload.year}

    for entry_date, entry in existing_by_date.items():
        if entry_date not in incoming_by_date:
            db.delete(entry)

    for entry_date, amount in incoming_by_date.items():
        if entry_date in existing_by_date:
            existing_by_date[entry_date].amount = amount
        else:
            db.add(ProfitEntry(user_id=user.id, entry_date=entry_date, amount=amount))

    db.commit()
    entries = db.scalars(
        select(ProfitEntry)
        .where(ProfitEntry.user_id == user.id, ProfitEntry.entry_date >= start, ProfitEntry.entry_date <= end)
        .order_by(ProfitEntry.entry_date)
    ).all()
    return ProfitEntriesResponse(
        year=payload.year,
        entries=[ProfitEntryOut(entry_date=entry.entry_date, amount=float(entry.amount)) for entry in entries],
    )


@router.post("/import/{league_code}")
def import_matches(league_code: str, from_season: int = 2015, db: Session = Depends(get_db)) -> dict[str, int]:
    if league_code not in LEAGUES:
        raise HTTPException(status_code=404, detail="Unsupported league.")
    if league_code == "FWC":
        try:
            return import_world_cup_2026_matches(db, from_season)
        except Exception as exc:
            raise HTTPException(status_code=500, detail=str(exc)) from exc
    current_year = datetime.utcnow().year
    current_season_start = current_year if datetime.utcnow().month >= 7 else current_year - 1
    try:
        return import_league_matches(db, league_code, from_season, current_season_start)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
