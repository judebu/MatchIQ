"use client";

import { Lock, Menu, UserPlus, X } from "lucide-react";
import { signIn, signOut, useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const navItems = [
  { href: "/", label: "Predict" },
  { href: "/profit-tracker", label: "Profit Tracker" },
  { href: "/how-it-works", label: "How it Works" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const userLabel = session?.user?.name ?? session?.user?.email ?? "Account";
  const userInitial = userLabel.slice(0, 1).toUpperCase();
  const signedIn = status === "authenticated";

  function closeMenu() {
    setMenuOpen(false);
  }

  function startGoogleAuth() {
    closeMenu();
    void signIn("google", { callbackUrl: "/" });
  }

  function handleSignOut() {
    closeMenu();
    void signOut({ callbackUrl: "/" });
  }

  return (
    <header className="py-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="shrink-0" onClick={closeMenu}>
          <Image
            src="/matchiqlogo.png"
            alt="MatchIQ"
            width={2172}
            height={724}
            className="h-auto w-36 md:w-28 lg:w-40"
            priority
          />
        </Link>

        <nav className="hidden items-center gap-2 md:flex">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-2 text-sm font-semibold transition hover:bg-white/8 hover:text-white ${
                  active ? "bg-white/[0.06] text-white" : "text-white/65"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {signedIn ? (
          <div className="hidden items-center gap-3 md:flex">
            <div className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.045] px-3 py-2">
              <div className="grid h-7 w-7 place-items-center rounded-full bg-signal-green text-xs font-bold text-pitch-950">
                {userInitial}
              </div>
              <span className="max-w-24 truncate text-sm font-semibold text-white/80 lg:max-w-36">{userLabel}</span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex h-10 items-center rounded-md border border-white/12 px-4 text-sm font-semibold text-white/80 transition hover:bg-white/8"
            >
              Sign out
            </button>
          </div>
        ) : (
          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={startGoogleAuth}
              disabled={status === "loading"}
              className="flex h-10 items-center gap-2 rounded-md border border-white/12 px-4 text-sm font-semibold text-white/80 transition hover:bg-white/8 disabled:cursor-wait disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              Log in
            </button>
            <button
              type="button"
              onClick={startGoogleAuth}
              disabled={status === "loading"}
              className="flex h-10 items-center gap-2 rounded-md bg-signal-green px-4 text-sm font-semibold text-pitch-950 transition hover:bg-[#76a3ff] disabled:cursor-wait disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              Sign up
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          className="grid h-10 w-10 place-items-center rounded-md border border-white/10 bg-white/[0.045] text-white transition hover:bg-white/8 md:hidden"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen ? (
        <div className="mt-4 rounded-lg border border-white/10 bg-pitch-900/95 p-3 shadow-2xl md:hidden">
          <nav className="grid gap-1">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  className={`rounded-md px-3 py-3 text-sm font-semibold transition hover:bg-white/8 hover:text-white ${
                    active ? "bg-white/[0.06] text-white" : "text-white/65"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {signedIn ? (
            <div className="mt-3 grid gap-2 border-t border-white/10 pt-3">
              <div className="flex items-center gap-3 rounded-md border border-white/10 bg-white/[0.045] px-3 py-3">
                <div className="grid h-9 w-9 place-items-center rounded-full bg-signal-green text-sm font-bold text-pitch-950">
                  {userInitial}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{userLabel}</p>
                  <p className="text-xs text-white/45">Signed in with Google</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex h-11 items-center justify-center rounded-md border border-white/12 px-4 text-sm font-semibold text-white/80 transition hover:bg-white/8"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="mt-3 grid gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={startGoogleAuth}
                disabled={status === "loading"}
                className="flex h-11 items-center justify-center gap-2 rounded-md border border-white/12 px-4 text-sm font-semibold text-white/80 transition hover:bg-white/8 disabled:cursor-wait disabled:opacity-60"
              >
                <Lock className="h-4 w-4" />
                Log in with Google
              </button>
              <button
                type="button"
                onClick={startGoogleAuth}
                disabled={status === "loading"}
                className="flex h-11 items-center justify-center gap-2 rounded-md bg-signal-green px-4 text-sm font-semibold text-pitch-950 transition hover:bg-[#76a3ff] disabled:cursor-wait disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                Sign up with Google
              </button>
            </div>
          )}
        </div>
      ) : null}
    </header>
  );
}
