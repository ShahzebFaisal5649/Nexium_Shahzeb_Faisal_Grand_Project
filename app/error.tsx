"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-muted">Your saved data is not affected.</p>
      <button type="button" className="btn-primary mt-6" onClick={reset}>Try again</button>
    </main>
  );
}
