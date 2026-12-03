import { execFile } from 'node:child_process';
import { watch } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const buildIntervalMs = 300;
const run = promisify(execFile);
const source = new URL('../src/', import.meta.url);
const buildScript = fileURLToPath(new URL('./build-client.mjs', import.meta.url));

let timer;
let building = false;
let pending = false;

function scheduleBuild() {
  pending = true;
  if (building || timer !== undefined) return;
  timer = setTimeout(buildClient, buildIntervalMs);
}

async function buildClient() {
  timer = undefined;
  building = true;
  pending = false;

  try {
    const { stderr } = await run(process.execPath, [buildScript]);
    if (stderr) process.stderr.write(stderr);
    console.log('client.js 构建完成');
  } catch (error) {
    console.error(error.stderr?.trim() || error.message);
  } finally {
    building = false;
    if (pending) scheduleBuild();
  }
}

watch(source, { recursive: true }, scheduleBuild);
console.log(`监听 ${fileURLToPath(source)}`);
scheduleBuild();
