import { Link } from 'react-router-dom';

export default function Logo({ to = '/', badge }) {
  return (
    <Link
      to={to}
      className="flex min-w-0 items-center gap-2 rounded-md font-semibold text-heading"
      aria-label="FinScope home"
    >
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true" focusable="false">
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <path
          d="M9 22V10h10M9 16h7"
          className="stroke-on-primary"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22.5" cy="20.5" r="3" className="fill-warning" />
      </svg>
      <span className="truncate text-lg tracking-tight">FinScope</span>
      {badge ? (
        <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
          {badge}
        </span>
      ) : null}
    </Link>
  );
}
