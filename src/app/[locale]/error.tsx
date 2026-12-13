"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="empty" role="alert">
      <h2>Unable to load this page</h2>
      <button onClick={reset}>Try again · إعادة المحاولة</button>
    </div>
  );
}
