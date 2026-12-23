// no "with { type: 'json' }": the bundler Cloudflare Pages uses (wrangler 3) does not know it. The tests add it for Node.
import list from '../../frontend/bhopal/services.json';
globalThis.LIVABLE_SERVICE_LIST = list;
