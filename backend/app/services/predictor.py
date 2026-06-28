from __future__ import annotations

from dataclasses import dataclass
from datetime import date

import numpy as np
from scipy.stats import poisson
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.domain import League, Match, Team
from app.schemas.prediction import PredictionResponse, ScorelineProbability, TeamBestSeason, TeamSnapshot
from app.services.elo import DEFAULT_ELO, HOME_ADVANTAGE_ELO, expected_score


WORLD_CUP_RECENT_SEASON = "2022-current"
WORLD_CUP_RECENT_START = date(2022, 1, 1)
INTERNATIONAL_OPPONENT_ELO_SCALE = 250
INTERNATIONAL_ELO_MULTIPLIER_SCALE = 2.0
INTERNATIONAL_STRENGTH_EXPONENT = 0.5


@dataclass(frozen=True)
class Strength:
    elo: float
    attack: float
    defense: float
    recent_points: float
    gf_per_match: float
    ga_per_match: float
    average_opponent_elo: float = DEFAULT_ELO


def latest_elo(matches: list[Match], team_id: int) -> float:
    team_matches = [m for m in matches if m.home_team_id == team_id or m.away_team_id == team_id]
    if not team_matches:
        return DEFAULT_ELO
    last = max(team_matches, key=lambda match: match.match_date)
    return last.home_elo_post if last.home_team_id == team_id else last.away_elo_post


def recent_form(matches: list[Match], team_id: int, limit: int = 6) -> float:
    recent = sorted(
        [m for m in matches if m.home_team_id == team_id or m.away_team_id == team_id],
        key=lambda match: match.match_date,
        reverse=True,
    )[:limit]
    if not recent:
        return 0.0
    points = 0
    for match in recent:
        is_home = match.home_team_id == team_id
        gf = match.home_goals if is_home else match.away_goals
        ga = match.away_goals if is_home else match.home_goals
        points += 3 if gf > ga else 1 if gf == ga else 0
    return points / (len(recent) * 3)


def match_result(match: Match, team_id: int) -> str:
    is_home = match.home_team_id == team_id
    gf = match.home_goals if is_home else match.away_goals
    ga = match.away_goals if is_home else match.home_goals
    if gf > ga:
        return "W"
    if gf == ga:
        return "D"
    return "L"


def recent_results(matches: list[Match], team_id: int, limit: int = 5, venue: str | None = None) -> list[str]:
    team_matches = [m for m in matches if m.home_team_id == team_id or m.away_team_id == team_id]
    if venue == "home":
        team_matches = [m for m in team_matches if m.home_team_id == team_id]
    elif venue == "away":
        team_matches = [m for m in team_matches if m.away_team_id == team_id]
    recent = sorted(team_matches, key=lambda match: match.match_date, reverse=True)[:limit]
    return [match_result(match, team_id) for match in recent]


def calculate_strength(matches: list[Match], team_id: int, league_home_avg: float, league_away_avg: float) -> Strength:
    home_matches = [m for m in matches if m.home_team_id == team_id]
    away_matches = [m for m in matches if m.away_team_id == team_id]
    all_matches = home_matches + away_matches
    if not all_matches:
        return Strength(DEFAULT_ELO, 1.0, 1.0, 0.0, 0.0, 0.0)

    home_gf = np.mean([m.home_goals for m in home_matches]) if home_matches else league_home_avg
    away_gf = np.mean([m.away_goals for m in away_matches]) if away_matches else league_away_avg
    home_ga = np.mean([m.away_goals for m in home_matches]) if home_matches else league_away_avg
    away_ga = np.mean([m.home_goals for m in away_matches]) if away_matches else league_home_avg

    attack = float(((home_gf / league_home_avg) + (away_gf / league_away_avg)) / 2)
    defense = float(((home_ga / league_away_avg) + (away_ga / league_home_avg)) / 2)
    total_gf = sum(m.home_goals for m in home_matches) + sum(m.away_goals for m in away_matches)
    total_ga = sum(m.away_goals for m in home_matches) + sum(m.home_goals for m in away_matches)

    return Strength(
        elo=latest_elo(matches, team_id),
        attack=max(0.35, attack),
        defense=max(0.35, defense),
        recent_points=recent_form(matches, team_id),
        gf_per_match=total_gf / len(all_matches),
        ga_per_match=total_ga / len(all_matches),
    )


def calculate_neutral_strength(
    matches: list[Match],
    team_id: int,
    neutral_goal_avg: float,
    average_competition_elo: float,
) -> Strength:
    team_matches = [m for m in matches if m.home_team_id == team_id or m.away_team_id == team_id]
    if not team_matches:
        return Strength(DEFAULT_ELO, 1.0, 1.0, 0.0, 0.0, 0.0)

    adjusted_goals_for = []
    adjusted_goals_against = []
    raw_goals_for = []
    raw_goals_against = []
    opponent_elos = []
    for match in team_matches:
        is_home = match.home_team_id == team_id
        goals_for = match.home_goals if is_home else match.away_goals
        goals_against = match.away_goals if is_home else match.home_goals
        opponent_elo = match.away_elo_pre if is_home else match.home_elo_pre
        opponent_quality = 2 ** ((opponent_elo - average_competition_elo) / INTERNATIONAL_OPPONENT_ELO_SCALE)
        raw_goals_for.append(goals_for)
        raw_goals_against.append(goals_against)
        adjusted_goals_for.append(goals_for * opponent_quality)
        adjusted_goals_against.append(goals_against / opponent_quality)
        opponent_elos.append(opponent_elo)

    gf_per_match = float(np.mean(raw_goals_for))
    ga_per_match = float(np.mean(raw_goals_against))
    average_opponent_elo = float(np.mean(opponent_elos)) if opponent_elos else average_competition_elo

    return Strength(
        elo=latest_elo(matches, team_id),
        attack=max(0.35, float(np.mean(adjusted_goals_for)) / neutral_goal_avg),
        defense=max(0.35, float(np.mean(adjusted_goals_against)) / neutral_goal_avg),
        recent_points=recent_form(matches, team_id),
        gf_per_match=gf_per_match,
        ga_per_match=ga_per_match,
        average_opponent_elo=average_opponent_elo,
    )


def score_grid(home_xg: float, away_xg: float, max_goals: int = 7) -> list[ScorelineProbability]:
    grid: list[ScorelineProbability] = []
    for home_goals in range(max_goals + 1):
        for away_goals in range(max_goals + 1):
            probability = float(poisson.pmf(home_goals, home_xg) * poisson.pmf(away_goals, away_xg))
            grid.append(
                ScorelineProbability(
                    scoreline=f"{home_goals}-{away_goals}",
                    home_goals=home_goals,
                    away_goals=away_goals,
                    probability=probability,
                )
            )
    return sorted(grid, key=lambda item: item.probability, reverse=True)


def monte_carlo(home_xg: float, away_xg: float, runs: int) -> tuple[float, float, float]:
    rng = np.random.default_rng(seed=42)
    home_scores = rng.poisson(home_xg, runs)
    away_scores = rng.poisson(away_xg, runs)
    home_wins = np.mean(home_scores > away_scores)
    draws = np.mean(home_scores == away_scores)
    away_wins = np.mean(home_scores < away_scores)
    return float(home_wins), float(draws), float(away_wins)


def dampen_strength(value: float, exponent: float = INTERNATIONAL_STRENGTH_EXPONENT) -> float:
    return float(value**exponent)


def best_season_snapshot(matches: list[Match], team: Team) -> TeamBestSeason:
    season_stats: dict[str, dict[str, int]] = {}
    for match in matches:
        if match.home_team_id != team.id and match.away_team_id != team.id:
            continue

        stats = season_stats.setdefault(
            match.season,
            {
                "matches_played": 0,
                "points": 0,
                "wins": 0,
                "draws": 0,
                "losses": 0,
                "goals_for": 0,
                "goals_against": 0,
            },
        )
        is_home = match.home_team_id == team.id
        goals_for = match.home_goals if is_home else match.away_goals
        goals_against = match.away_goals if is_home else match.home_goals

        stats["matches_played"] += 1
        stats["goals_for"] += goals_for
        stats["goals_against"] += goals_against
        if goals_for > goals_against:
            stats["points"] += 3
            stats["wins"] += 1
        elif goals_for == goals_against:
            stats["points"] += 1
            stats["draws"] += 1
        else:
            stats["losses"] += 1

    if not season_stats:
        return TeamBestSeason(
            team_id=team.id,
            team_name=team.name,
            season="N/A",
            matches_played=0,
            points=0,
            wins=0,
            draws=0,
            losses=0,
            goals_for=0,
            goals_against=0,
            goal_difference=0,
            points_per_match=0.0,
        )

    season, stats = max(
        season_stats.items(),
        key=lambda item: (
            item[1]["points"],
            item[1]["goals_for"] - item[1]["goals_against"],
            item[1]["goals_for"],
            item[0],
        ),
    )
    goal_difference = stats["goals_for"] - stats["goals_against"]
    return TeamBestSeason(
        team_id=team.id,
        team_name=team.name,
        season=season,
        matches_played=stats["matches_played"],
        points=stats["points"],
        wins=stats["wins"],
        draws=stats["draws"],
        losses=stats["losses"],
        goals_for=stats["goals_for"],
        goals_against=stats["goals_against"],
        goal_difference=goal_difference,
        points_per_match=round(stats["points"] / stats["matches_played"], 2),
    )


def predict_match(
    db: Session,
    league_code: str,
    home_team_id: int,
    away_team_id: int,
    runs: int,
    season: str | None = None,
) -> PredictionResponse:
    league = db.scalar(select(League).where(League.code == league_code))
    if not league:
        raise ValueError("League not found. Import data before requesting predictions.")
    home_team = db.get(Team, home_team_id)
    away_team = db.get(Team, away_team_id)
    if not home_team or not away_team or home_team.league_id != league.id or away_team.league_id != league.id:
        raise ValueError("Both teams must exist in the selected league.")
    if home_team.id == away_team.id:
        raise ValueError("Choose two different teams.")

    league_matches_query = select(Match).where(Match.league_id == league.id)
    if league_code == "FWC" and season == WORLD_CUP_RECENT_SEASON:
        league_matches_query = league_matches_query.where(Match.match_date >= WORLD_CUP_RECENT_START)
    elif season:
        league_matches_query = league_matches_query.where(Match.season == season)

    matches = list(
        db.scalars(
            league_matches_query.where(
                or_(
                    Match.home_team_id.in_([home_team_id, away_team_id]),
                    Match.away_team_id.in_([home_team_id, away_team_id]),
                )
            ).order_by(Match.match_date)
        )
    )
    league_matches = list(db.scalars(league_matches_query))
    if len(league_matches) < 100:
        scope = f" for {season}" if season else ""
        raise ValueError(f"Not enough historical data{scope}. Choose All time or another season.")
    if not matches:
        scope = f" in {season}" if season else ""
        raise ValueError(f"Not enough data for those teams{scope}.")

    all_league_matches = league_matches

    if league_code == "FWC":
        neutral_goal_avg = float(np.mean([m.home_goals + m.away_goals for m in league_matches]) / 2)
        average_competition_elo = float(
            np.mean([elo for match in league_matches for elo in (match.home_elo_pre, match.away_elo_pre)])
        )
        league_home_avg = neutral_goal_avg
        league_away_avg = neutral_goal_avg
        home_strength = calculate_neutral_strength(matches, home_team_id, neutral_goal_avg, average_competition_elo)
        away_strength = calculate_neutral_strength(matches, away_team_id, neutral_goal_avg, average_competition_elo)
    else:
        league_home_avg = float(np.mean([m.home_goals for m in league_matches]))
        league_away_avg = float(np.mean([m.away_goals for m in league_matches]))
        home_strength = calculate_strength(matches, home_team_id, league_home_avg, league_away_avg)
        away_strength = calculate_strength(matches, away_team_id, league_home_avg, league_away_avg)

    home_advantage = 0 if league_code == "FWC" else HOME_ADVANTAGE_ELO
    elo_home_win_signal = expected_score(home_strength.elo + home_advantage, away_strength.elo)
    if league_code == "FWC":
        elo_edge = (elo_home_win_signal - 0.5) * INTERNATIONAL_ELO_MULTIPLIER_SCALE
        elo_multiplier_home = float(np.clip(1 + elo_edge, 0.65, 1.35))
        elo_multiplier_away = float(np.clip(1 - elo_edge, 0.65, 1.35))
        home_attack = dampen_strength(home_strength.attack)
        away_attack = dampen_strength(away_strength.attack)
        home_defense = dampen_strength(home_strength.defense)
        away_defense = dampen_strength(away_strength.defense)
    else:
        elo_multiplier_home = 0.85 + (elo_home_win_signal * 0.3)
        elo_multiplier_away = 1.15 - (elo_home_win_signal * 0.3)
        home_attack = home_strength.attack
        away_attack = away_strength.attack
        home_defense = home_strength.defense
        away_defense = away_strength.defense

    home_xg = league_home_avg * home_attack * away_defense * elo_multiplier_home
    away_xg = league_away_avg * away_attack * home_defense * elo_multiplier_away
    home_xg = float(np.clip(home_xg, 0.15, 4.5))
    away_xg = float(np.clip(away_xg, 0.15, 4.5))

    home_win, draw, away_win = monte_carlo(home_xg, away_xg, runs)
    grid = score_grid(home_xg, away_xg)
    top_scorelines = grid[:8]

    data_source = (
        "historical men's full international results from the open international_results dataset"
        if league_code == "FWC"
        else "historical football-data.co.uk results"
    )
    if league_code == "FWC":
        explanation = (
            f"MatchIQ imports {data_source}, recalculates Elo sequentially by match date, "
            "adjusts each international match's attacking and defensive contribution by opponent Elo, "
            "dampens raw goal-rate extremes, applies the head-to-head Elo edge to expected goals, "
            "models scorelines with independent Poisson distributions, and runs Monte Carlo simulations to estimate win, draw, and loss probabilities."
        )
    else:
        explanation = (
            f"MatchIQ imports {data_source}, recalculates Elo sequentially by match date, "
            "derives attacking and defensive strengths from each team's scoring and conceding rates against league averages, "
            "converts those strengths into expected goals, models scorelines with independent Poisson distributions, "
            "and runs Monte Carlo simulations to estimate win, draw, and loss probabilities."
        )

    return PredictionResponse(
        league_code=league_code,
        home_team=TeamSnapshot(
            id=home_team.id,
            name=home_team.name,
            logo_url=home_team.logo_url,
            primary_color=home_team.primary_color,
            secondary_color=home_team.secondary_color,
            tertiary_color=home_team.tertiary_color,
            elo=round(home_strength.elo, 1),
            attack_strength=round(home_strength.attack, 3),
            defense_strength=round(home_strength.defense, 3),
            recent_form_points=round(home_strength.recent_points, 3),
            recent_results=recent_results(matches, home_team_id),
            split_results=recent_results(matches, home_team_id, venue="home"),
            goals_for_per_match=round(home_strength.gf_per_match, 2),
            goals_against_per_match=round(home_strength.ga_per_match, 2),
        ),
        away_team=TeamSnapshot(
            id=away_team.id,
            name=away_team.name,
            logo_url=away_team.logo_url,
            primary_color=away_team.primary_color,
            secondary_color=away_team.secondary_color,
            tertiary_color=away_team.tertiary_color,
            elo=round(away_strength.elo, 1),
            attack_strength=round(away_strength.attack, 3),
            defense_strength=round(away_strength.defense, 3),
            recent_form_points=round(away_strength.recent_points, 3),
            recent_results=recent_results(matches, away_team_id),
            split_results=recent_results(matches, away_team_id, venue="away"),
            goals_for_per_match=round(away_strength.gf_per_match, 2),
            goals_against_per_match=round(away_strength.ga_per_match, 2),
        ),
        home_win_probability=round(home_win, 4),
        draw_probability=round(draw, 4),
        away_win_probability=round(away_win, 4),
        expected_home_goals=round(home_xg, 2),
        expected_away_goals=round(away_xg, 2),
        most_likely_scoreline=top_scorelines[0],
        top_scorelines=top_scorelines,
        probability_grid=grid,
        best_seasons=[
            best_season_snapshot(all_league_matches, home_team),
            best_season_snapshot(all_league_matches, away_team),
        ],
        explanation=explanation,
    )
