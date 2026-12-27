// In-memory stand-ins for Supabase and SumUp, used by the tests and the local demo server.
import type { PrintEvent } from "./notify.ts";
import type { SumUpCheckout } from "./sumup.ts";
import {
  DuplicateReferenceError,
  type NewOrder,
  type OrderRow,
  type PrintConfig,
  type PrintDeps
} from "./print-orders.ts";

export function createMemoryDeps(options: { baseUrl?: string; config?: Partial<PrintConfig>; now?: () => Date } = {}) {
  const baseUrl = options.baseUrl ?? "http://localhost:54329";
  const now = options.now ?? (() => new Date());
  const orders = new Map<string, OrderRow>();
  const blobs = new Map<string, Uint8Array>();
  const checkouts = new Map<string, SumUpCheckout & { redirect_url: string; return_url: string }>();
  const events: { event: PrintEvent; payload: Record<string, unknown> }[] = [];
  const state = { notifierUp: true, sumupUp: true };

  const clone = <T>(value: T): T => structuredClone(value);

  const deps: PrintDeps = {
    now,
    config: {
      siteUrl: baseUrl,
      webhookUrl: `${baseUrl}/functions/v1/sumup-webhook`,
      allowedOrigins: ["*"],
      retentionDays: 14,
      finishedFileGraceHours: 48,
      unpaidExpiryHours: 24,
      maxNewOrdersPer10Min: 40,
      ...options.config
    },
    store: {
      async insert(order: NewOrder) {
        if ([...orders.values()].some((item) => item.reference === order.reference)) {
          throw new DuplicateReferenceError(order.reference);
        }
        const stamp = now().toISOString();
        const row: OrderRow = {
          ...order,
          page_count: null,
          printed_sides: null,
          amount_pence: null,
          price_lines: null,
          sumup_checkout_id: null,
          sumup_checkout_url: null,
          sumup_checkout_created_at: null,
          sumup_checkout_ids: [],
          sumup_transaction_code: null,
          paid_at: null,
          printing_at: null,
          ready_at: null,
          collected_at: null,
          cancelled_at: null,
          expired_at: null,
          files_deleted_at: null,
          notified_paid_at: null,
          notified_ready_at: null,
          staff_note: "",
          created_at: stamp,
          updated_at: stamp
        };
        orders.set(row.id, row);
        return clone(row);
      },
      async getByReference(reference) {
        const row = [...orders.values()].find((item) => item.reference === reference);
        return row ? clone(row) : null;
      },
      async getByCheckoutId(checkoutId) {
        const row = [...orders.values()].find((item) => item.sumup_checkout_ids.includes(checkoutId));
        return row ? clone(row) : null;
      },
      async update(id, patch, expectStatuses) {
        const row = orders.get(id);
        if (!row) return null;
        if (expectStatuses?.length && !expectStatuses.includes(row.status)) return null;
        const next = { ...row, ...clone(patch), updated_at: now().toISOString() };
        orders.set(id, next);
        return clone(next);
      },
      async list(filter) {
        return [...orders.values()]
          .filter((row) => !filter.statuses?.length || filter.statuses.includes(row.status))
          .filter((row) => !filter.createdBefore || row.created_at < filter.createdBefore)
          .filter((row) => !filter.withFiles || !row.files_deleted_at)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .slice(0, filter.limit ?? 100)
          .map(clone);
      },
      async countCreatedSince(since) {
        return [...orders.values()].filter((row) => row.created_at >= since).length;
      }
    },
    files: {
      async createUploadUrl(path) {
        return `${baseUrl}/dev/storage/upload/${encodeURIComponent(path)}?token=dev`;
      },
      async download(path) {
        return blobs.get(path) ?? null;
      },
      async remove(paths) {
        for (const path of paths) blobs.delete(path);
      },
      async createDownloadUrl(path, _seconds, downloadName) {
        return `${baseUrl}/dev/storage/download/${encodeURIComponent(path)}?name=${encodeURIComponent(downloadName)}`;
      }
    },
    sumup: {
      async createCheckout(input) {
        if (!state.sumupUp) throw new Error("SumUp unavailable");
        const id = crypto.randomUUID();
        const checkout = {
          id,
          status: "PENDING",
          amount: Number((input.amountPence / 100).toFixed(2)),
          currency: "GBP",
          checkout_reference: input.checkoutReference,
          hosted_checkout_url: `${baseUrl}/dev/sumup/pay/${id}`,
          redirect_url: input.redirectUrl,
          return_url: input.returnUrl
        };
        checkouts.set(id, checkout);
        return clone(checkout);
      },
      async getCheckout(id) {
        if (!state.sumupUp) throw new Error("SumUp unavailable");
        const checkout = checkouts.get(id);
        return checkout ? clone(checkout) : null;
      }
    },
    notifier: {
      async send(event, payload) {
        if (!state.notifierUp) return false;
        events.push({ event, payload });
        return true;
      }
    },
    auth: {
      async getStaff(token) {
        return token === "dev-staff-token" ? { id: "staff-1", email: "staff@mhconnect.uk" } : null;
      },
      async isCronSecret(secret) {
        return secret === "dev-cron-secret";
      }
    }
  };

  return {
    deps,
    orders,
    blobs,
    checkouts,
    events,
    state,
    /** Simulates the customer completing payment on the SumUp page. */
    payCheckout(id: string, overrides: Partial<SumUpCheckout> = {}) {
      const checkout = checkouts.get(id);
      if (!checkout) throw new Error(`Unknown checkout ${id}`);
      Object.assign(checkout, { status: "PAID", transaction_code: `TX${id.slice(0, 6).toUpperCase()}` }, overrides);
      return checkout;
    }
  };
}
