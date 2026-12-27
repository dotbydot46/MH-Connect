export type PrintEvent = "print_order_paid" | "print_order_ready";

export interface Notifier {
  /** Returns true only when the receiver accepted the event. */
  send(event: PrintEvent, payload: Record<string, unknown>): Promise<boolean>;
}

export function createWebhookNotifier(options: { url: string; secret: string; fetchImpl?: typeof fetch }): Notifier {
  const doFetch = options.fetchImpl ?? fetch;
  return {
    async send(event, payload) {
      if (!options.url) return false;
      try {
        const response = await doFetch(options.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-MHC-Notify-Secret": options.secret },
          body: JSON.stringify({ event, ...payload })
        });
        if (!response.ok) console.error(`Notification ${event} failed with ${response.status}`);
        return response.ok;
      } catch (error) {
        console.error(`Notification ${event} failed`, error);
        return false;
      }
    }
  };
}
