"use client";

import { Check, ChevronLeft, ChevronRight, TrendingUp, X } from "lucide-react";
import { signIn, useSession } from "next-auth/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { SiteHeader } from "@/components/site-header";
import { getProfitEntries, syncProfitEntries } from "@/lib/api";

const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const maxTrackerYear = 2026;

type ProfitData = Record<string, number>;

function currency(value: number) {
  const sign = value < 0 ? "-" : "";
  return `${sign}$${Math.abs(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function daysInMonth(year: number, monthIndex: number) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function entryKey(year: number, monthIndex: number, day: number) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function valueTone(value: number) {
  if (value > 0) return "text-emerald-400";
  if (value < 0) return "text-red-400";
  return "text-white/45";
}

function dayCellTone(value: number, hasEntry: boolean) {
  if (value > 0) return "bg-emerald-500/75";
  if (value < 0) return "bg-red-500/80";
  if (hasEntry) return "bg-white/[0.2]";
  return "bg-white/[0.075]";
}

function totalForMonth(data: ProfitData, year: number, monthIndex: number) {
  return Array.from({ length: daysInMonth(year, monthIndex) }, (_, index) => {
    return data[entryKey(year, monthIndex, index + 1)] ?? 0;
  }).reduce((total, value) => total + value, 0);
}

function popoverPositionClass(day: number) {
  const column = (day - 1) % 7;
  if (column <= 1) return "left-0";
  if (column >= 5) return "right-0";
  return "left-1/2 -translate-x-1/2";
}

export default function ProfitTrackerPage() {
  const { data: session, status } = useSession();
  const currentDate = new Date();
  const currentYear = Math.min(currentDate.getFullYear(), maxTrackerYear);
  const currentMonthIndex =
    currentDate.getFullYear() > maxTrackerYear ? 11 : currentDate.getMonth();
  const [year, setYear] = useState(() =>
    Math.min(new Date().getFullYear(), maxTrackerYear),
  );
  const [profitData, setProfitData] = useState<ProfitData>({});
  const [activeEntry, setActiveEntry] = useState<{
    monthIndex: number;
    day: number;
  } | null>(null);
  const [entryDraft, setEntryDraft] = useState("");
  const activeEntryRef = useRef<HTMLDivElement>(null);
  const [entryMode, setEntryMode] = useState<"profit" | "loss">("profit");
  const [showPreviousMonths, setShowPreviousMonths] = useState(false);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [savingEntryKey, setSavingEntryKey] = useState<string | null>(null);
  const [trackerError, setTrackerError] = useState<string | null>(null);
  const userEmail = session?.user?.email ?? null;
  const userName = session?.user?.name ?? null;

  useEffect(() => {
    if (!activeEntry) return;

    function dismissOutside(event: PointerEvent) {
      if (!activeEntryRef.current?.contains(event.target as Node)) {
        setActiveEntry(null);
      }
    }

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setActiveEntry(null);
    }

    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [activeEntry]);

  useEffect(() => {
    if (!userEmail) {
      return;
    }

    const email = userEmail;
    let cancelled = false;
    async function loadEntries() {
      setLoadingEntries(true);
      setTrackerError(null);
      try {
        const response = await getProfitEntries(email, userName, year);
        if (cancelled) return;
        const next: ProfitData = {};
        for (const entry of response.entries) {
          next[entry.entry_date] = entry.amount;
        }
        setProfitData(next);
      } catch (error) {
        if (cancelled) return;
        setProfitData({});
        setTrackerError(
          error instanceof Error
            ? error.message
            : "Could not load profit tracker entries.",
        );
      } finally {
        if (cancelled) return;
        setLoadingEntries(false);
      }
    }

    void loadEntries();
    return () => {
      cancelled = true;
    };
  }, [userEmail, userName, year]);

  const yearlyTotal = useMemo(() => {
    return monthNames.reduce(
      (total, _, monthIndex) =>
        total + totalForMonth(profitData, year, monthIndex),
      0,
    );
  }, [profitData, year]);

  const profitableDays = useMemo(() => {
    return Object.entries(profitData).filter(
      ([key, value]) => key.startsWith(`${year}-`) && value > 0,
    ).length;
  }, [profitData, year]);

  const losingDays = useMemo(() => {
    return Object.entries(profitData).filter(
      ([key, value]) => key.startsWith(`${year}-`) && value < 0,
    ).length;
  }, [profitData, year]);

  const loggedDays = useMemo(() => {
    return Object.keys(profitData).filter((key) => key.startsWith(`${year}-`))
      .length;
  }, [profitData, year]);

  const breakEvenDays = loggedDays - profitableDays - losingDays;

  const firstVisibleMonthIndex =
    year < currentYear || showPreviousMonths ? 0 : currentMonthIndex;
  const visibleMonths = monthNames
    .map((month, monthIndex) => ({ month, monthIndex }))
    .filter((item) => item.monthIndex >= firstVisibleMonthIndex);
  const previousMonthCount = year === currentYear ? currentMonthIndex : 0;

  function openEntry(monthIndex: number, day: number) {
    const key = entryKey(year, monthIndex, day);
    const hasEntry = Object.prototype.hasOwnProperty.call(profitData, key);
    const value = profitData[key] ?? 0;
    setActiveEntry({ monthIndex, day });
    setEntryDraft(hasEntry ? String(Math.abs(value)) : "");
    setEntryMode(value < 0 ? "loss" : "profit");
  }

  async function saveEntry(monthIndex: number, day: number) {
    if (!userEmail) return;
    const key = entryKey(year, monthIndex, day);
    const parsed = Number(entryDraft);
    const next = { ...profitData };
    if (entryDraft.trim() && Number.isFinite(parsed)) {
      next[key] =
        parsed < 0 || entryMode === "loss"
          ? -Math.abs(parsed)
          : Math.abs(parsed);
    } else {
      delete next[key];
    }

    setSavingEntryKey(key);
    setTrackerError(null);
    try {
      const entries = Object.entries(next)
        .filter(([key]) => key.startsWith(`${year}-`))
        .map(([entry_date, amount]) => ({ entry_date, amount }));
      const response = await syncProfitEntries(
        userEmail,
        userName,
        year,
        entries,
      );
      const synced: ProfitData = {};
      for (const entry of response.entries) {
        synced[entry.entry_date] = entry.amount;
      }
      setProfitData(synced);
      setActiveEntry(null);
    } catch (error) {
      setTrackerError(
        error instanceof Error
          ? error.message
          : "Could not save profit tracker entries.",
      );
    } finally {
      setSavingEntryKey(null);
    }
  }

  async function clearEntry(monthIndex: number, day: number) {
    if (!userEmail) return;
    const key = entryKey(year, monthIndex, day);
    const next = { ...profitData };
    delete next[key];

    setSavingEntryKey(key);
    setTrackerError(null);
    try {
      const entries = Object.entries(next)
        .filter(([entryDate]) => entryDate.startsWith(`${year}-`))
        .map(([entry_date, amount]) => ({ entry_date, amount }));
      const response = await syncProfitEntries(
        userEmail,
        userName,
        year,
        entries,
      );
      const synced: ProfitData = {};
      for (const entry of response.entries) {
        synced[entry.entry_date] = entry.amount;
      }
      setProfitData(synced);
      setActiveEntry(null);
      setEntryDraft("");
      setEntryMode("profit");
    } catch (error) {
      setTrackerError(
        error instanceof Error
          ? error.message
          : "Could not remove profit tracker entry.",
      );
    } finally {
      setSavingEntryKey(null);
    }
  }

  function updateDraft(value: string) {
    const cleaned = value
      .replace(/[^\d.-]/g, "")
      .replace(/(?!^)-/g, "")
      .replace(/(\..*)\./g, "$1");
    setEntryDraft(cleaned);
    if (cleaned.startsWith("-")) {
      setEntryMode("loss");
    } else if (cleaned.length > 0) {
      setEntryMode("profit");
    }
  }

  return (
    <main className="min-h-screen bg-pitch-950">
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
        <SiteHeader />

        <section className="py-10">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-3xl">
              <p className="text-sm font-medium text-signal-green">
                Profit & loss tracker
              </p>
              <h1 className="mt-4 text-4xl font-semibold tracking-normal text-white sm:text-5xl">
                Profit <span className="text-signal-green">tracker</span>
              </h1>
              <p className="mt-5 text-lg leading-8 text-white/64">
                Track daily sports betting profit and loss by month.
              </p>
            </div>

            {status === "authenticated" ? (
              <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.045] p-2">
                <button
                  type="button"
                  onClick={() => setYear((current) => current - 1)}
                  className="grid h-10 w-10 place-items-center rounded-md text-white/70 transition hover:bg-white/8 hover:text-white"
                  aria-label="Previous year"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <div className="min-w-24 text-center text-xl font-semibold text-white">
                  {year}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setYear((current) => Math.min(current + 1, maxTrackerYear))
                  }
                  disabled={year >= maxTrackerYear}
                  className="grid h-10 w-10 place-items-center rounded-md text-white/70 transition hover:bg-white/8 hover:text-white disabled:cursor-not-allowed disabled:text-white/20 disabled:hover:bg-transparent"
                  aria-label="Next year"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            ) : null}
          </div>

          {status !== "authenticated" ? (
            <div className="mt-10 rounded-lg border border-white/10 bg-pitch-900/80 p-6 text-center">
              <h2 className="text-2xl font-semibold text-white">
                Sign in to save your tracker
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-white/58">
                Profit tracker entries are saved to your MatchIQ account, so you
                can come back later and keep your yearly record.
              </p>
              <button
                type="button"
                onClick={() =>
                  void signIn("google", { callbackUrl: "/profit-tracker" })
                }
                className="mt-5 inline-flex h-11 items-center rounded-md bg-signal-green px-5 text-sm font-semibold text-pitch-950 transition hover:bg-[#76a3ff]"
              >
                Continue with Google
              </button>
            </div>
          ) : null}

          {trackerError ? (
            <div className="mt-6 rounded-lg border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-100">
              {trackerError}
            </div>
          ) : null}

          {status === "authenticated" ? (
            <>
              {loadingEntries ? (
                <div className="mt-10 rounded-lg border border-white/10 bg-white/[0.055] p-5 text-sm text-white/55">
                  Loading entries...
                </div>
              ) : null}

              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="min-w-0 rounded-lg border border-white/10 bg-pitch-900/80 p-3 sm:p-4">
                  <p className="text-sm font-semibold text-white/50">
                    Total P&L
                  </p>
                  <p
                    className={`mt-2 break-words text-3xl font-bold ${valueTone(yearlyTotal)}`}
                  >
                    {currency(yearlyTotal)}
                  </p>
                  <p className="mt-2 text-sm text-white/45">in {year}</p>
                </div>
                <div className="min-w-0 rounded-lg border border-white/10 bg-pitch-900/80 p-3 sm:p-4">
                  <p className="text-sm font-semibold text-white/50">
                    Logged days
                  </p>
                  <p className="mt-2 text-3xl font-bold text-white">
                    {loggedDays}
                  </p>
                  <p className="mt-2 text-sm text-white/45">
                    {profitableDays} profitable / {losingDays} losing
                    {breakEvenDays > 0 ? ` / ${breakEvenDays} break-even` : ""}
                  </p>
                </div>
                <div className="min-w-0 rounded-lg border border-white/10 bg-pitch-900/80 p-3 sm:p-4">
                  <p className="text-sm font-semibold text-white/50">
                    Average logged day
                  </p>
                  <p
                    className={`mt-2 break-words text-3xl font-bold ${valueTone(yearlyTotal)}`}
                  >
                    {currency(
                      loggedDays > 0
                        ? yearlyTotal / loggedDays
                        : 0,
                    )}
                  </p>
                  <p className="mt-2 text-sm text-white/45">
                    based on days with entries
                  </p>
                </div>
              </div>

              {previousMonthCount > 0 ? (
                <div className="mt-6 flex justify-start">
                  <button
                    type="button"
                    onClick={() => setShowPreviousMonths((current) => !current)}
                    className="rounded-md border border-white/10 bg-white/[0.045] px-4 py-2 text-sm font-semibold text-white/70 transition hover:border-signal-green/45 hover:bg-white/[0.075] hover:text-white"
                  >
                    {showPreviousMonths
                      ? "Hide previous months"
                      : `View previous months (${previousMonthCount})`}
                  </button>
                </div>
              ) : null}

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleMonths.map(({ month, monthIndex }) => {
                  const monthTotal = totalForMonth(
                    profitData,
                    year,
                    monthIndex,
                  );
                  const days = daysInMonth(year, monthIndex);
                  return (
                    <div
                      key={month}
                      className="min-w-0 rounded-lg border border-white/10 bg-white/[0.055] p-3 text-left sm:p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <h2 className="text-2xl font-semibold text-white/72">
                          {month}
                        </h2>
                        <p
                          className={`text-sm font-bold ${valueTone(monthTotal)}`}
                        >
                          {currency(monthTotal)}
                        </p>
                      </div>
                      <div className="mt-5 grid grid-cols-7 gap-1.5">
                        {Array.from({ length: 35 }, (_, index) => {
                          const day = index + 1;
                          const key = entryKey(year, monthIndex, day);
                          const hasEntry =
                            day <= days &&
                            Object.prototype.hasOwnProperty.call(
                              profitData,
                              key,
                            );
                          const value =
                            day <= days
                              ? (profitData[key] ?? 0)
                              : 0;
                          const isActive =
                            activeEntry?.monthIndex === monthIndex &&
                            activeEntry.day === day;
                          return (
                            <div
                              key={index}
                              ref={isActive ? activeEntryRef : undefined}
                              className="relative"
                            >
                              {day <= days ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isActive) setActiveEntry(null);
                                    else openEntry(monthIndex, day);
                                  }}
                                  className={`grid aspect-square w-full place-items-center rounded-[4px] text-xs font-semibold text-white/45 transition hover:ring-2 hover:ring-signal-green/70 focus:outline-none focus:ring-2 focus:ring-signal-green/70 ${dayCellTone(value, hasEntry)}`}
                                  aria-label={`${month} ${day}, ${year}: ${currency(value)}`}
                                  aria-expanded={isActive}
                                >
                                  {day}
                                </button>
                              ) : (
                                <div className="aspect-square rounded-[4px] bg-transparent" />
                              )}

                              {isActive ? (
                                <div
                                  className={`absolute top-7 z-30 w-60 rounded-lg border border-white/10 bg-pitch-900 p-3 shadow-2xl ${popoverPositionClass(day)}`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="text-sm font-semibold text-white">
                                        {new Date(year, monthIndex, day).toLocaleDateString("en-US", {
                                          weekday: "long",
                                          month: "short",
                                          day: "numeric",
                                          year: "numeric",
                                        })}
                                      </p>
                                      <p
                                        className={`mt-1 text-xs font-semibold ${valueTone(value)}`}
                                      >
                                        {currency(value)}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="mt-3 grid grid-cols-[1.75rem_minmax(0,1fr)_1.75rem_1.75rem] gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEntryMode((mode) =>
                                          mode === "profit" ? "loss" : "profit",
                                        )
                                      }
                                      className={`grid h-7 w-7 place-items-center rounded-md text-xs font-bold ${
                                        entryMode === "profit"
                                          ? "bg-emerald-400 text-pitch-950"
                                          : "bg-red-400 text-white"
                                      }`}
                                      aria-label={
                                        entryMode === "profit"
                                          ? "Mark as profit"
                                          : "Mark as loss"
                                      }
                                    >
                                      {entryMode === "profit" ? "+" : "-"}
                                    </button>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      value={entryDraft}
                                      onChange={(event) =>
                                        updateDraft(event.target.value)
                                      }
                                      onKeyDown={(event) => {
                                        if (event.key === "Enter") {
                                          event.preventDefault();
                                          void saveEntry(monthIndex, day);
                                        }
                                      }}
                                      placeholder="0.00"
                                      className="h-7 min-w-0 rounded-md border border-white/10 bg-white/[0.055] px-2 text-xs font-semibold text-white outline-none ring-signal-green/40 transition placeholder:text-white/25 focus:ring-2"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void clearEntry(monthIndex, day)
                                      }
                                      disabled={savingEntryKey === key}
                                      className="grid h-7 w-7 place-items-center rounded-md border border-white/10 text-white/65 transition hover:bg-red-400/15 hover:text-red-200 disabled:cursor-wait disabled:opacity-60"
                                      aria-label="Remove entry"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void saveEntry(monthIndex, day)
                                      }
                                      disabled={savingEntryKey === key}
                                      className="grid h-7 w-7 place-items-center rounded-md bg-signal-green text-pitch-950 transition hover:bg-[#76a3ff] disabled:cursor-wait disabled:opacity-60"
                                      aria-label="Save entry"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : null}

          {status === "authenticated" ? (
            <div className="mt-6 flex items-center gap-2 text-sm text-white/45">
              <TrendingUp className="h-4 w-4 text-signal-green" />
              Entries are saved to your MatchIQ account.
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
