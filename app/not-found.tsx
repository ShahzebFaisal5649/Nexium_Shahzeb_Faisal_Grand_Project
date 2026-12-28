import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-2 text-muted">The address may be mistyped, or the page has moved.</p>
      <Link href="/" className="btn-primary mt-6">Go to the start page</Link>
    </main>
  );
}
