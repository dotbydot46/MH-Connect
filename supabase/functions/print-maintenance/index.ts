import { handleMaintenance } from "../_shared/print-orders.ts";
import { createSupabaseDeps } from "../_shared/supabase-deps.ts";

const deps = createSupabaseDeps();

Deno.serve((req) => handleMaintenance(req, deps));
