import { test, expect } from '@playwright/test';

test('Pages: mock without API, base paths, filter and navigation',async({page})=>{
 const api:string[]=[];const errors:string[]=[];
 page.on('request',r=>{if(/\/api\/(appliances|users)(\/|\?|$)/.test(r.url()))api.push(r.url());});
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('./');await expect(page.locator('.appliance-card')).toHaveCount(6);
 await expect(page.locator('.appliance-card img').first()).toHaveAttribute('src','/web_frontend_energy-calculator/media/kettle.png');
 await page.getByRole('slider').fill('2000');await page.getByRole('button',{name:'ОК',exact:true}).click();await expect(page.locator('.appliance-card')).toHaveCount(2);
 await page.getByRole('link',{name:'Открыть: Электрический чайник'}).click();await expect(page).toHaveURL(/#\/appliances-feed\/1$/);
 await expect(page.locator('video')).toHaveAttribute('src','/web_frontend_energy-calculator/media/kettle.mp4');
 await page.getByRole('link',{name:'← В каталог'}).click();await expect(page.getByRole('slider')).toHaveValue('2000');
 await expect(page.locator('.appliance-card')).toHaveCount(2);
 await page.reload();await expect(page.locator('.appliance-card')).toHaveCount(6);
 await expect(page.getByRole('navigation').getByRole('button',{name:'Вход',exact:true})).toBeDisabled();
 expect(api).toEqual([]);expect(errors).toEqual([]);
});

test('Manifest, service worker and cold offline startup with Range video',async({page,context})=>{
 await page.goto('./');await expect(page.getByText('Готово к работе без сети',{exact:true})).toBeVisible({timeout:30000});
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise<void>(resolve=>navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(),{once:true}));});
 const manifest=await page.evaluate(async()=>await (await fetch(document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href)).json());
 expect(manifest.display).toBe('standalone');expect(manifest.scope).toBe('/web_frontend_energy-calculator/');
 expect(manifest.icons.some((i:{sizes:string})=>i.sizes==='512x512')).toBe(true);
 await context.setOffline(true);
 try {
  await page.reload();await expect(page.locator('.appliance-card')).toHaveCount(6);
  await page.getByRole('link',{name:'Открыть: Электрический чайник'}).click();
  await expect.poll(()=>page.locator('video').evaluate((v:HTMLVideoElement)=>v.readyState),{timeout:15000}).toBeGreaterThanOrEqual(2);
  const range=await page.evaluate(async()=>{
   const response=await fetch('/web_frontend_energy-calculator/media/kettle.mp4',{headers:{Range:'bytes=0-99'}});
   return {status:response.status,bytes:(await response.arrayBuffer()).byteLength};
  });
  expect(range).toEqual({status:206,bytes:100});
  await page.getByRole('link',{name:'← В каталог'}).click();await page.getByRole('slider').fill('3000');await page.getByRole('button',{name:'ОК',exact:true}).click();await expect(page.locator('.appliance-card')).toHaveCount(0);
  // Закрытие вкладки и новое открытие: приложение обслуживается service worker без сети.
  await page.close();const reopened=await context.newPage();await reopened.goto('http://localhost:4174/web_frontend_energy-calculator/#/appliances-catalog');await expect(reopened.locator('.appliance-card')).toHaveCount(6);
 } finally {await context.setOffline(false);}
});

test('Adaptive catalog: 1/2/3/4 columns at explicit widths',async({page})=>{
 await page.goto('./');await expect(page.locator('.appliance-card')).toHaveCount(6);
 for(const [width,columns] of [[320,1],[390,2],[768,3],[1280,4]]){
  await page.setViewportSize({width,height:844});
  const count=await page.locator('.catalog-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  expect(count).toBe(columns);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
});
