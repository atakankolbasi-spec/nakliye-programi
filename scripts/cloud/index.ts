import {handler} from './worker.mjs';
Deno.serve(handler(Deno.env.toObject()));