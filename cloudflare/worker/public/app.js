(() => {
'use strict';
const $ = s => document.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = v => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(v||0));
const path = location.pathname.replace(/\/+$/,'') || '/';
const query = new URLSearchParams(location.search);
const images = ['/dist/assets/images/Rectangle 2220.jpg','/dist/assets/images/Rectangle 2225.jpg','/dist/assets/images/Rectangle 2225-1.jpg','/dist/assets/images/Rectangle 2225-2.jpg','/dist/assets/images/Rectangle 2225-3.jpg','/dist/assets/images/Rectangle 2225-4.jpg'];
let auth={user:null,csrfToken:null}, wallet={balance:0,transactions:[]}, campaigns=[];
async function api(url,opt={}) {
 const headers=new Headers(opt.headers||{});
 if(opt.body&&!headers.has('content-type')) headers.set('content-type','application/json');
 if(auth.csrfToken&&opt.method&&opt.method.toUpperCase()!=='GET') headers.set('x-csrf-token',auth.csrfToken);
 const res=await fetch(url,{credentials:'same-origin',cache:'no-store',...opt,headers});
 const body=await res.json().catch(()=>({}));
 if(!res.ok) throw new Error(body.error||('Permintaan gagal ('+res.status+').'));
 return body;
}
const style=document.createElement('style');
style.textContent=':root{--g:#65a30d;--d:#365314;--ink:#1f2937;--muted:#6b7280;--line:#e5e7eb}*{box-sizing:border-box}body{margin:0;background:#f8faf5;color:var(--ink);font-family:Poppins,system-ui,sans-serif}.dk{max-width:640px;min-height:100vh;margin:auto;background:#fff;padding-bottom:80px}.head{position:sticky;top:0;z-index:10;background:#fff;border-bottom:1px solid var(--line);padding:12px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px}.brand{color:var(--d);font-weight:800;text-decoration:none}.head nav{display:flex;align-items:center;gap:10px;font-size:12px}.head nav a,.foot a{color:#4b5563;text-decoration:none}.content{padding:20px 18px 26px}.hero{border-radius:22px;background:#d9f99d;padding:22px;display:grid;grid-template-columns:1fr 100px;gap:10px;align-items:center}.hero h1{font-size:25px;line-height:1.2;color:var(--d);margin:8px 0}.hero p{font-size:12px;color:#4d6b2a;line-height:1.6}.hero img{width:100px;max-height:140px;object-fit:contain}.eyebrow{font-size:10px;letter-spacing:1px;font-weight:800;color:var(--g)}.title{font-size:22px;line-height:1.3;margin:6px 0 12px}.section{margin-top:25px}.section h2{font-size:18px;margin:6px 0 12px}.muted{font-size:12px;color:var(--muted);line-height:1.6}.btn{display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:99px;background:var(--g);color:white;text-decoration:none;padding:11px 17px;font-size:12px;font-weight:700;cursor:pointer}.btn.alt{background:#ecfccb;color:var(--d)}.btn[disabled]{opacity:.45;cursor:not-allowed}.chips,.actions{display:flex;gap:8px;flex-wrap:wrap}.chip{border:1px solid var(--line);border-radius:99px;padding:8px 12px;font-size:11px;text-decoration:none;color:#4b5563}.campaign{display:grid;grid-template-columns:105px 1fr;gap:12px;padding:13px 0;border-bottom:1px solid var(--line);color:inherit;text-decoration:none}.campaign img{width:105px;height:105px;border-radius:13px;object-fit:cover;background:#ecfccb}.campaign h3{font-size:13px;line-height:1.4;margin:5px 0}.campaign p{font-size:10px;color:var(--muted);margin:5px 0}.bar{height:7px;border-radius:99px;background:#e5e7eb;overflow:hidden;margin:8px 0}.bar span{display:block;height:100%;background:#84cc16}.stats{display:flex;justify-content:space-between;gap:5px;font-size:10px;color:var(--muted)}.badge{display:inline-block;background:#fff1cc;border:1px solid #f5d88a;color:#855b00;border-radius:7px;padding:4px 7px;font-size:9px;font-weight:800}.notice{padding:12px 14px;border:1px solid #f4d58d;border-radius:12px;background:#fffbeb;color:#805b12;font-size:12px;line-height:1.6;margin:12px 0}.card{border:1px solid var(--line);border-radius:16px;padding:15px;margin:12px 0}.cover{width:100%;height:180px;object-fit:cover;border-radius:14px;background:#ecfccb}.field{display:grid;gap:6px;margin:12px 0;font-size:12px;font-weight:600}.field input,.field textarea{width:100%;border:1px solid #d1d5db;border-radius:10px;padding:11px;font:inherit}.field textarea{min-height:80px}.balance{border-radius:17px;background:var(--d);padding:20px;color:#fff;margin:13px 0}.balance small{font-size:10px;color:#d9f99d}.balance strong{display:block;font-size:27px;margin-top:5px}.row{display:flex;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid var(--line);font-size:12px}.positive{color:#4d7c0f;font-weight:800}.negative{color:#b91c1c;font-weight:800}.empty{text-align:center;padding:28px 12px;border:1px dashed #d1d5db;border-radius:14px;color:var(--muted);font-size:12px}.error{padding:11px;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;border-radius:10px;font-size:12px}.foot{padding:20px 18px;border-top:1px solid var(--line);font-size:10px;color:var(--muted)}.foot a{margin-right:10px}.bottom{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:min(640px,100%);background:#fff;border-top:1px solid var(--line);display:grid;grid-template-columns:repeat(4,1fr);padding:8px 8px calc(8px + env(safe-area-inset-bottom));z-index:12}.bottom a{text-align:center;text-decoration:none;color:#4b5563;font-size:10px}.bottom b{display:block;font-size:17px;margin-bottom:2px}@media(min-width:640px){.dk{border-inline:1px solid #f3f4f6}.content{padding:24px}}';
document.head.appendChild(style);
function shell(title,body){
 document.title=title+' | DonasiKita';
 document.body.innerHTML='<div class="dk"><header class="head"><a class="brand" href="/">♥ DonasiKita</a><nav><a href="/kategori">Kampanye</a>'+(auth.user?'<a href="/wallet">'+money(wallet.balance)+'</a><a href="/akun">'+esc(auth.user.display_name||'Akun')+'</a>':'<a class="btn" href="/login">Masuk</a>')+'</nav></header><main class="content">'+body+'</main><footer class="foot">DonasiKita · Kebaikan yang tercatat dan transparan.<div style="margin-top:8px"><a href="/faq">Bantuan</a><a href="/syarat-ketentuan">Syarat & Ketentuan</a><a href="/tentang">Tentang</a></div></footer></div><nav class="bottom"><a href="/"><b>⌂</b>Beranda</a><a href="/kategori"><b>▦</b>Kampanye</a><a href="/riwayat"><b>◷</b>Riwayat</a><a href="'+(auth.user?'/akun':'/login')+'"><b>◎</b>Akun</a></nav>';
}
function card(c,i){
 const pct=c.target_amount>0?Math.min(100,Math.round(Number(c.collected_amount||0)/Number(c.target_amount)*100)):0;
 return '<a class="campaign" href="/campaign/'+encodeURIComponent(c.slug)+'"><img loading="lazy" src="'+images[i%images.length]+'" alt="'+esc(c.title)+'"><div>'+(c.is_simulation?'<span class="badge">SIMULASI · DATA CONTOH</span>':'')+'<h3>'+esc(c.title)+'</h3><p>'+esc(c.summary||'')+'</p><div class="bar"><span style="width:'+pct+'%"></span></div><div class="stats"><strong>'+money(c.collected_amount)+'</strong><span>Target '+money(c.target_amount)+'</span></div></div></a>';
}
function home(){
 shell('Beranda','<section class="hero"><div><span class="eyebrow">BERSAMA HADIRKAN HARAPAN</span><h1>Kita Bantu Sesama di DonasiKita</h1><p>Temukan kampanye, pantau progres, dan salurkan bantuan melalui saldo akun.</p><a class="btn" href="/kategori">Jelajahi kampanye</a></div><img src="/dist/assets/images/Banner.svg" alt="DonasiKita"></section><section class="section"><span class="eyebrow">PILIH KEPEDULIANMU</span><h2>Kategori kampanye</h2><div class="chips">'+['Kemanusiaan','Pendidikan','Kesehatan','Lingkungan','Pemberdayaan'].map(v=>'<a class="chip" href="/kategori?category='+encodeURIComponent(v)+'">'+v+'</a>').join('')+'</div></section><section class="section" id="kampanye"><span class="eyebrow">KAMPANYE TERSEDIA</span><h2>Kampanye pilihan</h2><p class="muted">Kampanye bertanda SIMULASI hanya data evaluasi dan tidak menerima donasi.</p>'+(campaigns.length?campaigns.map(card).join(''):'<div class="empty">Belum ada kampanye aktif.</div>')+'</section>');
}
function category(){
 const category=query.get('category')||(path.includes('kemanusiaan')?'Kemanusiaan':'');
 const rows=category?campaigns.filter(c=>String(c.category||'').toLowerCase().includes(category.toLowerCase())):campaigns;
 shell('Kategori Kampanye','<span class="eyebrow">JELAJAHI</span><h1 class="title">'+(category?'Kampanye '+esc(category):'Semua Kampanye')+'</h1><div class="chips"><a class="chip" href="/kategori">Semua</a>'+['Kemanusiaan','Pendidikan','Kesehatan','Lingkungan','Pemberdayaan'].map(v=>'<a class="chip" href="/kategori?category='+encodeURIComponent(v)+'">'+v+'</a>').join('')+'</div>'+(rows.length?rows.map(card).join(''):'<div class="empty">Belum ada kampanye pada kategori ini.</div>'));
}
async function detail(){
 const seg=path.split('/').filter(Boolean), slug=decodeURIComponent(seg[1]||query.get('slug')||'');
 let c=campaigns.find(x=>x.slug===slug);
 if(slug){try{const d=await api('/api/campaigns/'+encodeURIComponent(slug));if(d.campaign)c=d.campaign;}catch(e){if(!c){shell('Kampanye','<div class="error">'+esc(e.message)+'</div>');return;}}}
 if(!c){shell('Pilih Kampanye','<h1 class="title">Pilih kampanye</h1>'+(campaigns.length?campaigns.map(card).join(''):'<div class="empty">Belum ada kampanye aktif.</div>'));return;}
 const pct=c.target_amount>0?Math.min(100,Math.round(Number(c.collected_amount||0)/Number(c.target_amount)*100)):0, locked=c.is_simulation===true, idx=Math.max(0,campaigns.findIndex(x=>x.slug===c.slug));
 shell('Detail Kampanye','<span class="eyebrow">'+esc(c.category||'Kampanye')+'</span><h1 class="title">'+esc(c.title)+'</h1>'+(locked?'<p><span class="badge">SIMULASI · DATA CONTOH</span></p>':'')+'<img class="cover" src="'+images[idx%images.length]+'" alt="'+esc(c.title)+'"><div class="card"><div class="stats"><strong>'+money(c.collected_amount)+' terkumpul</strong><span>Target '+money(c.target_amount)+'</span></div><div class="bar"><span style="width:'+pct+'%"></span></div><p class="muted">'+esc(c.summary||'')+'</p></div><section class="section"><h2>Cerita kampanye</h2><p>'+esc(c.description||c.summary||'').replace(/\n/g,'<br>')+'</p><a class="chip" href="/campaign/'+encodeURIComponent(c.slug)+'/cerita">Baca cerita kampanye</a></section>'+(locked?'<div class="notice">Kampanye simulasi ini hanya untuk evaluasi. Donasi dinonaktifkan di halaman dan database menolak transaksi untuk kampanye simulasi.</div>':'<div class="actions"><a class="btn" href="/donasi?slug='+encodeURIComponent(c.slug)+'">Donasi menggunakan saldo</a>'+(auth.user?'<a class="btn alt" href="/wallet">Lihat saldo</a>':'<a class="btn alt" href="/login">Masuk untuk berdonasi</a>')+'</div>'));
}
function showError(message){const box=$('#form-error');if(box)box.innerHTML='<div class="error">'+esc(message)+'</div>';}
function donatePage(){
 const slug=query.get('slug')||'', c=campaigns.find(x=>x.slug===slug);
 if(!auth.user){shell('Donasi','<h1 class="title">Masuk untuk berdonasi</h1><p class="muted">Donasi diproses melalui saldo akun.</p><a class="btn" href="/login">Masuk dengan Google</a>');return;}
 if(!c){shell('Donasi','<h1 class="title">Pilih kampanye</h1>'+campaigns.map(card).join(''));return;}
 if(c.is_simulation===true){shell('Donasi','<span class="badge">SIMULASI · DATA CONTOH</span><h1 class="title">'+esc(c.title)+'</h1><div class="notice">Kampanye simulasi tidak dapat menerima donasi. Pilih kampanye aktif non-simulasi.</div><a class="btn alt" href="/kategori">Kembali</a>');return;}
 shell('Donasi','<span class="eyebrow">DONASI MELALUI SALDO</span><h1 class="title">'+esc(c.title)+'</h1><div class="balance"><small>SALDO TERSEDIA</small><strong>'+money(wallet.balance)+'</strong><a href="/wallet" style="color:#d9f99d;font-size:11px">Lihat riwayat saldo</a></div><form id="donation-form"><label class="field">Nominal donasi (Rp)<input type="number" name="amount" min="1000" max="100000000" step="1000" value="10000" required></label><label class="field">Pesan atau doa (opsional)<textarea name="message" maxlength="1000"></textarea></label><label class="field"><span><input type="checkbox" name="anonymous" value="1"> Tampilkan sebagai anonim</span></label><div id="form-error"></div><button class="btn" type="submit">Lanjutkan konfirmasi</button></form>');
 $('#donation-form').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.currentTarget), amount=Number(f.get('amount'));if(!Number.isSafeInteger(amount)||amount<1000||amount>100000000){showError('Nominal harus Rp1.000 sampai Rp100.000.000.');return;}const u=new URL('/konfirmasi-donasi',location.origin);u.searchParams.set('slug',c.slug);u.searchParams.set('amount',String(amount));u.searchParams.set('message',String(f.get('message')||'').slice(0,1000));u.searchParams.set('anonymous',f.get('anonymous')?'1':'0');location.href=u;});
}
function confirmDonation(){
 const slug=query.get('slug')||'', c=campaigns.find(x=>x.slug===slug), amount=Number(query.get('amount')||0);
 if(!auth.user){shell('Konfirmasi Donasi','<h1 class="title">Sesi diperlukan</h1><a class="btn" href="/login">Masuk dengan Google</a>');return;}
 if(!c||c.is_simulation===true){shell('Konfirmasi Donasi','<div class="notice">Kampanye tidak ditemukan atau merupakan data simulasi. Donasi tidak dapat diproses.</div><a class="btn alt" href="/kategori">Kembali ke kampanye</a>');return;}
 if(!Number.isSafeInteger(amount)||amount<1000||amount>100000000){shell('Konfirmasi Donasi','<div class="error">Nominal donasi tidak valid.</div><a class="btn" href="/donasi?slug='+encodeURIComponent(slug)+'">Kembali</a>');return;}
 shell('Konfirmasi Donasi','<span class="eyebrow">LANGKAH TERAKHIR</span><h1 class="title">Konfirmasi donasi</h1><div class="card"><p class="muted">Kampanye</p><strong>'+esc(c.title)+'</strong><div class="row"><span>Nominal donasi</span><strong>'+money(amount)+'</strong></div><div class="row"><span>Saldo tersedia</span><strong>'+money(wallet.balance)+'</strong></div><div class="row"><span>Sisa saldo</span><strong>'+money(Number(wallet.balance)-amount)+'</strong></div></div><div id="form-error"></div><button id="confirm" class="btn" '+(amount>Number(wallet.balance)?'disabled':'')+'>Konfirmasi dan donasi</button><p class="muted">Saldo diproses atomik pada database. Saldo negatif dan transaksi duplikat dicegah.</p>');
 $('#confirm').addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='Memproses…';try{const r=await api('/api/donations',{method:'POST',headers:{'idempotency-key':crypto.randomUUID()},body:JSON.stringify({slug:slug,amount:amount,message:query.get('message')||'',anonymous:query.get('anonymous')==='1'})});location.href='/donasi/berhasil?id='+encodeURIComponent(r.id||'');}catch(err){showError(err.message);b.disabled=amount>Number(wallet.balance);b.textContent='Konfirmasi dan donasi';}});
}
function walletPage(){
 const tx=wallet.transactions||[];
 shell('Saldo dan Riwayat','<span class="eyebrow">DOMPET DONATUR</span><h1 class="title">Saldo dan riwayat</h1><div class="balance"><small>SALDO TERSEDIA</small><strong>'+money(wallet.balance)+'</strong><p class="muted" style="color:#e5f5d1">Saldo berasal dari ledger server.</p></div><div class="actions"><a class="btn" href="/kategori">Pilih kampanye</a><a class="btn alt" href="/pembayaran">Top up saldo</a></div><div class="notice">Top up QRIS/Virtual Account belum aktif karena integrasi merchant Dipayuk belum diverifikasi. Tidak ada pembayaran yang dibuat dari halaman ini.</div><section class="section"><h2>Riwayat transaksi</h2>'+(tx.length?tx.map(t=>'<div class="row"><div><strong>'+esc(t.note||t.entry_type||'Aktivitas saldo')+'</strong><div class="muted">'+esc(t.created_at||'')+'</div></div><strong class="'+(t.direction==='CREDIT'?'positive':'negative')+'">'+(t.direction==='CREDIT'?'+':'−')+money(t.amount)+'</strong></div>').join(''):'<div class="empty">Belum ada transaksi pada akun ini.</div>')+'</section>');
}
function accountPage(edit){
 const u=auth.user;
 if(!u){shell('Akun','<h1 class="title">Akun memerlukan login</h1><a class="btn" href="/login">Masuk dengan Google</a>');return;}
 const identity='<div class="card"><strong>'+esc(u.display_name||'Donatur')+'</strong><p class="muted">'+esc(u.email||'')+'</p><span class="badge">'+(u.role==='admin'?'ADMIN':'DONATUR')+'</span></div>';
 if(edit){shell('Profil', '<h1 class="title">Profil akun</h1>'+identity+'<div class="notice">Nama dan email disinkronkan dari Google. Worker belum menyediakan endpoint perubahan profil, sehingga informasi ini hanya ditampilkan sebagai data akun.</div><a class="btn alt" href="/akun">Kembali ke akun</a>');return;}
 shell('Akun Saya','<h1 class="title">Akun saya</h1>'+identity+'<div class="card"><a class="row" href="/profil">Profil akun ›</a><a class="row" href="/wallet">Saldo dan riwayat transaksi ›</a><a class="row" href="/faq">Pusat bantuan ›</a><a class="row" href="/syarat-ketentuan">Syarat dan ketentuan ›</a><a class="row" href="/tentang">Tentang DonasiKita ›</a></div>'+(u.role==='admin'?'<a class="btn alt" href="/admin">Panel Admin</a>':'')+'<form method="post" action="/logout"><input type="hidden" name="csrf" value="'+esc(auth.csrfToken||'')+'"><button class="btn alt" type="submit">Keluar dari akun</button></form>');
}
function authPage(register){
 shell(register?'Daftar':'Masuk','<div class="card" style="text-align:center;padding:25px 16px"><img src="/dist/assets/images/Vector.png" width="56" height="56" alt="Logo"><span class="eyebrow">'+(register?'BUAT AKUN DONATUR':'SELAMAT DATANG KEMBALI')+'</span><h1 class="title">'+(register?'Bergabung dengan DonasiKita':'Masuk ke DonasiKita')+'</h1><p class="muted">Gunakan Google untuk masuk. Akun donatur dibuat otomatis pada login pertama. Hak Admin hanya diberikan pada email yang ditetapkan di konfigurasi Worker.</p><a class="btn" href="/auth/google" style="width:100%">Lanjutkan dengan Google</a><p class="muted">'+(register?'Sudah memiliki akun? ':'Belum memiliki akun? ')+'<a href="'+(register?'/login':'/daftar')+'">'+(register?'Masuk':'Daftar')+'</a></p></div>');
}
function infoPage(title,html){shell(title,'<span class="eyebrow">DONASIKITA</span><h1 class="title">'+esc(title)+'</h1><div class="static">'+(html||'<p class="muted">Informasi belum tersedia.</p>')+'</div>');}
async function paymentPage(success){
 if(success){
  if(!auth.user){authPage(false);return;}
  const id=query.get('id')||'';
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)){shell('Status donasi','<div class="notice">Referensi donasi tidak valid.</div><a class="btn" href="/riwayat">Lihat riwayat</a>');return;}
  try{
   const receipt=await api('/api/donations/'+encodeURIComponent(id));
   const d=receipt.donation;
   if(!d){shell('Status donasi','<div class="notice">Transaksi tidak ditemukan atau bukan milik akun ini.</div><a class="btn" href="/riwayat">Kembali ke riwayat</a>');return;}
   if(d.status!=='CONFIRMED'){shell('Status donasi','<div class="notice">Status donasi saat ini: '+esc(d.status)+'. Riwayat akan menampilkan pembaruan setelah diproses.</div><a class="btn" href="/riwayat">Lihat riwayat</a>');return;}
   shell('Donasi Berhasil','<div style="text-align:center;padding:25px 5px"><div style="font-size:45px;color:var(--g)">✓</div><h1 class="title">Donasi berhasil dicatat</h1><p class="muted">Transaksi terverifikasi pada akun ini.</p><div class="card"><div class="row"><span>Referensi</span><strong>'+esc(d.id)+'</strong></div><div class="row"><span>Nominal</span><strong>'+money(d.amount)+'</strong></div><div class="row"><span>Status</span><strong class="positive">'+esc(d.status)+'</strong></div><div class="row"><span>Waktu</span><strong>'+esc(d.created_at)+'</strong></div></div><a class="btn" href="/riwayat">Lihat riwayat transaksi</a></div>');
  }catch(e){shell('Status donasi','<div class="error">'+esc(e.message)+'</div><a class="btn" href="/riwayat">Kembali ke riwayat</a>');}
  return;
 }
 shell('Top Up Saldo','<h1 class="title">Top up saldo</h1><div class="notice">Pembayaran QRIS dan Virtual Account belum aktif. Integrasi merchant Dipayuk menunggu verifikasi endpoint, autentikasi, dan signature webhook. Halaman ini tidak membuat invoice atau menerima pembayaran.</div><div class="card"><p class="muted">Saldo saat ini</p><h2>'+money(wallet.balance)+'</h2><button class="btn" disabled>Top up belum tersedia</button></div><a href="/wallet" class="chip">Kembali ke saldo</a>');
}
async function init(){
 try{auth=await api('/api/session');}catch{auth={user:null,csrfToken:null};}
 if(auth.user){try{wallet=await api('/api/wallet');}catch{wallet={balance:0,transactions:[]};}}
 try{const r=await api('/api/campaigns');campaigns=Array.isArray(r.campaigns)?r.campaigns:[];}catch{campaigns=[];}
 const oldMain=$('main'),oldHtml=oldMain?oldMain.innerHTML:'';
 if(path==='/'||path==='/index.html')return home();
 if(path==='/kategori'||path==='/kategori/kemanusiaan'||path==='/kategori.html'||path==='/kategori_kemanusiaan.html')return category();
 if(path.startsWith('/campaign/')||path==='/detail_post.html'||path==='/cerita.html')return detail();
 if(path==='/donasi'||path==='/donasi.html')return donatePage();
 if(path==='/konfirmasi-donasi'||path==='/konfirmasi_donasi.html')return confirmDonation();
 if(path==='/wallet'||path==='/riwayat'||path==='/riwayat.html')return auth.user?walletPage():authPage(false);
 if(path==='/akun'||path==='/akun.html'||path==='/before_login.html')return auth.user?accountPage(false):authPage(false);
 if(path==='/profil'||path==='/profile.html'||path==='/profil/edit'||path==='/edit_profile.html')return auth.user?accountPage(true):authPage(false);
 if(path==='/login'||path==='/login.html'||path==='/lupa-katasandi'||path==='/lupa_katasandi.html'||path==='/ubah-katasandi'||path==='/ubah_katasandi.html'||path==='/ubah_katasandi2.html')return authPage(false);
 if(path==='/daftar'||path==='/daftar.html')return authPage(true);
 if(path==='/pembayaran'||path==='/pembayaran.html'||path==='/topup')return auth.user?paymentPage(false):authPage(false);
 if(path==='/donasi/berhasil')return paymentPage(true);
 if(path==='/pembayaran/berhasil'||path==='/pembayaran_berhasil.html')return paymentPage(false);
 if(path==='/faq'||path==='/faq.html'||path==='/faq2.html')return infoPage('Pusat Bantuan',oldHtml);
 if(path==='/syarat-ketentuan'||path==='/syarat-ketentuan.html'||path==='/syarat-ketentuan2.html')return infoPage('Syarat & Ketentuan',oldHtml);
 if(path==='/tentang'||path==='/tentang-donasikita.html'||path==='/tentang-donasikita2.html')return infoPage('Tentang DonasiKita',oldHtml);
 home();
}
document.addEventListener('DOMContentLoaded',()=>{init().catch(e=>{document.body.innerHTML='<main style="max-width:640px;margin:30px auto;padding:20px"><h1>DonasiKita</h1><p>'+esc(e.message||'Halaman belum dapat dimuat.')+'</p><a href="/">Kembali</a></main>';});});
})();