import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="py-12">
      <p className="text-3xl font-medium text-muted">404</p>
      <h1 className="mt-3">Page not found</h1>
      <p className="mt-2 text-muted">The page you’re looking for doesn’t exist or has been moved.</p>
      <Link to="/" className="btn btn-primary mt-6">
        <Home className="h-4 w-4" />
        Back to Dashboard
      </Link>
    </div>
  );
}
