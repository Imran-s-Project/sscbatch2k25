export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 px-5 py-16" aria-busy="true">
      <div className="skeleton h-12 w-2/3" />
      <div className="skeleton h-6 w-1/2" />
      <div className="skeleton h-40" />
    </div>
  );
}
