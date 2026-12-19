import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="center-screen">
      <div className="state-box">
        <h1>Page not found</h1>
        <p>This page may have moved, or the address may be incorrect.</p>
        <Link className="button primary" href="/dashboard">Go to dashboard</Link>
      </div>
    </main>
  );
}
