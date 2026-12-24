const http=require('http'),fs=require('fs'),path=require('path')
const root=path.join(__dirname,'public')
http.createServer((req,res)=>{
 const file=path.join(root,req.url==='/'?'index.html':req.url.split('?')[0])
 if(!file.startsWith(root+path.sep))return res.writeHead(403).end()
 fs.readFile(file,(err,data)=>{
 if(err)return res.writeHead(404).end()
 res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.png':'image/png','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream')
 res.end(data)
 })
}).listen(Number(process.argv[2] || 8093),'127.0.0.1',function(){console.log('http://127.0.0.1:'+this.address().port)})
