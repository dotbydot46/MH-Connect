// Online Print & Collect stays hidden until `supabaseUrl` is filled in.
// See PRINT_COLLECT_SETUP.md. Only the publishable (anon) key belongs here;
// never put the service role key, SumUp key or any other secret in this file.
export const PRINT_ORDER_CONFIG = Object.freeze({
  supabaseUrl: "",
  supabasePublishableKey: "",
  // Local demo server only (`npm run print:dev`); leave empty in production.
  staffDevToken: ""
});

export function printFunctionsUrl() {
  return PRINT_ORDER_CONFIG.supabaseUrl ? `${PRINT_ORDER_CONFIG.supabaseUrl.replace(/\/$/, "")}/functions/v1` : "";
}

export const PRINT_ORDERING_ENABLED = Boolean(PRINT_ORDER_CONFIG.supabaseUrl);
