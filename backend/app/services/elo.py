HOME_ADVANTAGE_ELO = 65
DEFAULT_ELO = 1500.0
K_FACTOR = 28


def expected_score(rating_a: float, rating_b: float) -> float:
    return 1 / (1 + 10 ** ((rating_b - rating_a) / 400))


def actual_score(goals_for: int, goals_against: int) -> float:
    if goals_for > goals_against:
        return 1.0
    if goals_for == goals_against:
        return 0.5
    return 0.0


def margin_multiplier(goal_diff: int, rating_diff: float) -> float:
    diff = max(abs(goal_diff), 1)
    return ((diff + 1) ** 0.8) / (7.5 + 0.006 * rating_diff)


def update_elo(
    home_elo: float,
    away_elo: float,
    home_goals: int,
    away_goals: int,
    home_advantage: float = HOME_ADVANTAGE_ELO,
) -> tuple[float, float]:
    adjusted_home = home_elo + home_advantage
    home_expected = expected_score(adjusted_home, away_elo)
    home_actual = actual_score(home_goals, away_goals)
    multiplier = margin_multiplier(home_goals - away_goals, home_elo - away_elo)
    change = K_FACTOR * multiplier * (home_actual - home_expected)
    return home_elo + change, away_elo - change
