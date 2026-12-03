import { execFile, execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, watch } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const syncIntervalMs = 300;
const run = promisify(execFile);
const source = realpathSync(fileURLToPath(new URL('../', import.meta.url)));

function defaultDestination() {
  const documents = execFileSync('powershell.exe', [
    '-NoProfile',
    '-Command',
    "[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Environment]::GetFolderPath('MyDocuments')",
  ], { encoding: 'utf8' }).trim();
  return execFileSync('wslpath', ['-u', `${documents}\\dsh-plugins\\dsh-health`], { encoding: 'utf8' }).trim();
}

function packageName(directory) {
  return JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')).name;
}

const destination = realpathSync(process.argv[2] ?? defaultDestination());
const pathsOverlap = source === destination
  || source.startsWith(destination + sep)
  || destination.startsWith(source + sep);

if (pathsOverlap || packageName(source) !== packageName(destination)) {
  throw new Error(`同步目标必须是独立的 DSH Health 插件目录：${destination}`);
}

let timer;
let syncing = false;
let pending = false;

function scheduleSync() {
  pending = true;
  if (syncing || timer !== undefined) return;
  timer = setTimeout(sync, syncIntervalMs);
}

async function sync() {
  timer = undefined;
  syncing = true;
  pending = false;

  try {
    await run(process.execPath, [join(source, 'scripts', 'build-client.mjs')]);
    const { stdout } = await run('rsync', [
      '--recursive', '--links', '--times', '--checksum',
      '--delay-updates', '--delete-delay', '--itemize-changes',
      '--exclude=node_modules',
      '--', `${source}${sep}`, `${destination}${sep}`,
    ]);
    if (stdout) process.stdout.write(stdout);
  } catch (error) {
    console.error(error.stderr?.trim() || error.message);
  } finally {
    syncing = false;
    if (pending) scheduleSync();
  }
}

watch(source, { recursive: true }, (_event, file) => {
  if (file === 'client.js' || file?.split(sep).includes('node_modules')) return;
  scheduleSync();
});
console.log(`监听 ${source}\n同步到 ${destination}`);
scheduleSync();
