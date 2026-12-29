import type { Metadata, Viewport } from "next";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "@fontsource-variable/instrument-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Resume Tailor", template: "%s | Resume Tailor" },
  description:
    "See how well your resume matches a job, tailor it without inventing anything, export a clean PDF and track every application.",
};

export const viewport: Viewport = { themeColor: "#f3f2ee" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
