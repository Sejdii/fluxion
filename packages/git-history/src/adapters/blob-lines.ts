import { gitBytes } from '#src/adapters/git.ts';

const BLOBS_PER_READ = 100;
const BINARY_CHECK_BYTES = 8000;
const NEWLINE = 0x0a;
const NO_BLOB = /^0+$/;

function linesIn(content: Buffer): number {
  if (content.length === 0 || content.subarray(0, BINARY_CHECK_BYTES).includes(0)) return 0;
  let lines = content.at(-1) === NEWLINE ? 0 : 1;
  for (let at = content.indexOf(NEWLINE); at !== -1; at = content.indexOf(NEWLINE, at + 1)) lines += 1;
  return lines;
}

function countBatch(output: Buffer, counts: Map<string, number>): void {
  let at = 0;
  while (at < output.length) {
    const headerEnd = output.indexOf(NEWLINE, at);
    const [id = '', , size] = output.subarray(at, headerEnd).toString().split(' ');
    at = headerEnd + 1;
    if (size === undefined) continue;
    counts.set(id, linesIn(output.subarray(at, at + Number(size))));
    at += Number(size) + 1;
  }
}

export async function blobLines(cwd: string, ids: string[]): Promise<Map<string, number>> {
  const wanted = [...new Set(ids)].filter((id) => !NO_BLOB.test(id));
  const counts = new Map<string, number>();
  for (let from = 0; from < wanted.length; from += BLOBS_PER_READ) {
    const input = wanted.slice(from, from + BLOBS_PER_READ).join('\n');
    countBatch(await gitBytes(cwd, ['cat-file', '--batch'], { input }), counts);
  }
  return counts;
}
