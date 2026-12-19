/** Pengganti Socket.io di mode demo: server palsu "mengirim" event lewat sini. */
type Listener = (payload: never) => void;
const listeners = new Map<string, Set<Listener>>();

export function emitDemo(event: string, payload: unknown) {
  listeners.get(event)?.forEach((fn) => (fn as (p: unknown) => void)(payload));
}

/** Objek mirip socket (hanya `on` dan `disconnect`) untuk RealtimeBridge. */
export function createDemoSocket() {
  const mine: [string, Listener][] = [];
  return {
    on(event: string, fn: Listener) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(fn);
      mine.push([event, fn]);
    },
    emit() {
      // aksi tulis tetap lewat REST; tidak ada yang dikirim ke mana-mana
    },
    disconnect() {
      for (const [e, fn] of mine) listeners.get(e)?.delete(fn);
      mine.length = 0;
    },
  };
}
