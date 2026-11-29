import { readFileSync, readdirSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { resolve, relative, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, brotliCompressSync } from 'node:zlib';

// Only static imports: dynamic imports are fetched by their own entry points.
export function staticFiles(manifest, keys) {
  const visited = new Set();
  const files = new Set();
  function visit(key) {
    if (visited.has(key)) return;
    visited.add(key);
    const chunk = manifest[key];
    if (!chunk) throw new Error('Missing manifest entry: ' + key);
    for (const file of [chunk.file, ...(chunk.css ?? [])]) {
      if (file && /\.(?:js|css)$/.test(file)) files.add(file);
    }
    for (const imported of chunk.imports ?? []) visit(imported);
  }
  for (const key of keys) visit(key);
  return [...files].sort();
}

export function summarize(files, sizes) {
  return [...new Set(files)].reduce((total,file)=>{
    const size = sizes.get(file);
    if (!size) throw new Error('Missing built file: ' + file);
    return {files:total.files+1,raw:total.raw+size.raw,gzip:total.gzip+size.gzip,brotli:total.brotli+size.brotli};
  },{files:0,raw:0,gzip:0,brotli:0});
}

function walk(root) {
  return readdirSync(root,{withFileTypes:true}).flatMap(entry=>{
    const path = join(root,entry.name);
    return entry.isDirectory() ? walk(path) : entry.isFile() ? [path] : [];
  });
}

export function reportBuild(dist) {
  const manifest = JSON.parse(readFileSync(join(dist,'.vite','manifest.json'),'utf8'));
  const all = walk(dist);
  const sizes = new Map();
  for(const path of all.filter(path=>/\.(?:js|css)$/.test(path))) {
    const bytes=readFileSync(path);
    sizes.set(relative(dist,path).replaceAll('\\','/'),{raw:bytes.length,gzip:gzipSync(bytes).length,brotli:brotliCompressSync(bytes).length});
  }
  const entryKeys=Object.keys(manifest).filter(key=>manifest[key].isEntry);
  if(!entryKeys.length) throw new Error('No build entry in Vite manifest');
  const initial=staticFiles(manifest,entryKeys);
  const initialSet=new Set(initial);
  const routes=Object.keys(manifest).filter(key=>manifest[key].isDynamicEntry && /^src\/pages\//.test(key)).sort().map(key=>{
    const files=staticFiles(manifest,[key]);
    return {routeModule:key,standalone:summarize(files,sizes),additionalToEntry:summarize(files.filter(file=>!initialSet.has(file)),sizes)};
  });
  return {
    schemaVersion:1,
    commit:process.env.GITHUB_SHA ?? null,
    totalDistBytes:all.reduce((sum,path)=>sum+statSync(path).size,0),
    allJavaScriptAndCss:summarize([...sizes.keys()],sizes),
    initialEntry:summarize(initial,sizes),
    routes,
    largestAssets:[...sizes.entries()].map(([file,size])=>({file,...size})).sort((a,b)=>b.raw-a.raw || a.file.localeCompare(b.file)).slice(0,12),
  };
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const report=reportBuild(resolve(process.argv[2] ?? 'dist'));
  const output=resolve(process.argv[3] ?? 'test-results/bundle-report.json');
  mkdirSync(dirname(output),{recursive:true});
  writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  const kib = bytes => (bytes/1024).toFixed(1)+' KiB';
  console.log('Total dist (file bytes):',kib(report.totalDistBytes));
  console.log('Static entry JS/CSS:',kib(report.initialEntry.raw),'gzip',kib(report.initialEntry.gzip),'brotli',kib(report.initialEntry.brotli));
  console.log('All built JS/CSS:',kib(report.allJavaScriptAndCss.raw),'gzip',kib(report.allJavaScriptAndCss.gzip));
  console.table(report.largestAssets.map(asset=>({asset:asset.file,raw:kib(asset.raw),gzip:kib(asset.gzip),brotli:kib(asset.brotli)})));
  console.table(report.routes.map(route=>({module:route.routeModule,additionalGzip:kib(route.additionalToEntry.gzip),additionalBrotli:kib(route.additionalToEntry.brotli)})));
  console.log('Report:',output);
}
