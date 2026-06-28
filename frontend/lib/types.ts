export type League = {
  code: string;
  name: string;
  country: string;
  enabled: boolean;
};

export type Team = {
  id: number;
  name: string;
  short_name: string;
  logo_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  tertiary_color: string | null;
};

export type ScorelineProbability = {
  scoreline: string;
  home_goals: number;
  away_goals: number;
  probability: number;
};

export type TeamSnapshot = {
  id: number;
  name: string;
  logo_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  tertiary_color: string | null;
  elo: number;
  attack_strength: number;
  defense_strength: number;
  recent_form_points: number;
  recent_results: string[];
  split_results: string[];
  goals_for_per_match: number;
  goals_against_per_match: number;
};

export type TeamBestSeason = {
  team_id: number;
  team_name: string;
  season: string;
  matches_played: number;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  goals_for: number;
  goals_against: number;
  goal_difference: number;
  points_per_match: number;
};

export type Prediction = {
  league_code: string;
  home_team: TeamSnapshot;
  away_team: TeamSnapshot;
  home_win_probability: number;
  draw_probability: number;
  away_win_probability: number;
  expected_home_goals: number;
  expected_away_goals: number;
  most_likely_scoreline: ScorelineProbability;
  top_scorelines: ScorelineProbability[];
  probability_grid: ScorelineProbability[];
  best_seasons?: TeamBestSeason[];
  explanation: string;
};
