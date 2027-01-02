// Asks a sleeping server to start, straight and not through the site's proxy.
// Nothing waits for it and nothing reads the reply.
export function wake() {
  const url: string | undefined = import.meta.env.VITE_API_WAKE_URL;
  if (url)
    void fetch(url.replace(/\/+$/, "") + "/health", { mode: "no-cors" }).catch(
      () => {},
    );
}
