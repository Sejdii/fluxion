import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { DataError } from '@fluxion/insight';

export async function writeAtomically(file: string, text: string): Promise<void> {
  const partial = `${file}.${process.pid}.${randomUUID()}.partial`;
  try {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(partial, text);
    await rename(partial, file);
  } catch (error) {
    await rm(partial, { force: true }).catch(() => undefined);
    throw new DataError(`Cannot write ${file}: ${(error as Error).message}`, { cause: error });
  }
}
