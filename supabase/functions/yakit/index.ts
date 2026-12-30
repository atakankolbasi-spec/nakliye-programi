import {hazirla} from './yakit-api.mjs';
const origin=Deno.env.get('NT_SITE_ORIGIN');
if(!origin)throw Error('NT_SITE_ORIGIN');
Deno.serve(hazirla(origin));
