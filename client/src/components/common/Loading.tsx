interface LoadingProps {
  message?: string;
  className?: string;
}

export default function Loading({
  message = 'Loading…',
  className = '',
}: LoadingProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-4 py-20 px-4 ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-sm space-y-2.5 rounded-2xl border border-[#BF982E]/30 bg-white p-5 shadow-xs">
        <div className="h-3 w-1/3 rounded-full bg-gradient-to-r from-[#7B1123]/20 via-[#BF982E]/35 to-[#7B1123]/20 animate-pulse" />
        <div className="h-4 w-full rounded-full bg-gradient-to-r from-[#FAF8F5] via-[#BF982E]/25 to-[#FAF8F5] animate-pulse" />
        <div className="h-3 w-2/3 rounded-full bg-gradient-to-r from-[#FAF8F5] via-[#7B1123]/15 to-[#FAF8F5] animate-pulse" />
      </div>
      <p className="font-mono text-xs font-semibold text-[#7B1123]">{message}</p>
    </div>
  );
}
