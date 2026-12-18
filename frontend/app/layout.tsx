import type { Metadata } from "next";
import { AuthProvider } from "@/components/auth-provider";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "https://officialmatchiq.vercel.app");

const title = "MatchIQ | Soccer Match Predictions";
const description = "Statistical soccer predictions powered by Elo, expected goals, Poisson models, and simulations.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  icons: {
    icon: { url: "/favicon.png", type: "image/png", sizes: "64x64" },
  },
  openGraph: {
    title,
    description,
    siteName: "MatchIQ",
    type: "website",
    images: [
      {
        url: "/matchiqpreview.png",
        width: 2342,
        height: 1350,
        alt: "MatchIQ preview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/matchiqpreview.png"],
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
