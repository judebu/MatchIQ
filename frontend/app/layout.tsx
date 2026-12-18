import type { Metadata } from "next";
import { AuthProvider } from "@/components/auth-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "MatchIQ | Soccer Match Predictions",
  description: "Statistical soccer predictions powered by Elo, expected goals, Poisson models, and simulations.",
  icons: {
    icon: { url: "/favicon.png", type: "image/png", sizes: "64x64" },
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
