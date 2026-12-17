import fs from 'fs';
import path from 'path';

/**
 * Duas cópias do React no bundle quebram os hooks ("Cannot read property 'useContext' of null").
 * Isso já aconteceu: o Moti puxava um react/react-dom próprios via framer-motion.
 */
function findCopies(dir: string, names: Set<string>, found: string[] = []): string[] {
  if (!fs.existsSync(dir)) return found;
  for (const entry of fs.readdirSync(dir)) {
    if (entry.startsWith('.')) continue;
    const full = path.join(dir, entry);
    const pkgs = entry.startsWith('@') ? fs.readdirSync(full).map((e) => path.join(full, e)) : [full];
    for (const pkg of pkgs) {
      const manifest = path.join(pkg, 'package.json');
      if (fs.existsSync(manifest)) {
        const { name } = JSON.parse(fs.readFileSync(manifest, 'utf8'));
        if (names.has(name)) found.push(pkg);
      }
      findCopies(path.join(pkg, 'node_modules'), names, found);
    }
  }
  return found;
}

it('há uma única cópia de react e de react-dom instalada', () => {
  const root = path.join(__dirname, '..', 'node_modules');
  const copies = findCopies(root, new Set(['react', 'react-dom']));
  expect(copies.map((c) => path.relative(root, c)).sort()).toEqual(['react', 'react-dom']);
});
