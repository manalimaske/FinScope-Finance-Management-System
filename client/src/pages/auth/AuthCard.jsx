import { useEffect } from 'react';

/** Centered card used by every sign-in/up page. Sets the page title. */
export default function AuthCard({ title, description, children, footer }) {
  useEffect(() => {
    document.title = `${title} · FinScope`;
  }, [title]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-10 sm:py-16">
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm xs:p-6 sm:p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        {description ? <p className="mt-2 text-sm text-text-muted">{description}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
      {footer ? <div className="mt-6 text-center text-sm text-text-muted">{footer}</div> : null}
    </div>
  );
}
