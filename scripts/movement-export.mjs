import {cp, readFile, readdir} from 'node:fs/promises';
import {join} from 'node:path';

// Both trees are committed. Never resolve a conflict by silently replacing one.
const required = `index.html account.html account.js community.html community.js
training.html member-entry.js market-ready.js app.js sw.js training-intelligence.js
intake.html intake-direct.js preferences.js privacy.html yoga/index.html
yoga-mastery/index.html yoga-week.js bones-of-steel/index.html`.split(/\s+/);

async function compare(source, target, names) {
  for (const name of names) {
    const [a,b] = await Promise.all([source,target].map(dir => readFile(join(dir,name))));
    if (!a.equals(b)) throw Error('De-Movement mismatch in ' + name + '. Reconcile both copies before export.');
  }
}

export async function exportMovement(root) {
  const source = join(root,'public','de-movement');
  const target = join(root,'de-movement');
  const files = new Set(required);
  for (const item of await readdir(source,{recursive:true,withFileTypes:true})) {
    if (item.isFile()) files.add(join(item.parentPath,item.name).slice(source.length+1));
  }
  await compare(source,target,files);
  await cp(source,target,{recursive:true});
  await compare(source,target,files);
}
