"use client";

import { BarChart3, HelpCircle, Scale, Swords } from "lucide-react";

import { StatCard } from "@/components/stat-card";
import { TeamLogo } from "@/components/team-logo";
import { getTeamColor } from "@/lib/team-colors";
import type { Prediction } from "@/lib/types";

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function decimalPercent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function cellTone(probability: number, maxProbability: number) {
  const intensity = maxProbability > 0 ? probability / maxProbability : 0;
  if (intensity > 0.82) return "bg-blue-950 text-white";
  if (intensity > 0.62) return "bg-blue-800 text-white";
  if (intensity > 0.42) return "bg-blue-600 text-white";
  if (intensity > 0.22) return "bg-blue-400 text-slate-950";
  if (intensity > 0.08) return "bg-blue-200 text-slate-950";
  return "bg-blue-950/10 text-white/45";
}

function clampRating(value: number) {
  return Math.max(40, Math.min(100, Math.round(value)));
}

function smoothRating(midpoint: number, spread: number, scale: number, value: number) {
  return clampRating(midpoint + Math.tanh(value / spread) * scale);
}

function attackIndexToRating(value: number) {
  return smoothRating(74, 0.65, 22, value - 1);
}

function defenseIndexToRating(value: number) {
  return smoothRating(74, 0.55, 22, 1 - value);
}

function teamRatings(team: Prediction["home_team"]) {
  const attack = attackIndexToRating(team.attack_strength);
  const defense = defenseIndexToRating(team.defense_strength);
  const form = clampRating(team.recent_form_points * 100);
  const elo = smoothRating(72, 280, 24, team.elo - 1550);
  const overall = clampRating(elo * 0.55 + attack * 0.2 + defense * 0.2 + form * 0.05);

  return [
    { label: "OVR", value: overall },
    { label: "ELO", value: elo },
    { label: "ATK", value: attack },
    { label: "DEF", value: defense },
    { label: "FORM", value: form },
  ];
}

function goalValueClass(value: number, higherIsBetter: boolean) {
  const isGood = higherIsBetter ? value >= 1 : value <= 1;
  return isGood ? "text-emerald-400" : "text-red-400";
}

function indexValueClass(value: number, lowerIsBetter: boolean) {
  const isGood = lowerIsBetter ? value < 1 : value > 1;
  return isGood ? "text-emerald-400" : "text-red-400";
}

function MetricLabel({ label, help }: { label: string; help: string }) {
  return (
    <dt className="group relative inline-flex w-fit items-center gap-1 text-white/50">
      {label}
      <HelpCircle className="h-3.5 w-3.5 text-white/35" />
      <span className="pointer-events-none absolute left-0 top-6 z-20 w-64 rounded-md border border-white/10 bg-pitch-800 p-3 text-xs leading-5 text-white/75 opacity-0 shadow-xl transition group-hover:opacity-100">
        {help}
      </span>
    </dt>
  );
}

function resultTone(result: string) {
  if (result === "W") return "bg-emerald-500/80 text-white";
  if (result === "D") return "bg-yellow-300 text-pitch-950";
  return "bg-red-400 text-white";
}

function ResultBadges({ results }: { results: string[] }) {
  if (!results.length) {
    return <span className="text-sm font-semibold text-white/35">No matches</span>;
  }

  return (
    <div className="flex flex-nowrap gap-1.5">
      {results.map((result, index) => (
        <span
          key={`${result}-${index}`}
          className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-bold ${resultTone(result)}`}
        >
          {result}
        </span>
      ))}
    </div>
  );
}

function FormSnapshotCard({
  team,
  accent,
  expectedGoals,
}: {
  team: Prediction["home_team"];
  accent: string;
  expectedGoals: number;
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.06] p-3">
      <div className="flex items-center gap-3">
        <TeamLogo name={team.name} logoUrl={team.logo_url} primaryColor={team.primary_color} size="sm" />
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-white">{team.name}</h3>
          <div className="mt-1 h-px w-28 max-w-full" style={{ backgroundColor: accent }} />
        </div>
      </div>

      <dl className="mt-4 space-y-3 text-sm">
        <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3 border-b border-white/10 pb-3">
          <dt className="text-white/45">Form</dt>
          <dd className="min-w-0"><ResultBadges results={team.recent_results} /></dd>
        </div>
        <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3">
          <dt className="text-white/45">xG</dt>
          <dd className="text-lg font-semibold text-white">{expectedGoals.toFixed(2)}</dd>
        </div>
      </dl>
    </div>
  );
}

function rankTone(index: number) {
  if (index === 0) {
    return {
      badge: "border-[#ffd166] bg-[#ffd166]/55 text-[#fff4c7] shadow-[0_0_18px_rgba(255,209,102,0.32)]",
      row: "",
      style: { backgroundColor: "rgba(255, 209, 102, 0.24)", borderColor: "rgba(255, 209, 102, 0.78)" },
    };
  }
  if (index === 1) {
    return {
      badge: "border-[#c8d0d8]/75 bg-[#c8d0d8]/24 text-[#f1f5f9] shadow-[0_0_14px_rgba(200,208,216,0.18)]",
      row: "",
      style: { backgroundColor: "rgba(200, 208, 216, 0.14)", borderColor: "rgba(200, 208, 216, 0.45)" },
    };
  }
  if (index === 2) {
    return {
      badge: "border-[#d98b3a] bg-[#d98b3a]/52 text-[#ffd0a0] shadow-[0_0_18px_rgba(217,139,58,0.28)]",
      row: "",
      style: { backgroundColor: "rgba(217, 139, 58, 0.22)", borderColor: "rgba(217, 139, 58, 0.78)" },
    };
  }
  return {
    badge: "border-white/10 bg-white/10 text-white/65",
    row: "border-white/10 bg-white/[0.06]",
    style: undefined,
  };
}

function getMatchupLabels(isNeutralMatch: boolean) {
  return isNeutralMatch
    ? {
        first: "Team 1",
        second: "Team 2",
        firstShort: "T1",
        firstGoals: "Team 1 goals",
        secondGoals: "Team 2 goals",
        firstOutcomeSuffix: "",
        secondOutcomeSuffix: "",
      }
    : {
        first: "Home",
        second: "Away",
        firstShort: "H",
        firstGoals: "Home goals",
        secondGoals: "Away goals",
        firstOutcomeSuffix: " at home",
        secondOutcomeSuffix: " away",
      };
}

export function PredictionDashboard({ prediction }: { prediction: Prediction }) {
  const homeColor = prediction.home_team.primary_color ?? getTeamColor(prediction.home_team.name, "#4f8cff");
  const awayColor = prediction.away_team.primary_color ?? getTeamColor(prediction.away_team.name, "#38bdf8");
  const isNeutralMatch = prediction.league_code === "FWC";
  const labels = getMatchupLabels(isNeutralMatch);
  const outcomeCards = [
    {
      key: "home",
      outcome: "WIN",
      probability: prediction.home_win_probability,
      sentence: `${prediction.home_team.name} has a ${percent(prediction.home_win_probability)} chance to win${labels.firstOutcomeSuffix}`,
      outcomeClassName: "text-emerald-400",
    },
    {
      key: "draw",
      outcome: "DRAW",
      probability: prediction.draw_probability,
      sentence: `The match has a ${percent(prediction.draw_probability)} chance to end in a draw`,
      outcomeClassName: "text-signal-amber",
    },
    {
      key: "away",
      outcome: "WIN",
      probability: prediction.away_win_probability,
      sentence: `${prediction.away_team.name} has a ${percent(prediction.away_win_probability)} chance to win${labels.secondOutcomeSuffix}`,
      outcomeClassName: "text-emerald-400",
    },
  ];
  const mostLikelyOutcome = outcomeCards.reduce((best, card) => (card.probability > best.probability ? card : best));

  const scorelineGrid = prediction.probability_grid.filter((score) => score.home_goals <= 5 && score.away_goals <= 5);
  const maxGridProbability = Math.max(...scorelineGrid.map((score) => score.probability));
  const homeGoalRows = [0, 1, 2, 3, 4, 5];
  const awayGoalColumns = [0, 1, 2, 3, 4, 5];
  const homeRatings = teamRatings(prediction.home_team);
  const awayRatings = teamRatings(prediction.away_team);
  const bestSeasons = prediction.best_seasons ?? [];
  const historicalRecordTitle = isNeutralMatch ? "International record" : "All-time season peak";
  const historicalRecordEyebrow = isNeutralMatch ? "Historical matches" : "Best season";

  return (
    <section className="mt-8 space-y-6 pb-20">
      <div className="grid gap-4 md:grid-cols-4">
        {outcomeCards.map((card) => {
          const isMostLikely = card.key === mostLikelyOutcome.key;
          const highlightColor = card.key === "draw" ? "#f4c95d" : "#78f0a1";
          return (
            <div
              key={card.key}
              className={`rounded-lg border p-5 transition ${isMostLikely ? "" : "border-white/10 bg-white/[0.055]"}`}
              style={
                isMostLikely
                  ? {
                      borderColor: highlightColor,
                      backgroundColor: `${highlightColor}1f`,
                      boxShadow: `0 0 0 2px ${highlightColor}42`,
                    }
                  : undefined
              }
            >
              <div className="flex items-center justify-between gap-3">
                <p className={`text-sm font-bold tracking-[0.18em] ${card.outcomeClassName}`}>{card.outcome}</p>
                {isMostLikely ? (
                  <span className="rounded-md bg-[#78f0a1] px-2 py-1 text-xs font-bold text-pitch-950">
                    Most likely
                  </span>
                ) : null}
              </div>
              <p className="mt-4 text-3xl font-semibold tracking-normal text-white">{percent(card.probability)}</p>
              <p className="mt-2 text-sm leading-5 text-white/60">{card.sentence}</p>
            </div>
          );
        })}
        <StatCard
          label="Predicted score"
          value={prediction.most_likely_scoreline.scoreline}
          detail={`${decimalPercent(prediction.most_likely_scoreline.probability)} chance of this scoreline occurring`}
          accent="red"
        />
      </div>

      <div className="rounded-lg border border-white/10 bg-pitch-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-signal-green">Scoreline probability matrix</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">
              {prediction.home_team.name} vs {prediction.away_team.name}
            </h2>
          </div>
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-md border border-white/10 bg-white/[0.045] px-4 py-3">
              <p className="text-white/50">{prediction.home_team.name} xG</p>
              <p className="mt-1 text-2xl font-semibold text-white">{prediction.expected_home_goals.toFixed(2)}</p>
            </div>
            <div className="rounded-md border border-white/10 bg-white/[0.045] px-4 py-3">
              <p className="text-white/50">{prediction.away_team.name} xG</p>
              <p className="mt-1 text-2xl font-semibold text-white">{prediction.expected_away_goals.toFixed(2)}</p>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-white/10 bg-black/20 p-4">
          <div className="overflow-x-auto">
            <div className="grid min-w-[760px] grid-cols-[48px_1fr] gap-3">
              <div className="grid grid-rows-[49px_1fr]">
                <div className="rounded-t-md bg-white/[0.035]" />
                <div className="flex items-center justify-center rounded-b-md bg-white/[0.035] px-2 text-center text-xs font-semibold uppercase tracking-[0.12em] text-white/60 [writing-mode:vertical-rl] rotate-180">
                  {labels.firstGoals} by {prediction.home_team.name}
                </div>
              </div>

              <div>
                <div className="mb-3 grid grid-cols-1 text-xs text-white/60">
                  <div className="rounded-t-md border border-white/5 border-b-0 bg-white/[0.035] py-2 text-center font-semibold uppercase tracking-[0.12em]">
                    {labels.secondGoals} by {prediction.away_team.name}
                  </div>
                </div>

                <div className="grid grid-cols-[56px_repeat(6,minmax(78px,1fr))] gap-x-1 gap-y-1 text-center text-xs text-white/60">
                  <div className="rounded-md bg-white/[0.04] py-2 font-semibold">{labels.firstShort}</div>
                  {awayGoalColumns.map((goals) => (
                    <div key={goals} className="rounded-b-md bg-white/[0.04] py-2 font-semibold">
                      {goals}
                    </div>
                  ))}
                </div>

                {homeGoalRows.map((homeGoals) => (
                  <div key={homeGoals} className="mt-1 grid grid-cols-[56px_repeat(6,minmax(78px,1fr))] gap-1">
                    <div className="grid place-items-center rounded-md bg-white/[0.035] text-sm font-semibold text-white/55">
                      {homeGoals}
                    </div>
                    {awayGoalColumns.map((awayGoals) => {
                      const score = scorelineGrid.find((item) => item.home_goals === homeGoals && item.away_goals === awayGoals);
                      const probability = score?.probability ?? 0;
                      const isMostLikelyScore =
                        prediction.most_likely_scoreline.home_goals === homeGoals &&
                        prediction.most_likely_scoreline.away_goals === awayGoals;
                      return (
                        <div
                          key={`${homeGoals}-${awayGoals}`}
                          className={`grid h-16 place-items-center rounded-md border text-sm font-semibold ${
                            isMostLikelyScore ? "border-signal-green ring-2 ring-signal-green/60" : "border-white/5"
                          } ${cellTone(probability, maxGridProbability)}`}
                        >
                          {decimalPercent(probability)}
                        </div>
                      );
                    })}
                  </div>
                ))}

              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-white/10 bg-white/[0.055] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Scale className="h-6 w-6 text-signal-green" />
            <h2 className="text-2xl font-semibold text-white">Team Comparisons</h2>
          </div>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {[prediction.home_team, prediction.away_team].map((team) => (
            <div key={team.id} className="rounded-lg border border-white/10 bg-pitch-900/70 p-5">
            <div className="flex items-center gap-4">
              <TeamLogo name={team.name} logoUrl={team.logo_url} primaryColor={team.primary_color} size="lg" />
              <div>
                <h3 className="text-2xl font-semibold text-white">{team.name}</h3>
                <p className="text-sm text-white/55">Elo {team.elo}</p>
              </div>
            </div>

            <dl className="mt-6 grid gap-3 text-sm">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-md bg-white/[0.06] p-4">
                  <MetricLabel label="Elo rating" help="A rolling team rating updated after each match. A win against stronger opponents increases Elo more, and a loss against weaker opponents decreases Elo more." />
                  <dd className="mt-2 text-2xl font-semibold text-white">{team.elo}</dd>
                </div>
                <div className="rounded-md bg-white/[0.06] p-4">
                  <MetricLabel label="Recent form" help="The percentage of available points won over recent matches. For example, 50% means the team earned about half of the possible points." />
                  <dd className="mt-2 text-2xl font-semibold text-white">{percent(team.recent_form_points)}</dd>
                </div>
                <div className="rounded-md bg-white/[0.06] p-4">
                  <MetricLabel label="Goals" help="Average goals scored per match / average goals conceded per match." />
                  <dd className="mt-2 text-2xl font-semibold text-white">
                    <span className={goalValueClass(team.goals_for_per_match, true)}>{team.goals_for_per_match}</span>
                    <span className="text-white/35"> / </span>
                    <span className={goalValueClass(team.goals_against_per_match, false)}>{team.goals_against_per_match}</span>
                  </dd>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md bg-white/[0.06] p-4">
                  <MetricLabel label="Attack index" help="Scoring strength compared with the league average. Around 1.00 is league average; above 1.00 means stronger attacking output." />
                  <dd className={`mt-2 text-xl font-semibold ${indexValueClass(team.attack_strength, false)}`}>
                    {team.attack_strength.toFixed(2)}
                  </dd>
                </div>
                <div className="rounded-md bg-white/[0.06] p-4">
                  <MetricLabel label="Defense index" help="Conceding profile compared with the league average. Lower is better because it means the team concedes fewer goals than average." />
                  <dd className={`mt-2 text-xl font-semibold ${indexValueClass(team.defense_strength, true)}`}>
                    {team.defense_strength.toFixed(2)}
                  </dd>
                </div>
              </div>
            </dl>
          </div>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-white/[0.055] p-4">
          <div className="flex items-center gap-3">
            <BarChart3 className="h-5 w-5 text-signal-green" />
            <h2 className="text-xl font-semibold text-white">Top Scorelines</h2>
          </div>
          <div className="mt-4 space-y-2.5">
            {prediction.top_scorelines.map((score, index) => {
              const totalGoals = Math.max(score.home_goals + score.away_goals, 1);
              const homeShare = score.home_goals === 0 && score.away_goals === 0 ? 50 : (score.home_goals / totalGoals) * 100;
              const awayShare = score.home_goals === 0 && score.away_goals === 0 ? 50 : (score.away_goals / totalGoals) * 100;
              const tone = rankTone(index);

              return (
                <div key={score.scoreline} className={`rounded-lg border p-2.5 ${tone.row}`} style={tone.style}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-md border text-sm font-bold ${tone.badge}`}>
                        {index + 1}
                      </span>
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-white/42">Scoreline</p>
                        <p className="text-lg font-semibold text-white">{score.scoreline}</p>
                      </div>
                    </div>
                    <span className="rounded-md bg-signal-green/15 px-2.5 py-1 text-sm font-bold text-white">
                      {decimalPercent(score.probability)}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-[minmax(82px,1fr)_auto_minmax(82px,1fr)] items-center gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <TeamLogo
                        name={prediction.home_team.name}
                        logoUrl={prediction.home_team.logo_url}
                        primaryColor={prediction.home_team.primary_color}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{prediction.home_team.name}</p>
                        <p className="text-xs text-white/40">{labels.first}</p>
                      </div>
                    </div>

                    <div className="rounded-md border border-white/10 bg-black/20 px-2.5 py-1 text-base font-bold text-white">
                      {score.home_goals} - {score.away_goals}
                    </div>

                    <div className="flex min-w-0 flex-row-reverse items-center gap-2 text-right">
                      <TeamLogo
                        name={prediction.away_team.name}
                        logoUrl={prediction.away_team.logo_url}
                        primaryColor={prediction.away_team.primary_color}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{prediction.away_team.name}</p>
                        <p className="text-xs text-white/40">{labels.second}</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-[28px_1fr_28px] items-center gap-2">
                    <div className="text-right text-sm font-bold text-white">{score.home_goals}</div>
                    <div className="relative h-3.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="absolute inset-y-0 left-0"
                        style={{ width: `${homeShare}%`, backgroundColor: homeColor }}
                      />
                      <div
                        className="absolute inset-y-0 right-0"
                        style={{ width: `${awayShare}%`, backgroundColor: awayColor }}
                      />
                      <div className="absolute inset-y-0 left-1/2 w-px bg-white/35" />
                    </div>
                    <div className="text-sm font-bold text-white">{score.away_goals}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-lg border border-white/10 bg-white/[0.055] p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Swords className="h-5 w-5 text-signal-green" />
              <h2 className="text-xl font-semibold text-white">Stats Comparison</h2>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              { team: prediction.home_team, ratings: homeRatings, color: homeColor, venue: labels.first },
              { team: prediction.away_team, ratings: awayRatings, color: awayColor, venue: labels.second },
            ].map((item) => (
              <div key={item.team.id} className="rounded-lg border border-white/10 bg-white/[0.06] p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <TeamLogo name={item.team.name} logoUrl={item.team.logo_url} primaryColor={item.team.primary_color} size="sm" />
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-white">{item.team.name}</h3>
                      <p className="text-xs text-white/45">{item.venue}</p>
                    </div>
                  </div>
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-white/10 text-white" style={{ backgroundColor: item.color }}>
                    <div className="text-center leading-none">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-white/70">OVR</p>
                      <p className="mt-0.5 text-lg font-bold">{item.ratings[0].value}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {item.ratings.slice(1).map((rating) => (
                    <div key={rating.label}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-white/65">{rating.label}</span>
                        <span className="font-bold text-white">{rating.value}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full" style={{ width: `${rating.value}%`, backgroundColor: item.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-white/10 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormSnapshotCard
                team={prediction.home_team}
                accent={homeColor}
                expectedGoals={prediction.expected_home_goals}
              />
              <FormSnapshotCard
                team={prediction.away_team}
                accent={awayColor}
                expectedGoals={prediction.expected_away_goals}
              />
            </div>
          </div>

          {bestSeasons.length ? (
            <div className="mt-5 border-t border-white/10 pt-4">
              <div>
                <p className="text-sm font-medium text-white/45">{historicalRecordEyebrow}</p>
                <h3 className="mt-1 text-lg font-semibold text-white">{historicalRecordTitle}</h3>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {bestSeasons.map((season) => {
                  const team = season.team_id === prediction.home_team.id ? prediction.home_team : prediction.away_team;
                  return (
                    <div key={season.team_id} className="rounded-lg border border-white/10 bg-white/[0.06] p-3">
                      <div className="flex items-center gap-3">
                        <TeamLogo name={team.name} logoUrl={team.logo_url} primaryColor={team.primary_color} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">{team.name}</p>
                          <p className="text-xs text-white/45">
                            {isNeutralMatch ? "Record from 2022-2026" : season.season === "all" ? "All matches" : season.season}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-md bg-black/15 p-2">
                          <p className="text-xs text-white/45">Points</p>
                          <p className="mt-1 text-base font-bold text-white">{season.points}</p>
                        </div>
                        <div className="rounded-md bg-black/15 p-2">
                          <p className="text-xs text-white/45">Wins</p>
                          <p className="mt-1 text-base font-bold text-white">{season.wins}</p>
                        </div>
                        <div className="rounded-md bg-black/15 p-2">
                          <p className="text-xs text-white/45">GD</p>
                          <p className={`mt-1 text-base font-bold ${season.goal_difference >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                            {season.goal_difference > 0 ? "+" : ""}{season.goal_difference}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-white/55">
                        <div>
                          <p className="text-white/35">Goals</p>
                          <p className="mt-0.5 font-semibold text-white">{season.goals_for}</p>
                        </div>
                        <div>
                          <p className="text-white/35">Conceded</p>
                          <p className="mt-0.5 font-semibold text-white">{season.goals_against}</p>
                        </div>
                        <div>
                          <p className="text-white/35">PPM</p>
                          <p className="mt-0.5 font-semibold text-white">{season.points_per_match.toFixed(2)}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>

    </section>
  );
}
