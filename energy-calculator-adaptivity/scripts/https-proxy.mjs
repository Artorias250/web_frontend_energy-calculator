import { createServer as createHttpsServer } from 'node:https';
import http from 'node:http';
import https from 'node:https';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { resolve, extname, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json', '.webmanifest':'application/manifest+json',
  '.png':'image/png', '.svg':'image/svg+xml', '.ico':'image/x-icon', '.mp4':'video/mp4', '.woff2':'font/woff2' };

// Node.js раздаёт собранный React и завершает TLS; API/S3 доступны браузеру через тот же origin.
export function createGateway({ key, cert, staticRoot, apiTarget, s3Target, timeout = 30000 }) {
  const root = resolve(staticRoot);
  function fail(res, status, message) {
    if (res.headersSent) { res.destroy(); return; }
    res.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
    res.end(JSON.stringify({message}));
  }
  function proxy(req, res, target, stripS3 = false) {
    const upstream = new URL(target);
    const client = upstream.protocol === 'https:' ? https : http;
    const headers = {...req.headers, host:upstream.host, 'x-forwarded-proto':'https',
      'x-forwarded-host':req.headers.host, 'x-forwarded-for':req.socket.remoteAddress};
    const path = stripS3 ? req.url.replace(/^\/s3(?=\/|\?|$)/,'') || '/' : req.url;
    const request = client.request(upstream, {method:req.method, path, headers, timeout}, response => {
      const responseHeaders = {...response.headers};
      if (!stripS3) {
        responseHeaders['cache-control']='no-store';
        // Cookie работает только по HTTPS на внешнем адресе шлюза.
        if (responseHeaders['set-cookie']) responseHeaders['set-cookie'] = responseHeaders['set-cookie'].map(
          cookie => /^sessionId=/.test(cookie) && !/;\s*secure(?:;|$)/i.test(cookie) ? `${cookie}; Secure` : cookie,
        );
      }
      res.writeHead(response.statusCode || 502,responseHeaders);
      response.pipe(res);
    });
    request.on('timeout',()=>request.destroy(new Error('upstream timeout')));
    request.on('error',()=>fail(res,502,'Не удалось подключиться к серверу. Проверьте запуск NestJS/MinIO.'));
    req.on('aborted',()=>request.destroy());
    res.on('close',()=>{if(!res.writableEnded) request.destroy();});
    req.pipe(request);
  }
  return createHttpsServer({key,cert},(req,res)=>{
    const url = new URL(req.url,'https://gateway.local');
    if (/^\/api(?:\/|$)/.test(url.pathname)) return proxy(req,res,apiTarget);
    if (/^\/s3(?:\/|$)/.test(url.pathname)) return proxy(req,res,s3Target,true);
    if (url.pathname==='/healthz') {res.setHeader('Content-Type','application/json');res.end(JSON.stringify({https:true,mode:'local'}));return;}
    if (!['GET','HEAD'].includes(req.method)) return fail(res,405,'Метод не поддерживается');
    let pathname;
    try {pathname=decodeURIComponent(url.pathname);} catch {return fail(res,400,'Некорректный адрес');}
    let file=resolve(root,`.${pathname}`);
    if (!file.startsWith(root+sep) && file!==root) return fail(res,403,'Недопустимый путь');
    if (existsSync(file) && statSync(file).isDirectory()) file=resolve(file,'index.html');
    if (!existsSync(file)) {
      // SPA fallback только для HTML-навигации. Не маскируем отсутствующие файлы под index.html.
      if (!extname(pathname) && req.headers.accept?.includes('text/html')) file=resolve(root,'index.html');
      else return fail(res,404,'Файл не найден');
    }
    if (!existsSync(file) || !statSync(file).isFile()) return fail(res,404,'Сначала соберите frontend: npm run build');
    const size=statSync(file).size;const mime=types[extname(file)]||'application/octet-stream';
    const headers={'Content-Type':mime,'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff',
      'Cache-Control':/index\.html$|sw\.js$|webmanifest$/.test(file)?'no-cache':file.includes(`${sep}assets${sep}`)?'public, max-age=31536000, immutable':'public, max-age=3600'};
    let start=0,end=size-1,status=200;
    if (req.headers.range) {
      const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
      if (!range || (!range[1]&&!range[2])) {res.writeHead(416,{'Content-Range':`bytes */${size}`});res.end();return;}
      if (!range[1]) start=Math.max(0,size-Number(range[2]));
      else {start=Number(range[1]);if(range[2])end=Math.min(size-1,Number(range[2]));}
      if (!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=size) {res.writeHead(416,{'Content-Range':`bytes */${size}`});res.end();return;}
      status=206;headers['Content-Range']=`bytes ${start}-${end}/${size}`;
    }
    headers['Content-Length']=Math.max(0,end-start+1);
    res.writeHead(status,headers);
    if(req.method==='HEAD'||size===0){res.end();return;}
    const stream=createReadStream(file,{start,end});stream.on('error',()=>res.destroy());stream.pipe(res);
  });
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const envFile=resolve(projectRoot,'.proxy.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const certDir=resolve(projectRoot,'certs');
  const keyFile=process.env.TLS_KEY || resolve(certDir,'server.key');
  const certFile=process.env.TLS_CERT || resolve(certDir,'server.crt');
  if (!existsSync(keyFile)||!existsSync(certFile)) {
    console.error('Сертификаты не созданы. Выполните npm run certs:create -- --ip <Wi-Fi IP ноутбука>');process.exit(1);
  }
  const staticRoot=resolve(projectRoot,'frontend/dist');
  if(!existsSync(resolve(staticRoot,'index.html'))){console.error('Сначала выполните npm run build из frontend.');process.exit(1);}
  const port=Number(process.env.HTTPS_PORT||8443);
  const server=createGateway({key:readFileSync(keyFile),cert:readFileSync(certFile),staticRoot,
    apiTarget:process.env.API_TARGET||'http://127.0.0.1:3000',s3Target:process.env.S3_TARGET||'http://127.0.0.1:9000'});
  server.on('error',error=>{console.error('Ошибка HTTPS-прокси:',error.message);process.exitCode=1;});
  server.listen(port,process.env.HTTPS_HOST||'0.0.0.0',()=>{
    console.log(`HTTPS: https://localhost:${port}`);
    console.log(`Телефон: https://<Wi-Fi IP ноутбука>:${port}`);
    console.log(`Статика: ${staticRoot}`);
    console.log('/api → NestJS; /s3 → MinIO. Завершение: Ctrl+C.');
  });
}
