import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createGateway } from '../scripts/https-proxy.mjs';

test('HTTPS gateway: TLS, SPA, proxy, cookies, multipart and Range',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'lab7-test-'));
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem'),'-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{stdio:'pipe'});
 writeFileSync(join(dir,'index.html'),'<h1>Test SPA</h1>');writeFileSync(join(dir,'video.mp4'),'0123456789');
 const upstream=http.createServer(async(req,res)=>{
  if(req.url==='/api/login'){res.setHeader('Set-Cookie','sessionId=test; HttpOnly; Path=/; SameSite=Lax');res.end('ok');return;}
  if(req.url==='/appliances/movie.mp4'){res.writeHead(206,{'Content-Range':'bytes 2-4/10','Content-Type':'video/mp4'});res.end('234');return;}
  let body='';for await(const chunk of req)body+=chunk;
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify({path:req.url,method:req.method,body,cookie:req.headers.cookie,proto:req.headers['x-forwarded-proto'],type:req.headers['content-type']}));
 });upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
 const target=`http://127.0.0.1:${upstream.address().port}`;
 const cert=readFileSync(join(dir,'cert.pem'));
 const gateway=createGateway({key:readFileSync(join(dir,'key.pem')),cert,staticRoot:dir,apiTarget:target,s3Target:target});
 gateway.listen(0,'127.0.0.1');await once(gateway,'listening');
 const request=(path,options={})=>new Promise((resolve,reject)=>{
  const req=https.request({hostname:'127.0.0.1',port:gateway.address().port,path,ca:cert,...options},res=>{
   const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}));
  });req.on('error',reject);req.end(options.body);
 });
 try {
  await t.test('trusted TLS and SPA fallback',async()=>{const r=await request('/appliances-catalog',{headers:{Accept:'text/html'}});assert.equal(r.status,200);assert.match(r.body,/Test SPA/);});
  await t.test('missing script is 404, not HTML',async()=>{const r=await request('/missing.js',{headers:{Accept:'text/html'}});assert.equal(r.status,404);});
  await t.test('query and session cookie forwarded',async()=>{const r=await request('/api/appliances?minPower=2000',{headers:{Cookie:'sessionId=abc'}});const body=JSON.parse(r.body);assert.equal(body.path,'/api/appliances?minPower=2000');assert.equal(body.cookie,'sessionId=abc');assert.equal(body.proto,'https');assert.equal(r.headers['cache-control'],'no-store');});
  await t.test('session cookies become Secure',async()=>{const r=await request('/api/login');assert.match(r.headers['set-cookie'][0],/; Secure/);assert.match(r.headers['set-cookie'][0],/HttpOnly/);});
  await t.test('multipart body forwarded without changes',async()=>{const body='--test\r\nContent-Disposition: form-data; name="image"; filename="demo.png"\r\n\r\n123\r\n--test--';const r=await request('/api/appliances',{method:'POST',headers:{'Content-Type':'multipart/form-data; boundary=test'},body});const data=JSON.parse(r.body);assert.equal(data.body,body);assert.equal(data.method,'POST');assert.equal(data.type,'multipart/form-data; boundary=test');});
  await t.test('S3 prefix removed and partial response preserved',async()=>{const r=await request('/s3/appliances/movie.mp4',{headers:{Range:'bytes=2-4'}});assert.equal(r.status,206);assert.equal(r.body,'234');assert.equal(r.headers['content-range'],'bytes 2-4/10');});
  await t.test('static media Range and invalid Range',async()=>{const r=await request('/video.mp4',{headers:{Range:'bytes=2-4'}});assert.equal(r.status,206);assert.equal(r.body,'234');const bad=await request('/video.mp4',{headers:{Range:'bytes=50-60'}});assert.equal(bad.status,416);});
  await new Promise(resolve=>upstream.close(resolve));
  await t.test('unavailable upstream returns 502',async()=>{const r=await request('/api/appliances');assert.equal(r.status,502);assert.match(r.headers['content-type'],/json/);});
 } finally {
  gateway.closeAllConnections();await new Promise(resolve=>gateway.close(resolve));
  if(upstream.listening){upstream.closeAllConnections();await new Promise(resolve=>upstream.close(resolve));}
  rmSync(dir,{recursive:true,force:true});
 }
});
