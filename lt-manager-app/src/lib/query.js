import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

async function parseRes(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || 'Error de red');
  return data;
}

// GET tipado para las APIs de la app. key: array o string.
export function useApiQuery(key, url, options = {}) {
  return useQuery({
    queryKey: Array.isArray(key) ? key : [key],
    queryFn: () => fetch(url).then(parseRes),
    ...options,
  });
}

// PATCH/POST/DELETE para las APIs de la app. Guarda en cache local al resolver.
export function useApiMutation(method, key, url, options = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) =>
      fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      }).then(parseRes),
    onSuccess: (data, vars, ctx) => {
      if (key) queryClient.invalidateQueries({ queryKey: Array.isArray(key) ? key : [key] });
      options?.onSuccess?.(data, vars, ctx);
    },
    ...options,
  });
}