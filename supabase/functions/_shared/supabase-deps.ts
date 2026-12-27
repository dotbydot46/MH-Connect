import { createClient } from "npm:@supabase/supabase-js@2";
import { createWebhookNotifier } from "./notify.ts";
import { createSumUpClient } from "./sumup.ts";
import {
  DuplicateReferenceError,
  type FileStore,
  type OrderRow,
  type OrderStore,
  type PrintConfig,
  type PrintDeps,
  type StaffAuth
} from "./print-orders.ts";

const BUCKET = "print-uploads";

function env(name: string, fallback = ""): string {
  return Deno.env.get(name) ?? fallback;
}

export function printConfigFromEnv(): PrintConfig {
  const supabaseUrl = env("SUPABASE_URL");
  return {
    siteUrl: env("PRINT_SITE_URL", "https://mhconnect.uk").replace(/\/$/, ""),
    webhookUrl: `${supabaseUrl}/functions/v1/sumup-webhook`,
    allowedOrigins: env("PRINT_ALLOWED_ORIGINS", "https://mhconnect.uk,https://www.mhconnect.uk")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
    retentionDays: Number(env("PRINT_FILE_RETENTION_DAYS", "14")),
    finishedFileGraceHours: Number(env("PRINT_FINISHED_FILE_GRACE_HOURS", "48")),
    unpaidExpiryHours: Number(env("PRINT_UNPAID_EXPIRY_HOURS", "24")),
    maxNewOrdersPer10Min: Number(env("PRINT_MAX_NEW_ORDERS_PER_10_MIN", "40"))
  };
}

export function createSupabaseDeps(): PrintDeps {
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const store: OrderStore = {
    async insert(order) {
      const { data, error } = await db.from("print_orders").insert(order).select().single();
      if (error?.code === "23505") throw new DuplicateReferenceError(error.message);
      if (error) throw error;
      return data as OrderRow;
    },
    async getByReference(reference) {
      const { data, error } = await db.from("print_orders").select("*").eq("reference", reference).maybeSingle();
      if (error) throw error;
      return data as OrderRow | null;
    },
    async getByCheckoutId(checkoutId) {
      const { data, error } = await db
        .from("print_orders")
        .select("*")
        .contains("sumup_checkout_ids", [checkoutId])
        .maybeSingle();
      if (error) throw error;
      return data as OrderRow | null;
    },
    async update(id, patch, expectStatuses) {
      let query = db.from("print_orders").update(patch).eq("id", id);
      if (expectStatuses?.length) query = query.in("status", expectStatuses);
      const { data, error } = await query.select().maybeSingle();
      if (error) throw error;
      return data as OrderRow | null;
    },
    async list(filter) {
      let query = db.from("print_orders").select("*");
      if (filter.statuses?.length) query = query.in("status", filter.statuses);
      if (filter.createdBefore) query = query.lt("created_at", filter.createdBefore);
      if (filter.withFiles) query = query.is("files_deleted_at", null);
      const { data, error } = await query.order("created_at", { ascending: false }).limit(filter.limit ?? 100);
      if (error) throw error;
      return (data ?? []) as OrderRow[];
    },
    async countCreatedSince(since) {
      const { count, error } = await db
        .from("print_orders")
        .select("id", { count: "exact", head: true })
        .gte("created_at", since);
      if (error) throw error;
      return count ?? 0;
    }
  };

  const files: FileStore = {
    async createUploadUrl(path) {
      const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error || !data) throw error ?? new Error("No signed upload URL");
      return data.signedUrl;
    },
    async download(path) {
      const { data, error } = await db.storage.from(BUCKET).download(path);
      if (error || !data) return null;
      return new Uint8Array(await data.arrayBuffer());
    },
    async remove(paths) {
      const { error } = await db.storage.from(BUCKET).remove(paths);
      if (error) throw error;
    },
    async createDownloadUrl(path, expiresInSeconds, downloadName) {
      const { data, error } = await db.storage.from(BUCKET).createSignedUrl(path, expiresInSeconds, {
        download: downloadName
      });
      if (error || !data) throw error ?? new Error("No signed download URL");
      return data.signedUrl;
    }
  };

  const auth: StaffAuth = {
    async getStaff(token) {
      if (!token) return null;
      const { data, error } = await db.auth.getUser(token);
      if (error || !data.user) return null;
      const { data: staff } = await db.from("print_staff").select("user_id").eq("user_id", data.user.id).maybeSingle();
      return staff ? { id: data.user.id, email: data.user.email ?? "" } : null;
    },
    async isCronSecret(secret) {
      const { data, error } = await db.rpc("print_cron_secret_valid", { candidate: secret });
      if (error) throw error;
      return data === true;
    }
  };

  return {
    store,
    files,
    auth,
    sumup: createSumUpClient({ apiKey: env("SUMUP_API_KEY"), merchantCode: env("SUMUP_MERCHANT_CODE") }),
    notifier: createWebhookNotifier({ url: env("PRINT_NOTIFY_WEBHOOK_URL"), secret: env("PRINT_NOTIFY_SECRET") }),
    config: printConfigFromEnv(),
    now: () => new Date()
  };
}
