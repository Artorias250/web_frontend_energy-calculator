import { execFileSync } from 'node:child_process';
import { isIP } from 'node:net';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2);const index=args.indexOf('--ip');const ip=index>=0?args[index+1]:undefined;
if (!ip || !isIP(ip)) {console.error('Укажите Wi-Fi IP ноутбука: npm run certs:create -- --ip 192.168.1.10');process.exit(1);}
const dir=resolve(root,'certs');mkdirSync(dir,{recursive:true});
const ca=join(dir,'rootCA.crt'),caKey=join(dir,'rootCA.key');
const run=args=>execFileSync('openssl',args,{stdio:'pipe'});
if (!existsSync(ca)||!existsSync(caKey)) {
  if(existsSync(ca)||existsSync(caKey))throw new Error('Неполная пара CA: восстановите отсутствующий файл, чтобы сохранить доверие устройств.');
  run(['req','-x509','-newkey','rsa:2048','-nodes','-days','3650','-keyout',caKey,'-out',ca,
    '-subj','/CN=Appliances Lab Local CA','-addext','basicConstraints=critical,CA:TRUE','-addext','keyUsage=critical,keyCertSign,cRLSign']);
}
const temp=mkdtempSync(join(tmpdir(),'appliances-cert-'));
try {
  const ext=join(temp,'extensions.cnf');
  writeFileSync(ext,`basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost,IP:127.0.0.1,IP:::1,IP:${ip}\n`);
  const csr=join(temp,'server.csr');
  run(['req','-new','-newkey','rsa:2048','-nodes','-keyout',join(dir,'server.key'),'-out',csr,'-subj','/CN=Appliances HTTPS Gateway']);
  run(['x509','-req','-in',csr,'-CA',ca,'-CAkey',caKey,'-CAcreateserial','-out',join(dir,'server.crt'),'-days','365','-sha256','-extfile',ext]);
  copyFileSync(ca,join(dir,'install-on-phone.crt'));
  console.log(`Сертификат создан для localhost, 127.0.0.1, ::1 и ${ip}.`);
  console.log(`На телефон переносится только: ${join(dir,'install-on-phone.crt')}`);
  console.log('Установите его как доверенный сертификат ЦС. Приватные .key остаются на ноутбуке.');
  console.log('При смене Wi-Fi IP повторите команду: CA сохранится, перевыпустится только серверный сертификат.');
} finally {rmSync(temp,{recursive:true,force:true});}
