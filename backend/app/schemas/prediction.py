from __future__ import annotations

from typing import Optional

from pydantic import BaseModel


class LeagueOut(BaseModel):
    code: str
    name: str
    country: str
    enabled: bool


class TeamOut(BaseModel):
    id: int
    name: str
    short_name: str
    logo_url: Optional[str] = None
    primary_color: Optional[str] = None
    secondary_color: Optional[str] = None
    tertiary_color: Optional[str] = None


class PredictionRequest(BaseModel):
    league_code: str
    home_team_id: int
    away_team_id: int
    season: Optional[str] = None


class ScorelineProbability(BaseModel):
    scoreline: str
    home_goals: int
    away_goals: int
    probability: float


class TeamSnapshot(BaseModel):
    id: int
    name: str
    logo_url: Optional[str]
    primary_color: Optional[str]
    secondary_color: Optional[str]
    tertiary_color: Optional[str]
    elo: float
    attack_strength: float
    defense_strength: float
    recent_form_points: float
    recent_results: list[str]
    split_results: list[str]
    goals_for_per_match: float
    goals_against_per_match: float


class TeamBestSeason(BaseModel):
    team_id: int
    team_name: str
    season: str
    matches_played: int
    points: int
    wins: int
    draws: int
    losses: int
    goals_for: int
    goals_against: int
    goal_difference: int
    points_per_match: float


class PredictionResponse(BaseModel):
    league_code: str
    home_team: TeamSnapshot
    away_team: TeamSnapshot
    home_win_probability: float
    draw_probability: float
    away_win_probability: float
    expected_home_goals: float
    expected_away_goals: float
    most_likely_scoreline: ScorelineProbability
    top_scorelines: list[ScorelineProbability]
    probability_grid: list[ScorelineProbability]
    best_seasons: list[TeamBestSeason]
    explanation: str
