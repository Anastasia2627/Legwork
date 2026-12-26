import {test,expect} from '@playwright/test';

function trackModules(page){
 const paths=[];
 page.on('request',request=>{const p=new URL(request.url()).pathname;if(p.endsWith('.js'))paths.push(p)});
 return paths;
}

test('English storefront does not download non-English dictionaries or duplicate runtimes',async({page})=>{
 const paths=trackModules(page);
 await page.goto('/#/shop');
 await expect(page.locator('.shop-results-grid')).toBeVisible();
 expect(paths.filter(p=>/^\/(?:uk-ui|i18n-es|es-.+)\.js$/.test(p))).toEqual([]);
 for(const path of ['/i18n-runtime.js','/skeletons.js','/student-workspace.js'])expect(paths.filter(p=>p===path)).toHaveLength(1);
});

test('Ukrainian reload loads only Ukrainian; direct Spanish URL selects Spanish before first render',async({page})=>{
 const paths=trackModules(page);
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 await page.goto('/#/shop');
 await expect(page.locator('main h1')).toHaveText('Відеоуроки');
 await expect(page.locator('html')).toHaveAttribute('lang','uk');
 await expect(page.locator('#shopSearch')).toHaveAttribute('placeholder','Пошук уроків');
 await expect(page.locator('footer .footer-links a').first()).toHaveText('Головна');
 expect(paths.filter(p=>p==='/uk-ui.js')).toHaveLength(1);
 expect(paths.some(p=>p.startsWith('/es-')||p==='/i18n-es.js')).toBeFalsy();
 paths.length=0;
 await page.goto('/es/shop');
 await expect(page.locator('.shop-results-grid')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await expect(page.locator('main h1')).toHaveText('Videoclases');
 await expect(page.locator('#shopSearch')).toHaveAttribute('placeholder','Buscar clases');
 await expect(page.locator('footer .footer-links a').first()).toHaveText('Inicio');
 for(const path of ['/i18n-es.js','/es-public.js'])expect(paths.filter(p=>p===path)).toHaveLength(1);
 expect(paths).not.toContain('/uk-ui.js');
});

test('language changes in student settings load once and restore the English footer',async({page})=>{
 const fixture={id:41,name:'Student',role:'student',email:'test@example.org'};
 const profile={'/api/me':{user:fixture},'/api/dashboard':{enrollments:[],lessonAccess:[],progress:[],mentorships:[],orders:[]},'/api/account/email-status':{verified:true},'/api/account/deletion-request':{request:null},'/api/account/sessions':{active_sessions:1,max_sessions:4},'/api/account/email-preferences':{entries:[]},'/api/account/notifications':{items:[]},'/api/account/saved-classes':{ids:[]},'/api/account/practice-collections':{revision:0,collections:[]}};
 for(const [path,json] of Object.entries(profile))await page.route('**'+path,r=>r.fulfill({json}));
 const paths=trackModules(page);
 await page.goto('/#/account?tab=profile');
 const choose=page.locator('#studentLanguage');
 await expect(choose).toBeVisible();
 await choose.selectOption('uk');
 await expect(page.locator('html')).toHaveAttribute('lang','uk');
 await expect(page.locator('footer .footer-links a').first()).toHaveText('Головна');
 await choose.selectOption('es');
 await expect(page.locator('html')).toHaveAttribute('lang','es');
 await expect(page.locator('footer .footer-links a').first()).toHaveText('Inicio');
 await choose.selectOption('uk');
 await expect(page.locator('html')).toHaveAttribute('lang','uk');
 await choose.selectOption('en');
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page.locator('footer .footer-links a').first()).toHaveText('Home');
 for(const path of ['/uk-ui.js','/es-public.js'])expect(paths.filter(p=>p===path)).toHaveLength(1);
});

test('if a saved language asset fails, the English interface still loads and the preference survives',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('legwork_lang','uk'));
 await page.route('**/uk-ui.js*',r=>r.abort());
 await page.goto('/#/login');
 await expect(page.locator('main h1')).toHaveText('Welcome back.');
 await expect(page.locator('#toast')).toContainText('Не вдалося завантажити');
 expect(await page.evaluate(()=>localStorage.getItem('legwork_lang'))).toBe('uk');
});
