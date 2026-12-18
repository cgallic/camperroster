"use client";

import { useEffect } from "react";
import posthog from "posthog-js";

/**
 * Last-resort error page for a crash no other boundary caught. It reports the
 * error to PostHog Error tracking (a boundary-caught error never reaches the
 * window error handler that capture_exceptions listens to) and offers a retry.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    try {
      if (posthog.__loaded) posthog.captureException(error, { digest: error.digest ?? null, boundary: "global" });
    } catch {}
  }, [error]);

  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#fafaf9", color: "#1c1917", margin: 0 }}>
        <main style={{ maxWidth: 480, margin: "15vh auto", padding: "0 24px", textAlign: "center" }}>
          <h1 style={{ fontSize: 24, marginBottom: 8 }}>Something went wrong</h1>
          <p style={{ color: "#57534e", marginBottom: 24 }}>
            The page hit an error. Please try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{ padding: "10px 20px", borderRadius: 999, border: 0, background: "#14532d", color: "#fff", fontWeight: 700, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
