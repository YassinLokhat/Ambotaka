import { useEffect, useState } from 'react';
import { api, RouteOption, RouteTrafficPreview } from '../../core/api';

export function useRouteTrafficPreview(routes: RouteOption[]) {
  const [previews, setPreviews] = useState<RouteTrafficPreview[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!routes.length) {
      setPreviews([]);
      setError(null);
      setLoading(false);
      return;
    }

    let active = true;
    setPreviews([]);
    setLoading(true);
    setError(null);
    api.previewRouteTraffic(routes)
      .then((response) => {
        if (active) setPreviews(response.routes);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'La simulation du trafic est indisponible.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [routes]);

  return { previews, loading, error };
}
