import { SiteHeader } from "@/components/site-header";
import { TeamLogo } from "@/components/team-logo";

const modelDetails = [
  {
    title: "Elo ratings",
    description:
      "Each team has a rating that moves after every historical match. Beating a stronger opponent produces a larger gain, while losing to a weaker opponent costs more points. League matches account for home advantage, while World Cup projections use a neutral-site setup.",
  },
  {
    title: "Attack and defense strength",
    description:
      "The model compares each team's goals scored and conceded against league averages. A team that scores more than the league baseline receives a stronger attack index, while a team that concedes less receives a stronger defensive profile.",
  },
  {
    title: "Expected goals estimate",
    description:
      "Expected goals are derived from scoring rates, the attacking strength of the team, the defensive strength of the opponent, and an Elo-based adjustment. World Cup projections use neutral scoring baselines instead of home and away baselines.",
  },
  {
    title: "Poisson score model",
    description:
      "Soccer scores are low-count events, so MatchIQ uses Poisson distributions to estimate the probability of each scoreline, such as 1-0, 1-1, or 2-1. The most likely scoreline comes from the highest probability in that score grid.",
  },
  {
    title: "Monte Carlo simulation",
    description:
      "The backend repeatedly simulates score outcomes from the expected goals values. Those simulated matches are aggregated into win, draw, and loss probabilities for the selected matchup.",
  },
  {
    title: "Dashboard outputs",
    description:
      "The final response includes win probabilities, expected goals, most likely scoreline, top scorelines, Elo comparison, recent form, and team statistics so users can inspect why the projection looks the way it does.",
  },
];

function StepVisual({ step }: { step: number }) {
  if (step === 1) {
    return (
      <div className="grid place-items-center">
        <div className="flex w-full items-center justify-center gap-4">
          <div className="grid min-w-16 place-items-center text-center">
            <TeamLogo
              name="Arsenal"
              logoUrl="https://r2.thesportsdb.com/images/media/team/badge/uyhbfe1612467038.png"
              primaryColor="#EF0107"
            />
            <p className="mt-2 text-[11px] font-semibold text-white">Arsenal</p>
            <p className="mt-1 text-[10px] font-medium text-white/45">1748</p>
          </div>
          <div className="rounded-md border border-white/10 bg-white/[0.06] px-3 py-1 text-xs font-medium text-white/55">vs</div>
          <div className="grid min-w-16 place-items-center text-center">
            <TeamLogo
              name="Chelsea"
              logoUrl="https://r2.thesportsdb.com/images/media/team/badge/yvwvtu1448813215.png"
              primaryColor="#034694"
            />
            <p className="mt-2 text-[11px] font-semibold text-white">Chelsea</p>
            <p className="mt-1 text-[10px] font-medium text-white/45">1614</p>
          </div>
        </div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="space-y-2">
        {[
          ["Attack", "1.35", "80%", "bg-emerald-400"],
          ["Defense", "0.51", "62%", "bg-signal-green"],
          ["Form", "83%", "72%", "bg-signal-cyan"],
        ].map(([label, value, width, color]) => (
          <div key={label}>
            <div className="mb-1 flex justify-between text-[11px] text-white/45">
              <span>{label}</span>
              <span className="font-semibold text-white/70">{value}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full ${color}`} style={{ width }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (step === 3) {
    return (
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2">
          <p className="text-[11px] text-white/45">Home xG</p>
          <p className="mt-1 text-lg font-semibold text-white">1.84</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2">
          <p className="text-[11px] text-white/45">Away xG</p>
          <p className="mt-1 text-lg font-semibold text-white">1.12</p>
        </div>
      </div>
    );
  }

  if (step === 4) {
    return (
      <div className="grid grid-cols-4 gap-1.5">
        {[42, 61, 78, 36, 54, 91, 67, 29].map((opacity, index) => (
          <div
            key={index}
            className="grid aspect-square place-items-center rounded-md border border-white/10 text-[10px] font-semibold text-white"
            style={{ backgroundColor: `rgb(79 140 255 / ${opacity / 100})` }}
          >
            {index % 3}-{Math.floor(index / 3)}
          </div>
        ))}
      </div>
    );
  }

  if (step === 5) {
    return (
      <div className="space-y-2">
        {["2-1", "1-1", "3-1", "1-0"].map((score, index) => (
          <div key={score} className="flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-signal-green" style={{ width: `${88 - index * 15}%` }} />
            </div>
            <span className="w-8 text-right text-xs font-semibold text-white/70">{score}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {[
        ["Home", "58%", "bg-emerald-400"],
        ["Draw", "24%", "bg-signal-amber"],
        ["Away", "18%", "bg-signal-red"],
      ].map(([label, value, color]) => (
        <div key={label} className="flex items-center gap-3">
          <span className="w-10 text-xs text-white/45">{label}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
            <div className={`h-full rounded-full ${color}`} style={{ width: value }} />
          </div>
          <span className="w-9 text-right text-xs font-semibold text-white">{value}</span>
        </div>
      ))}
    </div>
  );
}

export default function HowItWorksPage() {
  return (
    <main className="min-h-screen bg-pitch-950">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <SiteHeader />
        <section className="py-12">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-signal-green">How it works</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-normal text-white sm:text-5xl">
              The <span className="text-signal-green">math</span> behind the prediction
            </h1>
            <p className="mt-5 text-lg leading-8 text-white/64">
              MatchIQ analyzes historical game data to calculate the most probable outcomes, so you know who to bet on.
            </p>
          </div>

          <div className="mt-12 w-full border-y border-white/10">
            {modelDetails.map((detail, index) => (
              <div key={detail.title} className="grid grid-cols-1 gap-4 border-b border-white/10 py-7 last:border-b-0 lg:grid-cols-[6rem_minmax(0,1fr)_16rem] lg:items-center">
                <div className="text-sm font-medium text-signal-green">
                  Step {index + 1}
                </div>
                <div className="max-w-4xl">
                  <h2 className="text-2xl font-semibold text-white">{detail.title}</h2>
                  <p className="mt-3 text-base leading-7 text-white/62">{detail.description}</p>
                </div>
                <div className="grid min-h-28 min-w-0 rounded-lg border border-white/10 bg-white/[0.035] p-3">
                  <StepVisual step={index + 1} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
