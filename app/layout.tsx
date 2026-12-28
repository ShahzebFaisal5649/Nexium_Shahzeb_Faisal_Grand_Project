import type { Metadata, Viewport } from "next";
import "@fontsource/libre-caslon-text/400.css";
import "@fontsource/libre-caslon-text/400-italic.css";
import "@fontsource/libre-caslon-text/700.css";
import "@fontsource/libre-franklin/400.css";
import "@fontsource/libre-franklin/500.css";
import "@fontsource/libre-franklin/600.css";
import "@fontsource/libre-franklin/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Resume Tailor", template: "%s | Resume Tailor" },
  description:
    "See how well your resume matches a job, tailor it without inventing anything, export a clean PDF and track every application.",
};

export const viewport: Viewport = { themeColor: "#141c19" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
