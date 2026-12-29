import {handle} from './staff-api.mjs';
Deno.serve(req=>handle(req,Deno.env.get('SUPABASE_URL'),Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')));
