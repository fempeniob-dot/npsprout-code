const esbuild=require('esbuild');
esbuild.buildSync({entryPoints:['tests/phase5-runtime-fixture.tsx'],bundle:true,format:'iife',platform:'browser',target:'es2022',jsx:'automatic',outfile:'../reference/orchestrator-v3/phase5-fixture.js',define:{'process.env.NODE_ENV':'"development"'},alias:{'@':process.cwd()},loader:{'.css':'empty'}});
