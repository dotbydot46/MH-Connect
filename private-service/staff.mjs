import { isAbsolute, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { realpathSync, writeFileSync } from 'node:fs';
import { api, openStore } from './api.mjs';

process.umask(0o077);
const { SHOP_DB: path, SHOP_KEY: key, SHOP_ORIGIN: origin = 'https://mhconnect.uk' } = process.env;
const root = fileURLToPath(new URL('../', import.meta.url));
if (!path || !isAbsolute(path) || !relative(root, realpathSync(dirname(path))).startsWith('../')) {
  throw Error('Set SHOP_DB to an absolute database path in a private directory outside the website.');
}
const [command, id, value] = process.argv.slice(2);
const store = openStore(path,key);
store.purge();
switch (command) {
  case 'serve':
    api(store,origin).listen(8787,'127.0.0.1');
    break;
  case 'new': console.log(store.create()); break;
  case 'set': store.set(id,value); break;
  case 'revoke': store.revoke(id); break;
  case 'queue': console.table(store.list()); break;
  case 'export':
    if (!isAbsolute(value) || realpathSync(dirname(value)) !== realpathSync(dirname(path))) {
      throw Error('Export only inside the private data directory.');
    }
    writeFileSync(value,store.file(id),{flag:'wx',mode:0o600});
    break;
  case 'remove': store.remove(id); break;
  case 'purge': break;
  default: throw Error('Expected serve, new, set, revoke, queue, export, remove or purge');
}
if (command !== 'serve') store.close();
