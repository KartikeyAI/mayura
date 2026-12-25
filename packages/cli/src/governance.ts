import { link, lstat, mkdir, mkdtemp, open, opendir, rmdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { buildEvidenceBundle, evidenceFiles, verifyEvidenceBundle, type EvidenceBundle, type EvidenceVerification } from '@mayura/governance';
import { localEvidencePath } from './files.js';

const limit = 16_777_216;
async function read(path:string, remaining:number, signal:AbortSignal) {
  signal.throwIfAborted();
  const info = await lstat(path);
  if (!info.isFile() || info.nlink !== 1 || info.size > remaining) throw new Error();
  const handle = await open(path,'r');
  try {
    const current = await handle.stat();
    if (current.ino !== info.ino || current.dev !== info.dev || current.size !== info.size) throw new Error();
    const bytes = new Uint8Array(info.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      signal.throwIfAborted();
      const {bytesRead} = await handle.read(bytes,offset,bytes.length-offset,null);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset !== info.size) throw new Error();
    return {content:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes.subarray(0,offset)),size:offset};
  } finally { await handle.close(); }
}

// Exclusive directory creation avoids rename-over-empty-directory races. Publish the manifest last.
// Both the staging and destination directories are private children of a trusted existing parent.
async function publish(files:EvidenceBundle,target:string,signal:AbortSignal) {
  const stage = await mkdtemp(join(dirname(target),'.governance-'));
  const staged:string[] = [], published:string[] = [];
  let owned = false;
  try {
    for (const name of evidenceFiles) {
      signal.throwIfAborted();
      const path = join(stage,name);
      staged.push(path);
      await writeFile(path,files[name],{flag:'wx',mode:0o600,signal,flush:true});
    }
    await mkdir(target,{mode:0o700});
    owned = true;
    for (const name of [...evidenceFiles].reverse()) {
      signal.throwIfAborted();
      const dest = join(target,name);
      await link(join(stage,name),dest);
      published.push(dest);
      await unlink(join(stage,name));
      staged.pop();
    }
    signal.throwIfAborted();
  } catch (error) {
    await Promise.allSettled(published.map(file=>unlink(file)));
    if (owned) await rmdir(target);
    throw error;
  } finally {
    await Promise.allSettled(staged.map(file=>unlink(file)));
    await rmdir(stage);
  }
}

/** JSON.parse keeps only the last value for a repeated member. Count separators in
 * the parsed JSON text and its round trip to reject ambiguous snapshots, including
 * duplicate escaped names. Parsing supplies all grammar checks. */
function snapshotInput(text:string):unknown {
  const value:unknown = JSON.parse(text);
  function members(input:string) {
    let quoted = false, count = 0;
    for (let i=0; i<input.length; i++) {
      if (quoted && input[i] === '\\') i++;
      else if (input[i] === '"') quoted = !quoted;
      else if (!quoted && input[i] === ':') count++;
    }
    return count;
  }
  if (members(text) !== members(JSON.stringify(value))) throw new Error();
  return value;
}

export async function governanceFiles(action:'export'|'verify',input:string,output:string|undefined,
  framework:string|undefined,period:string|undefined,signal:AbortSignal):Promise<EvidenceVerification> {
  try {
    const path = await localEvidencePath(input);
    if (action === 'export') {
      if (!period || framework !== 'iso-42001' || !output) throw new Error();
      const target = await localEvidencePath(output);
      const {content} = await read(path,limit,signal);
      const bundle = buildEvidenceBundle(snapshotInput(content),{framework,period});
      const result = verifyEvidenceBundle(bundle);
      if (result.valid) await publish(bundle,target,signal);
      return result;
    }
    if (!(await lstat(path)).isDirectory()) throw new Error();
    const files:Record<string,string> = {};
    let remaining = limit;
    for await (const entry of await opendir(path)) {
      if (!entry.isFile() || !evidenceFiles.some(k=>k === entry.name)) throw new Error();
      const file = await read(resolve(path,entry.name),remaining,signal);
      remaining -= file.size;
      files[entry.name] = file.content;
    }
    return verifyEvidenceBundle(files);
  } catch { return {status:'invalid',valid:false}; }
}
