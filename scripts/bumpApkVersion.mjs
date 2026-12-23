// scripts/bumpApkVersion.mjs
// Incrementa automaticamente a versão do APK no padrão JSA-001#1 .. JSA-001#9 -> JSA-002#1
// Uso:
//   node scripts/bumpApkVersion.mjs                (BIG-PREVENÇÃO)
//   node scripts/bumpApkVersion.mjs --app=jsa-std  (JSA-STD)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const isStd = process.argv.some((a) => a === '--app=jsa-std' || a === 'jsa-std');
const appLabel = isStd ? 'JSA-STD' : 'BIG-PREVENÇÃO';
const versionFile = path.join(rootDir, 'src', 'config', isStd ? 'apkVersionStd.json' : 'apkVersion.json');
const gradleFile = path.join(rootDir, 'android', 'app', 'build.gradle');
const flavorName = isStd ? 'jsaStd' : 'bigPrevencao';

let data = { major: 1, patch: 0, version: 'JSA-001#1', versionCode: 0 };
if (fs.existsSync(versionFile)) {
  try {
    data = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
  } catch {}
}

let major = Number(data.major) || 1;
let patch = Number(data.patch) || 0;
let versionCode = (Number(data.versionCode) || 0) + 1;

if (patch >= 9) {
  major += 1;
  patch = 1;
} else {
  patch += 1;
}

const version = `JSA-${String(major).padStart(3, '0')}#${patch}`;
const nextData = {
  major,
  patch,
  version,
  versionCode,
  updatedAt: new Date().toISOString(),
};

fs.mkdirSync(path.dirname(versionFile), { recursive: true });
fs.writeFileSync(versionFile, JSON.stringify(nextData, null, 2) + '\n', 'utf8');

if (fs.existsSync(gradleFile)) {
  let gradle = fs.readFileSync(gradleFile, 'utf8');
  const flavorRegex = new RegExp(`(${flavorName}\\s*\\{[\\s\\S]*?versionCode\\s+)\\d+([\\s\\S]*?versionName\\s+)"[^"]*"`);
  if (flavorRegex.test(gradle)) {
    gradle = gradle.replace(flavorRegex, `$1${versionCode}$2"${version}"`);
  } else if (!isStd) {
    gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
    gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
  }
  fs.writeFileSync(gradleFile, gradle, 'utf8');
}

console.log(`✅ Versão do APK [${appLabel}] atualizada para: ${version} (versionCode ${versionCode})`);
