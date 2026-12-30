"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      Unable to open this page. <button onClick={reset}>Retry</button>
    </main>
  );
}
