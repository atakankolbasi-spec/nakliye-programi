import {handle} from './hesap-api.mjs';
const env=Deno.env.toObject();
if(!env.NT_SITE_ORIGIN)throw Error('Missing site origin');
Deno.serve(req=>handle(req,env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,env.NT_SITE_ORIGIN));
