// O Node 24 resolve o argumento "tests/" pelo index do diretório.
import { readdir } from 'node:fs/promises';
const directory = new URL('./', import.meta.url);
for (const name of (await readdir(directory)).sort()) {
  if (name.endsWith('.test.js')) await import(new URL(name, directory));
}
