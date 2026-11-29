import { describe, expect, it } from 'vitest';
import { staticFiles, summarize } from './bundle-report.mjs';
const manifest={
  'index.html':{file:'assets/index.js',imports:['shared'],dynamicImports:['src/pages/Index.tsx'],css:['assets/index.css'],isEntry:true},
  shared:{file:'assets/shared.js',imports:['cycle'],css:['assets/index.css']},
  cycle:{file:'assets/cycle.js',imports:['shared']},
  'src/pages/Index.tsx':{file:'assets/home.js',imports:['shared'],isDynamicEntry:true},
};
describe('bundle report',()=>{
  it('follows static dependencies once, not lazy pages or cycles',()=>{
    expect(staticFiles(manifest,['index.html'])).toEqual(['assets/cycle.js','assets/index.css','assets/index.js','assets/shared.js']);
  });
  it('isolates the incremental route files from the entry closure',()=>{
    const initial=new Set(staticFiles(manifest,['index.html']));
    expect(staticFiles(manifest,['src/pages/Index.tsx']).filter(file=>!initial.has(file))).toEqual(['assets/home.js']);
  });
  it('counts each file once and fails on missing assets',()=>{
    const sizes=new Map([['a',{raw:100,gzip:50,brotli:40}]]);
    expect(summarize(['a','a'],sizes)).toEqual({files:1,raw:100,gzip:50,brotli:40});
    expect(()=>summarize(['missing'],sizes)).toThrow('Missing built file');
  });
});
