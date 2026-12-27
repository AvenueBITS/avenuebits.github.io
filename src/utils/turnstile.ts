/**
 * Cloudflare Turnstile: comprueba que quien envía el formulario es una persona.
 * Es invisible salvo que Cloudflare tenga dudas; solo entonces muestra una casilla.
 */
type Api = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  execute: (id: string) => void;
  remove: (id: string) => void;
};
const api = () => (window as unknown as { turnstile?: Api }).turnstile;

let loading: Promise<Api> | undefined;

export function loadTurnstile(): Promise<Api> {
  loading ??= new Promise<Api>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => {
      const loaded = api();
      if (loaded) resolve(loaded);
      else reject(new Error("turnstile"));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error("turnstile"));
    };
    document.head.appendChild(script);
  }).catch((e) => {
    loading = undefined; // que el próximo intento pueda volver a cargarlo
    throw e;
  });
  return loading;
}

/** Una comprobación nueva para cada envío: cada resultado sirve una sola vez. */
export async function checkHuman(box: HTMLElement, sitekey: string): Promise<string> {
  const turnstile = await loadTurnstile();
  const place = box.appendChild(document.createElement("div"));
  let id: string | undefined;
  let timer: number | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => reject(new Error("turnstile"));
      // Margen amplio por si el visitante tiene que marcar la casilla.
      timer = window.setTimeout(fail, 90_000);
      id = turnstile.render(place, {
        sitekey,
        language: "es",
        theme: "dark",
        appearance: "interaction-only",
        execution: "execute",
        retry: "never",
        callback: resolve,
        "error-callback": () => {
          fail();
          return true;
        },
        "timeout-callback": fail,
        "unsupported-callback": fail,
      });
      turnstile.execute(id);
    });
  } finally {
    window.clearTimeout(timer);
    if (id) turnstile.remove(id);
    place.remove();
  }
}
