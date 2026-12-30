#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const MODULE_ORDER = [
  'levels.js',
  'audio.js',
  'physics.js',
  'renderer.js',
  'main.js',
];

function transformModule(moduleName, rawSource) {
  const exportedBindings = []; // { local, exported }
  let code = rawSource;

  // 1. Replace ES relative imports with destructuring from __sumiModules registry
  code = code.replace(
    /^\s*import\s+([\s\S]*?)\s+from\s+['"]\.\/([^'"]+)['"]\s*;?\s*$/gm,
    (_, clause, targetFile) => {
      const normalizedTarget = targetFile.endsWith('.js') ? targetFile : `${targetFile}.js`;
      const trimmed = clause.trim();

      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        const inner = trimmed.slice(1, -1);
        const mapped = inner
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean)
          .map((part) => {
            const asMatch = part.match(/^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$/);
            if (asMatch) {
              return `${asMatch[1]}: ${asMatch[2]}`;
            }
            return part;
          })
          .join(', ');
        return `const { ${mapped} } = __sumiModules[${JSON.stringify(normalizedTarget)}];`;
      }

      if (trimmed.startsWith('* as ')) {
        const ns = trimmed.slice(5).trim();
        return `const ${ns} = __sumiModules[${JSON.stringify(normalizedTarget)}];`;
      }

      return `const ${trimmed} = __sumiModules[${JSON.stringify(normalizedTarget)}].default;`;
    }
  );

  // Strip side-effect-only relative imports: import './foo.js';
  code = code.replace(/^\s*import\s+['"]\.\/[^'"]+['"]\s*;?\s*$/gm, '');

  // Fail loudly if any external import remained
  if (/^\s*import\s+/m.test(code)) {
    throw new Error(`Unsupported or external import remaining in ${moduleName}`);
  }

  // 2. Transform export declarations while recording exported identifiers
  code = code.replace(
    /^\s*export\s+default\s+(async\s+function|function|class)\s+([A-Za-z0-9_$]+)/gm,
    (_, kind, name) => {
      exportedBindings.push({ local: name, exported: 'default' });
      exportedBindings.push({ local: name, exported: name });
      return `${kind} ${name}`;
    }
  );

  code = code.replace(/^\s*export\s+default\s+/gm, () => {
    exportedBindings.push({ local: '__defaultExport', exported: 'default' });
    return 'const __defaultExport = ';
  });

  code = code.replace(
    /^\s*export\s+(async\s+function|function|class)\s+([A-Za-z0-9_$]+)/gm,
    (_, kind, name) => {
      exportedBindings.push({ local: name, exported: name });
      return `${kind} ${name}`;
    }
  );

  code = code.replace(
    /^\s*export\s+(const|let|var)\s+([A-Za-z0-9_$]+)/gm,
    (_, kind, name) => {
      exportedBindings.push({ local: name, exported: name });
      return `${kind} ${name}`;
    }
  );

  code = code.replace(/^\s*export\s*\{([\s\S]*?)\}\s*;?\s*$/gm, (_, list) => {
    const items = list
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const item of items) {
      const asMatch = item.match(/^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$/);
      if (asMatch) {
        exportedBindings.push({ local: asMatch[1], exported: asMatch[2] });
      } else {
        exportedBindings.push({ local: item, exported: item });
      }
    }
    return '';
  });

  const seenExports = new Set();
  const returnEntries = [];
  for (const binding of exportedBindings) {
    if (seenExports.has(binding.exported)) continue;
    seenExports.add(binding.exported);
    if (binding.exported === binding.local) {
      returnEntries.push(binding.local);
    } else {
      returnEntries.push(`${JSON.stringify(binding.exported)}: ${binding.local}`);
    }
  }

  return [
    `  // --- Module: src/${moduleName} ---`,
    `  __sumiModules[${JSON.stringify(moduleName)}] = (() => {`,
    code,
    `    return { ${returnEntries.join(', ')} };`,
    `  })();`,
  ].join('\n');
}

function buildBundle() {
  const indexHtmlPath = path.join(ROOT_DIR, 'index.html');
  const stylesPath = path.join(ROOT_DIR, 'src', 'styles.css');
  const distDir = path.join(ROOT_DIR, 'dist');
  const outHtmlPath = path.join(distDir, 'sumi-ne.html');

  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error(`Missing index.html at ${indexHtmlPath}`);
  }
  if (!fs.existsSync(stylesPath)) {
    throw new Error(`Missing src/styles.css at ${stylesPath}`);
  }

  const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const stylesCss = fs.readFileSync(stylesPath, 'utf8');

  const wrappedModules = [];
  for (const modName of MODULE_ORDER) {
    const modPath = path.join(ROOT_DIR, 'src', modName);
    if (!fs.existsSync(modPath)) {
      throw new Error(`Missing src/${modName} at ${modPath}`);
    }
    const rawJs = fs.readFileSync(modPath, 'utf8');
    wrappedModules.push(transformModule(modName, rawJs));
  }

  const combinedJs = [
    '(function () {',
    "  'use strict';",
    '  const __sumiModules = Object.create(null);',
    '',
    wrappedModules.join('\n\n'),
    '})();',
  ].join('\n');

  // Validate syntax of combined IIFE with Node's vm.Script
  new vm.Script(combinedJs, { filename: 'sumi-ne.bundle.js' });

  // Escape any literal </script inside JS string literals so HTML parser never closes <script> early
  const safeCombinedJs = combinedJs.replace(/<\/script/gi, '<\\/script');
  const safeStylesCss = stylesCss.replace(/<\/style/gi, '<\\/style');

  let bundledHtml = indexHtml;

  // Inline src/styles.css
  const styleLinkRegex = /<link\b[^>]*href=["'](?:\.\/)?src\/styles\.css["'][^>]*>/i;
  if (!styleLinkRegex.test(bundledHtml)) {
    throw new Error('Could not find <link ... href="./src/styles.css"> in index.html');
  }
  bundledHtml = bundledHtml.replace(styleLinkRegex, () => `<style>\n${safeStylesCss}\n</style>`);

  // Inline bundled JS
  const scriptTagRegex = /<script\b[^>]*src=["'](?:\.\/)?src\/main\.js["'][^>]*>\s*<\/script>/i;
  if (!scriptTagRegex.test(bundledHtml)) {
    throw new Error('Could not find <script ... src="./src/main.js"></script> in index.html');
  }
  bundledHtml = bundledHtml.replace(scriptTagRegex, () => `<script>\n${safeCombinedJs}\n</script>`);

  // Assert zero external HTTP(S) script or stylesheet URLs remain
  if (/<script\b[^>]*\bsrc=["']https?:\/\//i.test(bundledHtml)) {
    throw new Error('External <script src="http..."> found in dist/sumi-ne.html');
  }
  if (/<link\b[^>]*\bhref=["']https?:\/\//i.test(bundledHtml)) {
    throw new Error('External <link href="http..."> found in dist/sumi-ne.html');
  }

  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(outHtmlPath, bundledHtml, 'utf8');

  const sizeKb = (Buffer.byteLength(bundledHtml, 'utf8') / 1024).toFixed(1);
  console.log(`Built ${outHtmlPath} (${sizeKb} KB, vm.Script verified, 0 external dependencies)`);
}

buildBundle();
