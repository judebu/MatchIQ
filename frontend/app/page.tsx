"use client";

import { ArrowLeftRight, ListOrdered, Loader2, Search, Scale, Trophy } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";

import { PredictionDashboard } from "@/components/prediction-dashboard";
import { SiteHeader } from "@/components/site-header";
import { TeamLogo } from "@/components/team-logo";
import { getLeagues, getSeasons, getTeams, predictMatch } from "@/lib/api";
import { getLeagueFlagUrl } from "@/lib/league-flags";
import { getTeamColor } from "@/lib/team-colors";
import type { League, Prediction, Team } from "@/lib/types";

const DEFAULT_LEAGUE_CODE = "EPL";

export default function Home() {
  const [leagues, setLeagues] = useState<League[]>([]);
  const [seasons, setSeasons] = useState<string[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [leagueCode, setLeagueCode] = useState("");
  const [season, setSeason] = useState("");
  const [homeTeamId, setHomeTeamId] = useState<number | "">("");
  const [awayTeamId, setAwayTeamId] = useState<number | "">("");
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [loading, setLoading] = useState(false);
  const [simulationTick, setSimulationTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getLeagues()
      .then((items) => {
        setLeagues(items);
        setLeagueCode((current) => {
          if (items.some((league) => league.code === current)) return current;
          return getDefaultLeagueCode(items);
        });
        if (!items.length) {
          setError("No imported leagues were found in the database.");
        }
      })
      .catch((err) => {
        setLeagues([]);
        setTeams([]);
        setError(err instanceof Error ? err.message : "Could not load leagues from the database.");
      });
  }, []);

  useEffect(() => {
    if (!leagueCode) {
      return;
    }
    getSeasons(leagueCode)
      .then((items) => {
        setSeasons(items);
        setSeason((current) => {
          if (items.some((item) => item === current)) return current;
          return items[0] ?? "all";
        });
      })
      .catch((err) => {
        setSeasons([]);
        setError(err instanceof Error ? err.message : "Could not load seasons from the database.");
      });
  }, [leagueCode]);

  useEffect(() => {
    if (!leagueCode || !season) {
      return;
    }
    getTeams(leagueCode, season === "all" ? undefined : season)
      .then((items) => {
        const teamIds = new Set(items.map((team) => team.id));
        setTeams(items);
        setHomeTeamId((current) => (typeof current === "number" && teamIds.has(current) ? current : ""));
        setAwayTeamId((current) => (typeof current === "number" && teamIds.has(current) ? current : ""));
      })
      .catch((err) => {
        setTeams([]);
        setError(err instanceof Error ? err.message : "Could not load teams from the database.");
      });
  }, [leagueCode, season]);

  const selectedHome = useMemo(() => teams.find((team) => team.id === homeTeamId), [homeTeamId, teams]);
  const selectedAway = useMemo(() => teams.find((team) => team.id === awayTeamId), [awayTeamId, teams]);
  const selectedLeague = useMemo(() => leagues.find((league) => league.code === leagueCode), [leagueCode, leagues]);
  const isNeutralMatch = leagueCode === "FWC";
  const matchupLabels = getMatchupLabels(isNeutralMatch);
  const canPredict = typeof homeTeamId === "number" && typeof awayTeamId === "number" && homeTeamId !== awayTeamId;

  async function onPredict() {
    if (!canPredict) return;
    setLoading(true);
    setSimulationTick(0);
    setError(null);
    try {
      const result = await predictMatch(leagueCode, homeTeamId, awayTeamId, season === "all" ? undefined : season);
      await waitForMinimumLoad();
      setPrediction(result);
    } catch (err) {
      setPrediction(null);
      setError(err instanceof Error ? err.message : "Prediction failed");
    } finally {
      setLoading(false);
    }
  }

  function waitForMinimumLoad() {
    return new Promise((resolve) => window.setTimeout(resolve, 4200));
  }

  useEffect(() => {
    if (!loading) return;
    const interval = window.setInterval(() => {
      setSimulationTick((tick) => tick + 1);
    }, 40);
    return () => window.clearInterval(interval);
  }, [loading]);

  useEffect(() => {
    if (!loading && !prediction) return;
    resultsRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "start",
    });
  }, [loading, prediction]);

  function parseTeamId(value: string) {
    return value ? Number(value) : "";
  }

  function onLeagueChange(value: string) {
    setLeagueCode(value);
    setPrediction(null);
    setHomeTeamId("");
    setAwayTeamId("");
    setSeason("");
    setSeasons([]);
    setTeams([]);
  }

  function swapTeams() {
    setHomeTeamId(awayTeamId);
    setAwayTeamId(homeTeamId);
    setPrediction(null);
  }

  const heroStats = [
    { label: "Win probabilities", icon: Trophy },
    { label: "Scoreline ranges", icon: ListOrdered },
    { label: "Team comparison", icon: Scale },
  ];

  return (
    <main className="min-h-screen bg-pitch-950">
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
        <SiteHeader />

        <section className="grid grid-cols-1 items-start gap-6 py-8 sm:py-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          <div className="flex min-w-0 flex-col lg:pt-5">
            <h1 className="max-w-3xl text-4xl font-semibold tracking-normal text-white sm:text-5xl">
              Predict the next big game using <span className="text-signal-green">math.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-white/68">
              Choose a league, pick two teams, and generate a math based game projection. Stop guessing when making predictions, and start using real data to make better sports betting decisions.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-2 text-xs sm:text-sm">
              {heroStats.map((item) => (
                <div key={item.label} className="min-w-0 rounded-lg border border-white/10 bg-white/[0.055] break-words p-2 text-white/72 sm:p-3">
                  <item.icon className="mb-3 h-5 w-5 text-signal-green" />
                  {item.label}
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0 rounded-lg border border-white/10 bg-pitch-900/88 p-3 sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-white">Build a prediction</h2>
                <p className="mt-1 text-sm text-white/55">Choose a league and teams to get started.</p>
              </div>
              <Search className="h-5 w-5 text-signal-green" />
            </div>

            <div className="mt-6 grid gap-4">
              <label className="grid min-w-0 gap-2">
                <span className="text-sm text-white/65">League</span>
                <div className="relative">
                  <LeagueFlag league={selectedLeague} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={leagueCode}
                    onChange={(event) => onLeagueChange(event.target.value)}
                    className="h-12 w-full rounded-md border border-white/10 bg-pitch-800 px-3 pl-12 text-white outline-none ring-signal-green/40 transition focus:ring-2"
                  >
                    {!leagues.length ? <option value="">No leagues available</option> : null}
                    {leagues.map((league) => (
                      <option key={league.code} value={league.code}>
                        {league.name}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              <label className="grid min-w-0 gap-2">
                <span className="text-sm text-white/65">Season</span>
                <select
                  value={season}
                  onChange={(event) => {
                    setSeason(event.target.value);
                    setPrediction(null);
                  }}
                  className="h-12 w-full min-w-0 rounded-md border border-white/10 bg-pitch-800 px-3 text-white outline-none ring-signal-green/40 transition focus:ring-2"
                >
                  {seasons.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                  <option value="all">All time</option>
                </select>
              </label>

              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2 sm:gap-3">
                <label className="grid min-w-0 gap-2">
                  <span className="truncate text-xs text-white/65 sm:text-sm">{matchupLabels.first}</span>
                  <select
                    value={homeTeamId}
                    onChange={(event) => setHomeTeamId(parseTeamId(event.target.value))}
                    className="h-12 w-full min-w-0 rounded-md border border-white/10 bg-pitch-800 px-2.5 text-sm text-white outline-none ring-signal-green/40 transition focus:ring-2 sm:px-3 sm:text-base"
                  >
                    <option value="">{matchupLabels.selectFirst}</option>
                    {!teams.length && leagueCode ? <option value="" disabled>Loading teams...</option> : null}
                    {teams.map((team) => (
                      <option key={team.id} value={team.id} disabled={team.id === awayTeamId}>
                        {team.name}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={swapTeams}
                  disabled={!homeTeamId && !awayTeamId}
                  aria-label="Swap home and away teams"
                  title="Swap teams"
                  className="flex h-12 w-10 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.055] text-white/75 transition hover:border-signal-green/45 hover:bg-signal-green/10 hover:text-white disabled:cursor-not-allowed disabled:border-white/8 disabled:bg-white/[0.025] disabled:text-white/25 sm:w-12"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>

                <label className="grid min-w-0 gap-2">
                  <span className="truncate text-xs text-white/65 sm:text-sm">{matchupLabels.second}</span>
                  <select
                    value={awayTeamId}
                    onChange={(event) => setAwayTeamId(parseTeamId(event.target.value))}
                    className="h-12 w-full min-w-0 rounded-md border border-white/10 bg-pitch-800 px-2.5 text-sm text-white outline-none ring-signal-green/40 transition focus:ring-2 sm:px-3 sm:text-base"
                  >
                    <option value="">{matchupLabels.selectSecond}</option>
                    {!teams.length && leagueCode ? <option value="" disabled>Loading teams...</option> : null}
                    {teams.map((team) => (
                      <option key={team.id} value={team.id} disabled={team.id === homeTeamId}>
                        {team.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-2 rounded-lg border border-white/10 bg-white/[0.045] p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
                <TeamPreview team={selectedHome} label={isNeutralMatch ? "Team 1" : "Home"} />
                <div className="text-center text-sm uppercase tracking-[0.2em] text-white/35">vs</div>
                <TeamPreview team={selectedAway} label={isNeutralMatch ? "Team 2" : "Away"} alignRight />
              </div>

              {error ? (
                <div className="rounded-md border border-signal-red/30 bg-signal-red/10 p-3 text-sm text-signal-red">
                  {error}
                </div>
              ) : null}

              <button
                type="button"
                disabled={!canPredict || loading}
                onClick={onPredict}
                className="flex h-12 items-center justify-center gap-2 rounded-md bg-signal-green px-5 font-semibold text-pitch-950 transition hover:bg-[#76a3ff] disabled:cursor-not-allowed disabled:bg-white/12 disabled:text-white/35"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                <span className="text-base uppercase tracking-[0.12em]">Predict Match</span>
              </button>
            </div>
          </div>
        </section>

        <div ref={resultsRef} className="min-w-0 scroll-mt-4">
          {loading ? (
            <PredictionLoading
              tick={simulationTick}
              homeTeam={selectedHome}
              awayTeam={selectedAway}
              labels={matchupLabels}
            />
          ) : null}
          {!loading && prediction ? <PredictionDashboard prediction={prediction} /> : null}
          {!loading && !prediction ? <EmptyState /> : null}
        </div>
      </div>
    </main>
  );
}

function getDefaultLeagueCode(leagues: League[]) {
  return (
    leagues.find((league) => league.code === DEFAULT_LEAGUE_CODE)?.code ??
    leagues.find((league) => league.name.toLowerCase() === "premier league")?.code ??
    leagues[0]?.code ??
    ""
  );
}

function getMatchupLabels(isNeutralMatch: boolean) {
  return isNeutralMatch
    ? {
        first: "Team 1",
        second: "Team 2",
        selectFirst: "Select first team",
        selectSecond: "Select second team",
        firstInput: "Team 1 input",
        secondInput: "Team 2 input",
      }
    : {
        first: "Home team",
        second: "Away team",
        selectFirst: "Select home team",
        selectSecond: "Select away team",
        firstInput: "Home input",
        secondInput: "Away input",
      };
}

function LeagueFlag({ league, className = "" }: { league?: League; className?: string }) {
  const flagUrl = getLeagueFlagUrl(league);

  if (!flagUrl || !league) {
    return (
      <span
        aria-hidden="true"
        className={`grid h-6 w-8 place-items-center rounded-sm border border-white/10 bg-white/[0.06] text-[10px] font-semibold text-white/45 ${className}`}
      >
        --
      </span>
    );
  }

  return (
    <span className={`overflow-hidden rounded-sm border border-white/15 bg-white/10 shadow-sm ${className}`}>
      <Image src={flagUrl} alt={`${league.country} flag`} width={32} height={24} className="h-6 w-8 object-cover" />
    </span>
  );
}

function TeamPreview({ team, label, alignRight = false }: { team?: Team; label: string; alignRight?: boolean }) {
  return (
    <div className={`flex min-w-0 items-center gap-2 ${alignRight ? "sm:flex-row-reverse sm:text-right" : ""}`}>
      <TeamLogo name={team?.name ?? label} logoUrl={team?.logo_url} primaryColor={team?.primary_color} />
      <div className="min-w-0">
        <p className="text-sm text-white/45">{label}</p>
        <p className="break-words text-sm font-semibold text-white">{team?.name ?? "Select a team"}</p>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <section className="rounded-lg border border-white/10 bg-white/[0.035] p-4 text-center sm:p-6">
      <div className="mx-auto max-w-2xl">
        <p className="text-sm font-medium text-signal-green">Awaiting selection</p>
        <h2 className="mt-2 text-xl font-semibold text-white">Prediction results will appear here</h2>
        <p className="mt-2 text-sm leading-6 text-white/58">
          Select teams to generate a data backed prediction of the match outcome.
        </p>
      </div>
    </section>
  );
}

function PredictionLoading({
  tick,
  homeTeam,
  awayTeam,
  labels,
}: {
  tick: number;
  homeTeam?: Team;
  awayTeam?: Team;
  labels: ReturnType<typeof getMatchupLabels>;
}) {
  const homeName = homeTeam?.name ?? "Home";
  const awayName = awayTeam?.name ?? "Away";
  const homeColor = homeTeam?.primary_color ?? getTeamColor(homeName, "#4f8cff");
  const awayColor = awayTeam?.primary_color ?? getTeamColor(awayName, "#38bdf8");
  const scoreSamples = [
    "0-0",
    "1-0",
    "0-1",
    "1-1",
    "2-1",
    "1-2",
    "2-0",
    "0-2",
    "2-2",
    "3-1",
    "1-3",
    "3-2",
    "2-3",
    "4-1",
    "1-4",
    "4-2",
    "2-4",
    "5-2",
    "2-5",
    "5-4",
  ];
  const scoreProbe = scoreSamples[Math.floor(tick / 3) % scoreSamples.length];
  const processed = Math.min(10000, tick * 100);
  const progressPercent = Math.round((processed / 10000) * 100);
  const progressDegrees = (progressPercent / 100) * 360;
  const [sampleHomeGoals, sampleAwayGoals] = scoreProbe.split("-").map(Number);
  const totalSampleGoals = sampleHomeGoals + sampleAwayGoals;
  const homeStreamShare = totalSampleGoals === 0 ? 50 : (sampleHomeGoals / totalSampleGoals) * 100;
  const awayStreamShare = 100 - homeStreamShare;
  const outcomeProbe =
    sampleHomeGoals > sampleAwayGoals ? `${homeName} win` : sampleHomeGoals < sampleAwayGoals ? `${awayName} win` : "draw";
  const outcomeClassName =
    sampleHomeGoals === sampleAwayGoals ? "text-signal-amber" : sampleHomeGoals > sampleAwayGoals ? "text-emerald-400" : "text-red-400";

  return (
    <section className="overflow-hidden rounded-lg border border-signal-green/30 bg-white/[0.055] p-3 sm:p-5">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3 sm:gap-4">
          <div
            role="progressbar"
            aria-label="Simulation progress"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full p-1 transition-[background] duration-75"
            style={{
              background: `conic-gradient(#4f8cff ${progressDegrees}deg, rgba(255,255,255,0.12) ${progressDegrees}deg)`,
            }}
          >
            <div className="grid h-full w-full place-items-center rounded-full bg-pitch-950 text-xs font-bold tabular-nums text-signal-green">
              {progressPercent}%
            </div>
          </div>
          <div className="min-w-0 py-2 sm:px-4">
            <h2 className="relative inline-block text-xl font-semibold leading-tight text-white sm:text-2xl">
              <span>Simulating All Possible </span>
              <span className="matchiq-generating-word text-signal-green">Outcomes</span>
            </h2>
            <p className="mt-1 text-xl font-semibold sm:text-2xl">
              <span className="text-white">{processed.toLocaleString()}</span>
              <span className="text-signal-green"> / 10,000</span>
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center">
        <div className="rounded-lg border border-white/10 bg-pitch-900/80 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-white/40">{labels.firstInput}</p>
          <div className="mt-3 flex items-center gap-3">
            <TeamLogo name={homeName} logoUrl={homeTeam?.logo_url} primaryColor={homeTeam?.primary_color} />
            <div>
              <p className="font-semibold text-white">{homeName}</p>
            </div>
          </div>
        </div>

        <div className="rounded-md border border-signal-green/30 bg-black/30 px-4 py-3 text-center">
          <p className="text-xs uppercase tracking-[0.18em] text-white/40">Processing sample</p>
          <p className="mt-1 text-2xl font-bold text-white">{scoreProbe}</p>
          <p className={`mt-1 text-xs font-semibold uppercase tracking-[0.16em] ${outcomeClassName}`}>{outcomeProbe}</p>
        </div>

        <div className="rounded-lg border border-white/10 bg-pitch-900/80 p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-white/40">{labels.secondInput}</p>
          <div className="mt-3 flex items-center gap-3">
            <TeamLogo name={awayName} logoUrl={awayTeam?.logo_url} primaryColor={awayTeam?.primary_color} />
            <div>
              <p className="font-semibold text-white">{awayName}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-md border border-white/10 bg-white/[0.035] p-3">
        <div className="h-4 overflow-hidden rounded-full bg-white/10">
          <div className="relative h-full">
            <div
              className="absolute inset-y-0 left-0"
              style={{ width: `${homeStreamShare}%`, backgroundColor: homeColor }}
            />
            <div
              className="absolute inset-y-0 right-0"
              style={{ width: `${awayStreamShare}%`, backgroundColor: awayColor }}
            />
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/30" />
          </div>
        </div>
      </div>
    </section>
  );
}
