import { mkdir, readFile, readdir, link, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { loadSources, makeReview, type Source } from './intake.mts';

export async function readWorkspace(root: string) {
  const names: string[] = [];
  const directories = await readdir(root, {withFileTypes: true});
  for (const directory of directories) {
    if (!['sources', 'reviews', 'suggestions'].includes(directory.name)) continue;
    if (!directory.isDirectory()) throw Error('Expected a local directory for ' + directory.name);
    for (const entry of await readdir(join(root, directory.name), {withFileTypes: true})) {
      if (!entry.isFile()) throw Error('Only plain files are supported inside ' + directory.name);
      names.push(directory.name + '/' + entry.name);
    }
  }
  const all = await loadSources(names, path => readFile(join(root, path), 'utf8'));
  if (!all.length) throw Error('No grant sources found in ' + root);
  return all;
}

export async function decide(root: string, source: Source, reviewer: string, decision: 'approve' | 'reject') {
  const review = await makeReview(source, reviewer, decision, source.review?.reviewedAt);
  if (source.review) {
    if (source.review.fingerprint === review.fingerprint) return review;
    throw Error('This document was already reviewed. Supply a new dated amendment.');
  }
  const directory = join(root, 'reviews');
  await mkdir(directory, {recursive: true});
  const path = join(directory, source.name.slice(0, -3) + '.json');
  const temporary = join(directory, '.' + randomUUID());
  // Link a complete file only if no other reviewer has already committed a decision.
  try {
    await writeFile(temporary, JSON.stringify(review, null, 2) + '\n', {flag: 'wx'});
    await link(temporary, path);
  } finally {
    await rm(temporary, {force: true});
  }
  return review;
}
