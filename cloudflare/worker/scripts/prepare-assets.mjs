import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const run=promisify(execFile);
const here=dirname(fileURLToPath(import.meta.url));
const worker=resolve(here,'..');
const root=resolve(worker,'../..');
const sourceZip=join(root,'DonasiKita-main.zip');
const publicDir=join(worker,'public');
const tmp=await mkdtemp(join(tmpdir(),'donasikita-ui-'));
const src=join(tmp,'DonasiKita-main');
const routes={
 'index.html':'/','kategori.html':'/kategori','kategori_kemanusiaan.html':'/kategori/kemanusiaan',
 'akun.html':'/akun','before_login.html':'/login','login.html':'/login','daftar.html':'/daftar',
 'lupa_katasandi.html':'/lupa-katasandi','ubah_katasandi.html':'/ubah-katasandi','ubah_katasandi2.html':'/ubah-katasandi',
 'detail_post.html':'/kategori','cerita.html':'/kategori','donasi.html':'/donasi',
 'konfirmasi_donasi.html':'/konfirmasi-donasi','pembayaran.html':'/pembayaran',
 'pembayaran_berhasil.html':'/pembayaran/berhasil','profile.html':'/profil','edit_profile.html':'/profil/edit',
 'riwayat.html':'/riwayat','faq.html':'/faq','faq2.html':'/faq',
 'syarat-ketentuan.html':'/syarat-ketentuan','syarat-ketentuan2.html':'/syarat-ketentuan',
 'tentang-donasikita.html':'/tentang','tentang-donasikita2.html':'/tentang'
};
function rewrite(html){
 html=html.replace(/(?:\.\/)?src\/output\.css/g,'/src/output.css');
 html=html.replace(/(?:\.\/|\/)?dist\/+assets\//g,'/dist/assets/');
 html=html.replace(/(?<!dist\/)assets\/images\//g,'/dist/assets/images/');
 html=html.replace(/href=(['"])(?:\.\/)?([^'"]+\.html)(\?[^'"]*)?(#[^'"]*)?\1/gi,(all,q,file,query='',hash='')=>{
   const dest=routes[file.split('/').pop()]; return dest?('href='+q+dest+query+hash+q):all;
 });
 if(!/<script[^>]+src=["']\/app\.js["']/i.test(html)){
   const tag='<script defer src="/app.js"></script>';
   html=html.replace(/<\/body>/i,tag+'</body>');
   if(!html.includes(tag))html+=tag;
 }
 return html;
}
try{
 await mkdir(publicDir,{recursive:true});
 for(const entry of await readdir(publicDir,{withFileTypes:true})) if(entry.name!=='app.js') await rm(join(publicDir,entry.name),{recursive:true,force:true});
 await run('unzip',['-q',sourceZip,'-d',tmp]);
 await mkdir(join(publicDir,'dist'),{recursive:true});
 await cp(join(src,'dist','assets'),join(publicDir,'dist','assets'),{recursive:true});
 await mkdir(join(publicDir,'src'),{recursive:true});
 await cp(join(src,'src','output.css'),join(publicDir,'src','output.css'));
 const pages=(await readdir(src,{withFileTypes:true})).filter(x=>x.isFile()&&x.name.endsWith('.html'));
 for(const item of pages)await writeFile(join(publicDir,item.name),rewrite(await readFile(join(src,item.name),'utf8')),'utf8');
 let assetCount=0;
 async function count(dir){for(const e of await readdir(dir,{withFileTypes:true})){if(e.isDirectory())await count(join(dir,e.name));else assetCount++;}}
 await count(join(publicDir,'dist','assets'));
 console.log(JSON.stringify({pages:pages.length,assets:assetCount+1,output:publicDir,excluded:['node_modules','package-lock.json','source CSS']}));
}finally{await rm(tmp,{recursive:true,force:true});}