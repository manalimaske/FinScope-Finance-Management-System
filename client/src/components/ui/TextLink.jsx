import { Link } from 'react-router-dom';

/** In-text link in the primary colour (passes AA on every surface in both themes). */
export default function TextLink({ className = '', ...props }) {
  return (
    <Link
      className={`rounded font-semibold text-primary underline-offset-4 hover:underline ${className}`}
      {...props}
    />
  );
}
