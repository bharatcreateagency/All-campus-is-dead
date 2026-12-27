// Bundle the game into one offline HTML file.
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
let html=read('index.html');
html=html.replace('<link rel="stylesheet" href="style.css">','<style>\n'+read('style.css')+'\n</style>');
html=html.replace('<link rel="stylesheet" href="theme.css">','<style>\n'+read('theme.css')+'\n</style>');
for(const name of ['world.js','art.js','core.js','map-view.js','ui.js']){
  html=html.replace('<script src="'+name+'"></script>','<script>\n'+read(name).replace(/<\/script/gi,'<\\/script')+'\n</script>');
}
const target=process.argv[2]||path.join(__dirname,'All Campus Is Dead.html');
fs.writeFileSync(target,html,'utf8');console.log('Built '+target);
