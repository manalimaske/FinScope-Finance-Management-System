import ThemeToggle from '../components/ThemeToggle.jsx';

/**
 * Sticky top bar shared by every layout. The theme toggle is always the right-most item,
 * so it sits in the top-right corner of every page without overlapping other content.
 */
export default function SiteHeader({ leading, brand, children }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-3 xs:px-4 sm:gap-3 sm:px-6">
        {leading}
        <div className="min-w-0 shrink">{brand}</div>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">{children}</div>
        <ThemeToggle />
      </div>
    </header>
  );
}
