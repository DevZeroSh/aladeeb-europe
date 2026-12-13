export default function Loading() {
  return (
    <div
      className="frame my-14 grid grid-cols-2 gap-5 md:grid-cols-4 animate-pulse"
      aria-busy="true"
    >
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="aspect-[3/4] bg-stone-100" />
      ))}
    </div>
  );
}
