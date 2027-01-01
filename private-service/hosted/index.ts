import postgres from 'npm:postgres@3.4.7';
import { PDFDocument, PDFDict, PDFArray, PDFStream, PDFName } from 'npm:pdf-lib@1.17.1';
import { buildService } from './service.mjs';
import { inspect } from './pdf.mjs';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, {
  prepare:false, max:1, idle_timeout:10, connect_timeout:8, onnotice:() => {}
});
const query = (text:string, values:never[]=[]) => sql.unsafe(text, values);
const url = Deno.env.get('SUPABASE_URL')!;
const key = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}').default
  || Deno.env.get('SUPABASE_ANON_KEY');
async function verify(jwt:string) {
  const reply = await fetch(url + '/auth/v1/user', {
    headers:{ apikey:key, Authorization:'Bearer ' + jwt }, redirect:'error', signal:AbortSignal.timeout(7000)
  });
  if (!reply.ok) return null;
  const user = await reply.json();
  if (!user.email_confirmed_at || user.is_anonymous || !user.email) return null;
  // The Auth server verified this exact bearer. Check revocation on every operation as well.
  const claims = JSON.parse(atob(jwt.split('.')[1].replaceAll('-','+').replaceAll('_','/')));
  if (!claims.session_id || claims.sub!==user.id || claims.role!=='authenticated') return null;
  const rows=await sql`select 1 from auth.sessions where user_id=${user.id} and id=${claims.session_id}
    and created_at > now()-interval '8 hours' and (not_after is null or not_after > now())`;
  return rows.length ? {id:user.id,email:user.email.toLowerCase()} : null;
}
Deno.serve(buildService({
  query,verify,
  inspect: (bytes:Uint8Array) => inspect(bytes,{PDFDocument,PDFDict,PDFArray,PDFStream,PDFName}),
  now: () => new Date()
}));
