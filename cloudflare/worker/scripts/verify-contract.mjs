import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here=dirname(fileURLToPath(import.meta.url));
const worker=resolve(here,'..');
const root=resolve(worker,'../..');
const publicDir=join(worker,'public');
const read=path=>readFile(path,'utf8');
const [source,ui,sql,grants,roles,configText,builder,helpSql,goodsSql,rpcFixSql]=await Promise.all([
 read(join(worker,'src/index.js')),
 read(join(publicDir,'app.js')),
 read(join(root,'cloudflare/migrations-neon/0006_simulation_campaigns.sql')),
 read(join(root,'cloudflare/migrations-neon/0002_data_api_permissions.sql')),
 read(join(root,'cloudflare/migrations-neon/0005_admin_only_roles.sql')),
 read(join(root,'cloudflare/wrangler.jsonc')),
 read(join(worker,'scripts/prepare-assets.mjs')),
 read(join(root,'cloudflare/migrations-neon/0007_help_requests.sql')),
 read(join(root,'cloudflare/migrations-neon/0008_goods_and_campaign_updates.sql')),
 read(join(root,'cloudflare/migrations-neon/0009_fix_community_rpc_return_types.sql'))
]);
const config=JSON.parse(configText);
const pages=[
 'akun.html','before_login.html','cerita.html','daftar.html','detail_post.html','donasi.html',
 'edit_profile.html','faq.html','faq2.html','index.html','kategori.html','kategori_kemanusiaan.html',
 'konfirmasi_donasi.html','login.html','lupa_katasandi.html','pembayaran.html',
 'pembayaran_berhasil.html','profile.html','riwayat.html','syarat-ketentuan.html',
 'syarat-ketentuan2.html','tentang-donasikita.html','tentang-donasikita2.html',
 'ubah_katasandi.html','ubah_katasandi2.html'
];
const routeBlock=source.slice(source.indexOf('function staticPageForPath'),source.indexOf('async function serveStaticAsset'));
const htmlFiles=(await readdir(publicDir)).filter(name=>name.endsWith('.html'));
const imageFiles=await readdir(join(publicDir,'dist/assets/images'));
const iconFiles=await readdir(join(publicDir,'dist/assets/icons'));
const indexHtml=await read(join(publicDir,'index.html'));
const simulationSlugs=[
 'simulasi-bantuan-banjir-sumatera',
 'simulasi-beasiswa-pendidikan-anak',
 'simulasi-layanan-kesehatan-desa',
 'simulasi-air-bersih-kekeringan',
 'simulasi-pemberdayaan-umkm-perempuan'
];
const checks={
 archiveExists:await readFile(join(root,'DonasiKita-main.zip')).then(()=>true),
 all25PagesBuilt:htmlFiles.length===25&&pages.every(p=>htmlFiles.includes(p)),
 all25RoutesMapped:pages.every(p=>routeBlock.includes('"'+p+'"')),
 allPagesLoadAdapter:await Promise.all(pages.map(async p=>(await read(join(publicDir,p))).includes('src="/app.js"'))).then(x=>x.every(Boolean)),
 allPagesKeepOriginalMain:await Promise.all(pages.map(async p=>(await read(join(publicDir,p))).includes('<main'))).then(x=>x.every(Boolean)),

 all32VisualAssetsBuilt:imageFiles.length===21&&iconFiles.length===11,
 bothDistinctCssBuilt:!!(await read(join(publicDir,'src/output.css')))&&!!(await read(join(publicDir,'dist/assets/css/output.css'))),
 noNodeModules:!(await readdir(publicDir)).includes('node_modules'),
 workerStaticAssetsBound:config.assets?.binding==='ASSETS'&&config.assets?.run_worker_first===true,
 originalZipMarkupRetained:indexHtml.includes('Kita Bantu Sesama')&&indexHtml.includes('grid grid-cols-2')&&indexHtml.includes('<main'),
 assetDoubleSlashNormalized:builder.includes('dist\\/+assets'),
 adapterKeepsOriginalDocument:!ui.includes('document.body.innerHTML')&&!ui.includes('document.body.replaceChildren'),
 adapterUsesOriginalMarkup:ui.includes('cloneNode(true)')&&ui.includes("const main = $('main')"),
 campaignCardsCloneZipMarkup:ui.includes('campaignCardSource(main)')&&ui.includes('cloneNode(true)'),
 donorPlaceholdersNotPresentedAsReal:ui.includes('hideUnverifiedDonorSections')&&ui.includes('tidak ditampilkan sebagai transaksi nyata'),
 oauthButtonsOnlyStartGoogleFlow:ui.includes('primaryButton')&&ui.includes('oauthConfigured'),
 adminPanelLinkedForAdminRole:ui.includes("if (user.role === 'admin')")&&ui.includes("adminLink.href = '/admin'")&&!ui.toLowerCase().includes('owner'),


 sessionEndpoint:source.includes('path === "/api/session"'),
 walletLedgerEndpoint:source.includes('path === "/api/wallet"')&&source.includes('"/internal/wallet"'),
 publicCampaignAndDetailEndpoints:source.includes('path === "/api/campaigns"')&&source.includes('path.match(/^\\/api\\/campaigns\\/([^/]+)$/)'),
 csrfAndIdempotency:source.includes('safeEqual(csrf, user.csrf_token)')&&source.includes('idempotency-key'),
 donationReceiptIsUserScoped:source.includes('user_id:"eq." + user.id'),
 databaseRejectsSimulation:sql.includes("IF c.is_simulation THEN RAISE EXCEPTION 'SIMULATION_CAMPAIGN'; END IF;"),
 allFiveSimulationSeeds:simulationSlugs.every(slug=>sql.includes(slug)),
 uiBlocksSimulation:ui.includes('is_simulation === true')&&ui.includes('SIMULASI · DATA CONTOH')&&ui.includes('Kampanye simulasi tidak dapat menerima donasi'),
 databaseAllowsReceiptRead:grants.includes('GRANT SELECT, INSERT, UPDATE ON TABLE public.donations TO donasikita_service;'),
 topupStillDisabled:ui.includes('Top-up Dipayuk belum aktif')&&ui.includes("setText(headings[0], 'Top-up belum aktif')")&&source.includes('Webhook Dipayuk belum diaktifkan'),
 receiptIsVerified:ui.includes("api('/api/donations/' + encodeURIComponent(id))"),
 onlyMemberAndAdminRoles:roles.includes("CHECK (role IN ('member','admin'))")&&!ui.toLowerCase().includes('owner'),
 googleOAuthRemainsTheLogin:ui.includes('/auth/google')&&source.includes('/auth/google/callback'),
  peduliHelpRequestsSchema:helpSql.includes('CREATE TABLE IF NOT EXISTS public.help_requests')&&helpSql.includes('CREATE TABLE IF NOT EXISTS public.help_request_comments')&&helpSql.includes('toggle_help_request_vote'),
  peduliVotesAreUnique:helpSql.includes('PRIMARY KEY (request_id, user_id)'),
  helpRequestsRequireModeration:helpSql.includes("DEFAULT 'PENDING_REVIEW'")&&helpSql.includes("next_status := 'APPROVED'")&&helpSql.includes("next_status := 'REJECTED'"),
  helpRequestAuditTrail:helpSql.includes("HELP_REQUEST_SUBMITTED")&&helpSql.includes("HELP_REQUEST_'||upper(action_name)"),
  goodsDonationsLifecycle:goodsSql.includes('CREATE TABLE IF NOT EXISTS public.goods_donations')&&goodsSql.includes("next_status:='AVAILABLE'")&&goodsSql.includes("next_status:='ALLOCATED'")&&goodsSql.includes("next_status:='FULFILLED'"),
  campaignStoryUpdates:goodsSql.includes('CREATE TABLE IF NOT EXISTS public.campaign_updates')&&goodsSql.includes('public.public_campaign_updates'),
  campaignUpdatesExcludeSimulation:goodsSql.includes('c.is_simulation=false')&&goodsSql.includes('c.status=\'ACTIVE\''),
  adminOnlyNewRoutines:helpSql.includes('TO donasikita_service')&&goodsSql.includes('TO donasikita_service')&&helpSql.includes('FROM PUBLIC, anonymous, authenticated')&&goodsSql.includes('FROM PUBLIC,anonymous,authenticated'),
  commentRpcReturnsText:rpcFixSql.includes('c.body::text'),
  campaignUpdateRpcReturnsText:rpcFixSql.includes('u.title::text,u.body::text'),
  communityApiRoutesAreUnique:(source.split('if(path==="/api/help-requests"&&request.method==="GET")').length-1)===1&&(source.split('if(path==="/api/goods-donations"&&request.method==="GET")').length-1)===1,
  workerHelpAndGoodsRoutes:source.includes('path==="/bantuan"')&&source.includes('path==="/donasi-barang"')&&source.includes('/admin/permintaan-bantuan/status')&&source.includes('/admin/donasi-barang/status'),
  workerAdminCommentModeration:source.includes('/admin/komentar-bantuan/status')&&source.includes('moderate_help_request_comment'),
  workerCampaignUpdateAdmin:source.includes('/admin/campaign-updates')&&source.includes('rpc/create_campaign_update'),
  workerCsrfForCommunityForms:source.includes('path==="/bantuan/ajukan"')&&source.includes('await verifyCsrf(request,current)'),
  frontendRealDonors:ui.includes('/donors')&&ui.includes('renderDonorSections')&&ui.includes('Donatur anonim'),
  frontendCampaignUpdates:ui.includes('/updates')&&ui.includes('renderCampaignUpdates'),
  memberCommunityLinks:ui.includes('Permintaan Bantuan Saya')&&ui.includes('Donasi Barang Saya'),
  helpAndGoodsUseExistingRoles:roles.includes("CHECK (role IN ('member','admin'))")&&!source.toLowerCase().includes('owner')
};

for(const [name,ok] of Object.entries(checks))assert.equal(ok,true,'Integration check failed: '+name);
console.log('DonasiKita integration checks passed: '+Object.keys(checks).length+'/'+Object.keys(checks).length);
