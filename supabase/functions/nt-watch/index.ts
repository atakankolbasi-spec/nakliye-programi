import {live} from './cloud/live.mjs';
const env=Deno.env.toObject();
if(!env.NT_PUSH_CONTACT || !env.NT_OWNER_ALIAS)throw Error('Missing notification contact or owner alias');
Deno.serve(live(env,env.NT_PUSH_CONTACT,env.NT_OWNER_ALIAS));
