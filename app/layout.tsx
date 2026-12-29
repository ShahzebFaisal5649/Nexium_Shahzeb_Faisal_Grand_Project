import type { Metadata, Viewport } from "next";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource-variable/schibsted-grotesk/wght-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Resume Tailor", template: "%s | Resume Tailor" },
  description:
    "See how well your resume matches a job, tailor it without inventing anything, export a clean PDF and track every application.",
};

export const viewport: Viewport = { themeColor: "#f1eff6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
