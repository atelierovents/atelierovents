#!/usr/bin/env node
/**
 * Renomme les photos ajoutées dans le dépôt selon la convention
 *   <slug du titre>-<numéro de série>-<n>.<ext>
 * et met à jour les références dans la fiche correspondante.
 *
 *   node scripts/rename-images.mjs --base origin/main
 *   node scripts/rename-images.mjs --files public/images/uploads/p1030583.webp
 *   node scripts/rename-images.mjs --dry-run
 *
 * Ne touche jamais un fichier qui n'est pas dans la liste des ajouts.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';

const ROOT = process.cwd();
const UPLOADS = 'public/images/uploads';
const CONTENT_DIRS = ['src/content/occasions', 'src/content/locations'];
const IMAGE_RE = /\.(webp|jpe?g|png|avif)$/i;

// --- arguments ---
const argv = process.argv.slice(2);
const dryRun = argv.includes('--dry-run');
let base = 'origin/main';
const baseEq = argv.find((a) => a.startsWith('--base='));
if (baseEq) base = baseEq.slice('--base='.length);
else if (argv.indexOf('--base') >= 0) base = argv[argv.indexOf('--base') + 1] ?? base;
const filesIdx = argv.indexOf('--files');
const explicit = filesIdx >= 0 ? argv.slice(filesIdx + 1).filter((a) => !a.startsWith('--')) : null;

// --- slugs, mêmes règles que src/lib/instrument-slug.ts ---
const slug = (text) =>
  String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/°/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'instrument';

// --- fichiers ajoutés ---
function addedFiles() {
  if (explicit) return explicit.map((f) => resolve(ROOT, f));
  const out = execFileSync('git', ['diff', '--name-only', '--diff-filter=A', `${base}...HEAD`, '--', UPLOADS], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  return out
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((f) => resolve(ROOT, f));
}

// --- lecture des fiches ---
function readEntries() {
  const entries = [];
  for (const dir of CONTENT_DIRS) {
    const abs = join(ROOT, dir);
    if (!existsSync(abs)) continue;
    for (const name of readdirSync(abs)) {
      if (!name.endsWith('.md')) continue;
      const path = join(abs, name);
      const text = readFileSync(path, 'utf8');
      const fmMatch = text.match(/^---\n([\s\S]*?)\n---\n?/);
      if (!fmMatch) continue;
      const fm = fmMatch[1];
      const title = (fm.match(/^title:\s*(.+)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
      const serial = (fm.match(/^numero_serie:\s*(.+)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
      // ordre d'affichage : photo principale, puis la galerie
      const images = [];
      const photo = fm.match(/^photo:\s*(.+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, '');
      if (photo) images.push(photo);
      const galleryBlock = fm.match(/^galerie:\s*\n((?:[ \t]+.*\n?)*)/m)?.[1] ?? '';
      for (const line of galleryBlock.split('\n')) {
        const item = line.match(/^\s*-\s+(.+?)\s*$/)?.[1];
        if (!item) continue;
        const plain = item.replace(/^["']|["']$/g, '');
        const obj = plain.match(/^image:\s*(.+)$/)?.[1]?.trim().replace(/^["']|["']$/g, '');
        images.push(obj ?? plain);
      }
      entries.push({ path, title, serial, images, text });
    }
  }
  return entries;
}

function targetName(entry, file, position) {
  const serialSlug = entry.serial ? slug(entry.serial) : '';
  let titleSlug = slug(entry.title);
  if (serialSlug) {
    // le numéro figure parfois déjà dans le titre (« … n°016116 »)
    if (titleSlug.endsWith(`-n${serialSlug}`)) titleSlug = titleSlug.slice(0, -(serialSlug.length + 2));
    else if (titleSlug.endsWith(`-${serialSlug}`)) titleSlug = titleSlug.slice(0, -(serialSlug.length + 1));
  }
  const baseName = serialSlug ? `${titleSlug}-${serialSlug}` : titleSlug;
  const ext = extname(file).toLowerCase();
  return `${baseName}-${position}${ext}`;
}

// --- exécution ---
const entries = readEntries();
const byImage = new Map();
for (const entry of entries) {
  for (const ref of entry.images) {
    if (!byImage.has(ref)) byImage.set(ref, entry);
  }
}

let errors = 0;
const planned = [];

for (const file of addedFiles()) {
  if (!IMAGE_RE.test(file)) continue;
  const rel = '/' + relative(join(ROOT, 'public'), file).replace(/\\/g, '/');
  const entry = byImage.get(rel);
  if (!entry) {
    console.log(`· ${basename(file)} : aucune fiche ne le référence, ignoré`);
    continue;
  }
  if (!entry.serial) {
    console.warn(`! ${basename(file)} : la fiche « ${entry.title} » n’a pas de numéro de série, ignoré`);
    errors += 1;
    continue;
  }
  const position = entry.images.indexOf(rel) + 1;
  if (position < 1) continue;

  let name = targetName(entry, file, position);
  let attempt = position;
  while (
    existsSync(join(dirname(file), name)) &&
    join(dirname(file), name) !== file
  ) {
    attempt += 1;
    name = targetName(entry, file, attempt);
  }
  const dest = join(dirname(file), name);
  if (dest === file) continue;

  const newRel = rel.replace(basename(rel), name);
  planned.push({ file, dest, entry, rel, newRel });
}

if (planned.length === 0) {
  console.log('Rien à renommer.');
  process.exit(errors ? 1 : 0);
}

for (const { file, dest, entry, rel, newRel } of planned) {
  console.log(`${dryRun ? '≈' : '→'} ${relative(ROOT, file)} → ${relative(ROOT, dest)}`);
  if (dryRun) continue;
  renameSync(file, dest);
  const updated = entry.text.split(rel).join(newRel);
  writeFileSync(entry.path, updated);
  entry.text = updated;
}

if (dryRun) console.log('\nMode simulation : aucun fichier modifié.');
process.exit(errors ? 1 : 0);
