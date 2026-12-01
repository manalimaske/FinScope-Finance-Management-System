import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/authContext.js';

function SignOutIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
  );
}

/** Signed-in user's name and a sign-out button (icon only on small screens). */
export default function UserMenu() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  async function onSignOut() {
    setBusy(true);
    await signOut();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="flex items-center gap-2">
        {user?.avatar ? (
          <img
            src={user.avatar}
            alt={user.name}
            className="h-8 w-8 rounded-full border border-text-muted/30 object-cover"
          />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-xs font-semibold text-primary">
            {user?.name?.[0]?.toUpperCase() ?? 'U'}
          </div>
        )}
        <span className="hidden max-w-[12rem] truncate text-sm font-medium text-text sm:block">
          {user?.name}
        </span>
      </div>
      <button
        type="button"
        onClick={onSignOut}
        disabled={busy}
        aria-label="Sign out"
        className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-text hover:bg-surface-muted disabled:opacity-60 sm:px-3"
      >
        <SignOutIcon />
        <span className="hidden sm:inline">Sign out</span>
      </button>
    </div>
  );
}
