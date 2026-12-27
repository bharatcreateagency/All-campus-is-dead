// Local development server. No packages or build step required.
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const files=new Map([
  ['/',['index.html','text/html; charset=utf-8']],
  ['/index.html',['index.html','text/html; charset=utf-8']],
  ['/style.css',['style.css','text/css; charset=utf-8']],
  ['/theme.css',['theme.css','text/css; charset=utf-8']],
  ...['world.js','art.js','core.js','map-view.js','ui.js'].map(n=>['/'+n,[n,'text/javascript; charset=utf-8']])
]);
const port=Number(process.env.PORT||8080);
http.createServer((req,res)=>{
  const item=files.get(req.url.split('?')[0]);
  if(!item){res.writeHead(404);res.end('Not found');return;}
  fs.readFile(path.join(__dirname,item[0]),(err,data)=>{
    if(err){res.writeHead(500);res.end('File unavailable');return;}
    res.writeHead(200,{'Content-Type':item[1]});res.end(data);
  });
}).listen(port,'127.0.0.1',()=>console.log('All Campus Is Dead · http://127.0.0.1:'+port));
