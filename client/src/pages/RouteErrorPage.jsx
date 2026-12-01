import ThemeToggle from '../components/ThemeToggle.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';

/** Shown when a route crashes. Has no layout, so the theme toggle is pinned top-right. */
export default function RouteErrorPage() {
  return (
    <div className="min-h-screen px-4 py-20">
      <ThemeToggle className="fixed right-3 top-3 z-40 xs:right-4 sm:right-6" />
      <div className="mx-auto max-w-xl">
        <ErrorState
          title="This page failed to load"
          message="An unexpected error occurred. Reload the page to try again."
          onRetry={() => window.location.reload()}
          retryLabel="Reload page"
        />
      </div>
    </div>
  );
}
