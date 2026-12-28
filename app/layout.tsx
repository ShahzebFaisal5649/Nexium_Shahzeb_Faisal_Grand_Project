import type { Metadata, Viewport } from "next";
import "@fontsource/libre-caslon-text/400.css";
import "@fontsource/libre-caslon-text/700.css";
import "@fontsource/libre-franklin/400.css";
import "@fontsource/libre-franklin/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Resume Tailor",
  description:
    "See how well your resume matches a job, tailor it without inventing anything, export an ATS-friendly PDF and track applications.",
};

export const viewport: Viewport = { themeColor: "#1f5c43" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
