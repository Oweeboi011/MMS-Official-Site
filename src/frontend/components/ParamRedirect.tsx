import { Navigate, useLocation, useParams } from 'react-router-dom';

// Old links (emails, notifications) keep working: `:param` tokens in `to` take the URL's values; the query string carries over.
export default function ParamRedirect({ to }: { to: string }) {
  const params = useParams();
  const { search } = useLocation();
  const target = to.replace(/:(\w+)/g, (_, name: string) => encodeURIComponent(params[name] ?? ''));
  return <Navigate to={target + search} replace />;
}
