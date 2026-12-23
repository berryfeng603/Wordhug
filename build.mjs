import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs'
const files=Object.fromEntries(['index.html','fold.js','lexicon.js','analysis.js','live.js'].map(n=>[n,read('docs/'+n,'utf8')]))
files['config.js']='window.ROOM_SERVER=true;'
mkdirSync('worker',{recursive:true})
writeFileSync('worker/index.js','const files='+JSON.stringify(files)+';\n'+files['fold.js']+read('server.js','utf8'))
