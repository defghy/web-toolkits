import { execFile } from 'node:child_process';
import { watch } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const buildIntervalMs = 300;
const run = promisify(execFile);
const sources = ['../src_client/', '../src_host/'];
const buildScript = fileURLToPath(new URL('./build.mjs', import.meta.url));

let timer;
let building = false;
let pending = false;

function scheduleBuild() {
  pending = true;
  if (building || timer !== undefined) return;
  timer = setTimeout(buildPlugin, buildIntervalMs);
}

async function buildPlugin() {
  timer = undefined;
  building = true;
  pending = false;

  try {
    const { stderr } = await run(process.execPath, [buildScript]);
    if (stderr) process.stderr.write(stderr);
    console.log('index.js 和 client.js 构建完成');
  } catch (error) {
    console.error(error.stderr?.trim() || error.message);
  } finally {
    building = false;
    if (pending) scheduleBuild();
  }
}

for (const path of sources) {
  const source = new URL(path, import.meta.url);
  watch(source, { recursive: true }, scheduleBuild);
  console.log(`监听 ${fileURLToPath(source)}`);
}

scheduleBuild();
