import type { League, Prediction, Team } from "@/lib/types";

function apiPath(path: string) {
  return `/api/backend${path.replace(/^\/api/, "")}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(apiPath(path), {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown network error";
    throw new Error(`Could not reach the MatchIQ API. ${message}`);
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.detail ?? `Request failed with ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function getLeagues(): Promise<League[]> {
  return request<League[]>("/api/leagues");
}

export function getTeams(leagueCode: string, season?: string): Promise<Team[]> {
  const params = new URLSearchParams({ league_code: leagueCode });
  if (season) params.set("season", season);
  return request<Team[]>(`/api/teams?${params.toString()}`);
}

export function getSeasons(leagueCode: string): Promise<string[]> {
  return request<string[]>(`/api/seasons?league_code=${leagueCode}`);
}

export function predictMatch(
  leagueCode: string,
  homeTeamId: number,
  awayTeamId: number,
  season?: string,
): Promise<Prediction> {
  return request<Prediction>("/api/predict", {
    method: "POST",
    body: JSON.stringify({
      league_code: leagueCode,
      home_team_id: homeTeamId,
      away_team_id: awayTeamId,
      season: season || null,
    }),
  });
}

export type ProfitEntry = {
  entry_date: string;
  amount: number;
};

export type ProfitEntriesResponse = {
  year: number;
  entries: ProfitEntry[];
};

export function getProfitEntries(email: string, name: string | null | undefined, year: number): Promise<ProfitEntriesResponse> {
  return request<ProfitEntriesResponse>("/api/profit-tracker/entries", {
    method: "POST",
    body: JSON.stringify({ email, name, year }),
  });
}

export function syncProfitEntries(
  email: string,
  name: string | null | undefined,
  year: number,
  entries: ProfitEntry[],
): Promise<ProfitEntriesResponse> {
  return request<ProfitEntriesResponse>("/api/profit-tracker/entries", {
    method: "PUT",
    body: JSON.stringify({ email, name, year, entries }),
  });
}
