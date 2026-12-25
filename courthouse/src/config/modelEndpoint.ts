// Where the browser sends model calls. A path such as "/ollama" means "this site's own origin",
// which lets a server-side proxy hold the provider key.
export function resolveModelUrl(value: string | undefined, origin: string): string {
  const url = value || 'http://localhost:11434';
  return url.startsWith('/') ? `${origin}${url}` : url;
}

export const OLLAMA_URL = resolveModelUrl(
  import.meta.env.VITE_OLLAMA_URL,
  typeof window === 'undefined' ? '' : window.location.origin,
);
