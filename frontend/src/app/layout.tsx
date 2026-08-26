import type { Metadata } from "next";
import { Source_Sans_3, Source_Serif_4 } from "next/font/google";
import "./globals.css";

const sans = Source_Sans_3({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const serif = Source_Serif_4({
  variable: "--font-serif",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = "https://causal-solar-energy.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "CausalSolar — Causal ML for Solar Forecasting",
    template: "%s · CausalSolar",
  },
  description:
    "Interactive causal ML demo: does advanced weather information cause lower solar forecast error, and when does it help most?",
  authors: [{ name: "Farid Elboubkraoui", url: "https://github.com/AvoCahDoe" }],
  openGraph: {
    title: "CausalSolar — Causal ML for Solar Forecasting",
    description:
      "ATE ≈ −10.3%: advanced weather reduces solar forecast error, with the largest payoff under extreme regimes.",
    url: siteUrl,
    siteName: "CausalSolar",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "CausalSolar — Causal ML for Solar Forecasting",
    description:
      "Interactive demo of the causal effect of advanced weather information on solar forecast error.",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${serif.variable} antialiased`}>{children}</body>
    </html>
  );
}
