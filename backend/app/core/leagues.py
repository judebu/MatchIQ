from dataclasses import dataclass


@dataclass(frozen=True)
class LeagueConfig:
    code: str
    name: str
    country: str
    football_data_code: str
    enabled: bool = False


LEAGUES: dict[str, LeagueConfig] = {
    "EPL": LeagueConfig("EPL", "Premier League", "England", "E0", True),
    "FWC": LeagueConfig("FWC", "FIFA World Cup 2026", "International", "INTL", True),
    "LL": LeagueConfig("LL", "La Liga", "Spain", "SP1"),
    "BL": LeagueConfig("BL", "Bundesliga", "Germany", "D1"),
    "SA": LeagueConfig("SA", "Serie A", "Italy", "I1"),
    "L1": LeagueConfig("L1", "Ligue 1", "France", "F1"),
    "UCL": LeagueConfig("UCL", "UEFA Champions League", "Europe", "CL"),
}


def season_code(start_year: int) -> str:
    return f"{str(start_year)[-2:]}{str(start_year + 1)[-2:]}"


def football_data_csv_url(league_code: str, start_year: int) -> str:
    league = LEAGUES[league_code]
    return f"https://www.football-data.co.uk/mmz4281/{season_code(start_year)}/{league.football_data_code}.csv"
