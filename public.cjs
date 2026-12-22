const fs=require('fs')
const dir='public-dist/'
const js=process.env.ESBUILD_BINARY_PATH?require('child_process').execFileSync(process.env.ESBUILD_BINARY_PATH,['player.jsx','--bundle','--minify','--define:LOCAL_FILES=true'],{encoding:'utf8',maxBuffer:8000000}):require('esbuild').buildSync({
 entryPoints:['player.jsx'],bundle:true,minify:true,write:false,define:{LOCAL_FILES:'true'}
}).outputFiles[0].text
new Function(js)
const css=fs.readFileSync('theme.css','utf8').replace('NOISE',fs.readFileSync('grain.png','base64'))
const page=fs.readFileSync('index.html','utf8').replace('</style>',css+'</style>').replace('<script>/*BUNDLE*/</script>','<script src="./orbit.js"></script>')
if(/SONG_BYTES|audio\/mpeg;base64|track\.mp3|woff2/.test(js+page))throw Error('Unexpected embedded media')
fs.mkdirSync(dir,{recursive:true})
fs.writeFileSync(dir+'index.html',page)
fs.writeFileSync(dir+'orbit.js',js)
