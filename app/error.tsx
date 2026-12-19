"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="dashboard-loading">
      <div className="dashboard-error-card">
        <span className="panel-eyebrow">CLASSYNC WORKSPACE</span>
        <h1>We couldn&apos;t load your dashboard</h1>
        <p>Your session or academic data may be temporarily unavailable.</p>
        <button type="button" className="logout-button" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}
