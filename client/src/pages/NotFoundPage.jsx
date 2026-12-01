import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center sm:px-6">
      <p className="font-mono text-sm font-semibold text-text-muted">404</p>
      <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Page not found</h1>
      <p className="mt-3 text-text-muted">
        The page you are looking for does not exist or has moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary/90"
      >
        Go to the home page
      </Link>
    </div>
  );
}
