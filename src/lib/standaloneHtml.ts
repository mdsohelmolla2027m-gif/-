/**
 * Generates a fully self-contained, zero-dependency, single-file `index.html`
 * version of the mobile photo & video vault using inline HTML, CSS, and JS
 * with IndexedDB persistence and Web Crypto API (AES-256-GCM + PBKDF2).
 */
export function buildStandaloneVaultHtml(): string {
  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover" />
<meta name="theme-color" content="#090A0D" />
<title>গোপন ভল্ট — ফটো ও ভিডিও ভল্ট</title>
<style>
  :root{
    --bg:#090A0D;--card:#12141A;--surface:#181B23;--line:rgba(255,255,255,.08);
    --text:#F1F5F9;--muted:#94A3B8;--accent:#2563EB;--accent-h:#3B82F6;--danger:#DC2626;--ok:#10B981;
  }
  *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  html,body{margin:0;padding:0;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,"Segoe UI","Hind Siliguri",sans-serif;overscroll-behavior-y:none}
  button,input{font:inherit;color:inherit}
  .hidden{display:none!important}
  .center-screen{min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:16px}
  .panel{width:100%;max-width:400px;background:var(--card);border:1px solid var(--line);border-radius:24px;padding:24px}
  .panel h1{margin:0 0 6px;font-size:22px;text-align:center}
  .sub{margin:0 0 20px;font-size:13px;color:var(--muted);text-align:center;line-height:1.5}
  .lock-badge{width:54px;height:54px;border-radius:18px;background:rgba(37,99,235,.15);border:1px solid rgba(59,130,246,.3);display:flex;align-items:center;justify-content:center;margin:0 auto 14px;color:#60A5FA;font-size:24px}
  label.lbl{display:block;font-size:12px;color:#CBD5E1;margin:0 0 6px}
  .input-wrap{position:relative;margin-bottom:14px}
  input[type=password],input[type=text]{width:100%;height:48px;border-radius:16px;background:var(--bg);border:1px solid rgba(255,255,255,.12);padding:0 48px 0 14px;font-size:14px;outline:none}
  input:focus{border-color:#3B82F6}
  .eye-btn{position:absolute;right:0;top:0;width:48px;height:48px;border:0;background:transparent;color:var(--muted);cursor:pointer;display:flex;align-items:center;justify-content:center}
  .btn{width:100%;height:48px;border-radius:16px;border:0;background:var(--accent);color:#fff;font-weight:600;font-size:14px;cursor:pointer;transition:.15s;display:inline-flex;align-items:center;justify-content:center;gap:8px}
  .btn:hover{background:var(--accent-h)}
  .btn:active{transform:scale(.98)}
  .btn:disabled{opacity:.5;cursor:not-allowed}
  .btn-soft{background:rgba(255,255,255,.08);color:var(--text)}
  .btn-soft:hover{background:rgba(255,255,255,.13)}
  .btn-danger{background:var(--danger)}
  .err{background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.28);color:#FCA5A5;border-radius:12px;padding:10px 12px;font-size:12px;margin-bottom:12px}
  .ok{background:rgba(16,185,129,.12);border:1px solid rgba(16,185,129,.28);color:#6EE7B7;border-radius:12px;padding:10px 12px;font-size:12px;margin-bottom:12px}
  .seg{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;background:var(--bg);border:1px solid var(--line);border-radius:14px;margin-bottom:12px}
  .seg button{height:38px;border:0;border-radius:10px;background:transparent;color:var(--muted);font-size:12px;font-weight:600;cursor:pointer}
  .seg button.active{background:var(--accent);color:#fff}
  .rec-box{background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:14px;font-family:monospace;font-size:14px;color:#93C5FD;word-break:break-all;text-align:center;margin:12px 0;user-select:all}
  @keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
  .shake{animation:shake .35s ease}
  header.top{position:sticky;top:0;z-index:30;height:56px;background:rgba(9,10,13,.9);backdrop-filter:blur(12px);border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;padding:0 12px 0 16px}
  .brand{display:flex;align-items:center;gap:8px;font-weight:700;font-size:17px}
  .hdr-actions{display:flex;align-items:center;gap:4px}
  .icon-btn{width:44px;height:44px;border-radius:999px;border:0;background:transparent;color:var(--text);display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:20px}
  .icon-btn:hover{background:rgba(255,255,255,.08)}
  main.content{max-width:1200px;margin:0 auto;padding:14px 12px 104px}
  .toolbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px}
  .tabs{display:inline-flex;gap:4px;padding:4px;background:var(--card);border:1px solid var(--line);border-radius:14px}
  .tabs button{height:36px;padding:0 14px;border:0;border-radius:10px;background:transparent;color:var(--muted);font-size:13px;font-weight:600;cursor:pointer}
  .tabs button.active{background:var(--accent);color:#fff}
  .meta-line{font-size:12px;color:var(--muted);margin-bottom:12px}
  .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
  @media(min-width:640px){.grid{grid-template-columns:repeat(4,1fr);gap:10px}}
  @media(min-width:1024px){.grid{grid-template-columns:repeat(6,1fr);gap:12px}}
  .tile{position:relative;aspect-ratio:1/1;border-radius:14px;overflow:hidden;background:var(--card);border:1px solid rgba(255,255,255,.07);padding:0;cursor:pointer}
  .tile.selected{border-color:#3B82F6;box-shadow:0 0 0 2px rgba(59,130,246,.5)}
  .tile img{width:100%;height:100%;object-fit:cover;display:block}
  .tile-fallback{width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:28px}
  .vid-bar{position:absolute;inset:auto 0 0 0;height:40px;background:linear-gradient(to top,rgba(0,0,0,.85),transparent);display:flex;align-items:flex-end;justify-content:space-between;padding:6px 8px;font-size:11px;font-family:monospace;color:#fff}
  .chk{position:absolute;top:7px;right:7px;width:24px;height:24px;border-radius:999px;border:2px solid rgba(255,255,255,.8);background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;font-size:13px;color:#fff}
  .tile.selected .chk{background:var(--accent);border-color:#60A5FA}
  .empty{text-align:center;padding:70px 20px;color:var(--muted)}
  .empty h2{color:var(--text);font-size:18px;margin:12px 0 8px}
  .empty p{font-size:13px;line-height:1.6;max-width:340px;margin:0 auto 20px}
  .fab{position:fixed;right:18px;bottom:78px;z-index:35;width:58px;height:58px;border-radius:20px;border:0;background:var(--accent);color:#fff;font-size:28px;font-weight:500;cursor:pointer;box-shadow:0 12px 28px rgba(37,99,235,.4);display:flex;align-items:center;justify-content:center}
  @media(min-width:768px){.fab{bottom:24px}}
  .bottom-nav{position:fixed;inset:auto 0 0 0;z-index:30;height:62px;background:rgba(12,14,19,.95);backdrop-filter:blur(12px);border-top:1px solid var(--line);display:grid;grid-template-columns:repeat(4,1fr)}
  @media(min-width:768px){.bottom-nav{display:none}}
  .bottom-nav button{border:0;background:transparent;color:var(--muted);font-size:11px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer}
  .bottom-nav button.active{color:#60A5FA;font-weight:600}
  .select-bar{position:fixed;inset:auto 12px 72px 12px;z-index:40;background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:8px;max-width:600px;margin:0 auto}
  @media(min-width:768px){.select-bar{bottom:20px}}
  .drawer-bg,.modal-bg{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.65);backdrop-filter:blur(4px);display:flex}
  .drawer-bg{justify-content:flex-end}
  .drawer{width:290px;max-width:85vw;height:100%;background:var(--card);border-left:1px solid var(--line);display:flex;flex-direction:column}
  .drawer-hdr{height:56px;display:flex;align-items:center;justify-content:space-between;padding:0 12px 0 18px;border-bottom:1px solid var(--line);font-weight:600}
  .drawer nav{flex:1;overflow:auto;padding:10px}
  .drawer nav button{width:100%;min-height:46px;border:0;border-radius:14px;background:transparent;color:var(--text);padding:0 14px;display:flex;align-items:center;gap:12px;font-size:14px;cursor:pointer;text-align:left}
  .drawer nav button:hover{background:rgba(255,255,255,.07)}
  .drawer nav button.danger{color:#F87171;margin-top:8px}
  .modal-bg{align-items:center;justify-content:center;padding:16px}
  .modal-card{width:100%;max-width:380px;background:var(--card);border:1px solid var(--line);border-radius:24px;padding:22px}
  .viewer{position:fixed;inset:0;z-index:70;background:#000;display:flex;flex-direction:column}
  .viewer-top{height:56px;display:flex;align-items:center;gap:8px;padding:0 12px;border-bottom:1px solid rgba(255,255,255,.1)}
  .viewer-stage{position:relative;flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden}
  .viewer-stage img,.viewer-stage video{max-width:100%;max-height:100%;object-fit:contain}
  .viewer-bot{display:flex;justify-content:center;gap:12px;padding:12px;border-top:1px solid rgba(255,255,255,.1)}
  .progress-bar{position:fixed;left:12px;right:12px;top:64px;z-index:45;max-width:460px;margin:0 auto;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px 14px}
  .bar-track{height:6px;background:rgba(255,255,255,.1);border-radius:999px;overflow:hidden;margin-top:6px}
  .bar-fill{height:100%;background:#3B82F6;transition:width .15s}
  .toast{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:90;background:var(--surface);border:1px solid var(--line);padding:10px 16px;border-radius:14px;font-size:13px;white-space:nowrap}
</style>
</head>
<body>
<div id="lock-screen" class="center-screen">
  <div id="lock-card" class="panel">
    <div class="lock-badge">🔒</div>
    <h1>গোপন ভল্ট</h1>
    <p id="lock-sub" class="sub">লোড হচ্ছে…</p>
    <div id="lock-err" class="err hidden"></div>
    <form id="unlock-form" class="hidden">
      <div class="input-wrap">
        <input id="unlock-pass" type="password" placeholder="পাসওয়ার্ড লিখুন" autocomplete="current-password" />
        <button type="button" class="eye-btn" data-toggle="unlock-pass" aria-label="পাসওয়ার্ড দেখান">👁</button>
      </div>
      <button type="submit" class="btn">আনলক করুন</button>
    </form>
    <form id="setup-form" class="hidden">
      <label class="lbl">নতুন পাসওয়ার্ড</label>
      <div class="input-wrap">
        <input id="setup-pass" type="password" placeholder="কমপক্ষে ৪ অক্ষর" autocomplete="new-password" />
        <button type="button" class="eye-btn" data-toggle="setup-pass">👁</button>
      </div>
      <label class="lbl">পাসওয়ার্ড নিশ্চিত করুন</label>
      <div class="input-wrap">
        <input id="setup-confirm" type="password" placeholder="পুনরায় লিখুন" autocomplete="new-password" />
        <button type="button" class="eye-btn" data-toggle="setup-confirm">👁</button>
      </div>
      <label class="lbl">অ্যাডমিন রিকভারি ব্যবস্থা</label>
      <div class="seg">
        <button type="button" id="rec-auto" class="active">অটো রিকভারি কী</button>
        <button type="button" id="rec-custom">কাস্টম মাস্টার</button>
      </div>
      <div id="rec-custom-wrap" class="input-wrap hidden">
        <input id="setup-rec" type="password" placeholder="মাস্টার পাসওয়ার্ড (৬+ অক্ষর)" autocomplete="off" />
        <button type="button" class="eye-btn" data-toggle="setup-rec">👁</button>
      </div>
      <button type="submit" class="btn">ভল্ট চালু করুন</button>
    </form>
    <div id="rec-once" class="hidden">
      <p class="sub" style="margin-bottom:6px">এই রিকভারি কীটি শুধুমাত্র একবারই দেখানো হচ্ছে। নিরাপদে সংরক্ষণ করুন।</p>
      <div id="rec-once-key" class="rec-box"></div>
      <div style="display:flex;gap:8px;margin-bottom:12px">
        <button type="button" id="copy-rec-btn" class="btn btn-soft">কপি করুন</button>
        <button type="button" id="enter-vault-btn" class="btn">ভল্টে প্রবেশ</button>
      </div>
    </div>
    <p style="font-size:11px;color:#64748B;text-align:center;margin:16px 0 0">AES-256-GCM এনক্রিপ্টেড · শুধু এই ডিভাইসে</p>
  </div>
</div>

<div id="app-screen" class="hidden">
  <header class="top">
    <div class="brand">🔒 <span>গোপন ভল্ট</span></div>
    <div class="hdr-actions">
      <button type="button" id="hdr-lock-btn" class="icon-btn" title="অ্যাপ লক">🔒</button>
      <button type="button" id="hdr-menu-btn" class="icon-btn" title="মেনু">☰</button>
    </div>
  </header>

  <main class="content">
    <div id="view-gallery">
      <div class="toolbar">
        <div class="tabs" role="tablist">
          <button type="button" data-filter="all" class="active">সব</button>
          <button type="button" data-filter="photo">ছবি</button>
          <button type="button" data-filter="video">ভিডিও</button>
        </div>
        <button type="button" id="toggle-select-btn" class="btn btn-soft" style="width:auto;height:38px;padding:0 14px;font-size:13px">Select</button>
      </div>
      <div id="gallery-stats" class="meta-line"></div>
      <div id="gallery-grid" class="grid"></div>
      <div id="gallery-empty" class="empty hidden">
        <div style="font-size:40px">🛡️</div>
        <h2>আপনার ভল্ট ফাঁকা</h2>
        <p>ফোনের গ্যালারির কোনো ফাইল স্বয়ংক্রিয়ভাবে দেখানো হয় না। শুধু আপনার আপলোড করা ছবি ও ভিডিও এখানে এনক্রিপ্টেড থাকবে।</p>
        <button type="button" id="empty-upload-btn" class="btn" style="width:auto;padding:0 22px">+ ফাইল আপলোড করুন</button>
      </div>
    </div>

    <div id="view-panel" class="hidden">
      <button type="button" id="panel-back-btn" class="btn btn-soft" style="width:auto;height:40px;padding:0 14px;margin-bottom:14px">← গ্যালারিতে ফিরুন</button>
      <div id="panel-body" class="panel" style="max-width:520px;margin:0 auto"></div>
    </div>
  </main>

  <button type="button" id="fab-upload" class="fab" aria-label="আপলোড করুন">+</button>

  <nav class="bottom-nav">
    <button type="button" data-bnav="all" class="active"><span>⊞</span><span>হোম</span></button>
    <button type="button" data-bnav="photo"><span>🖼</span><span>ছবি</span></button>
    <button type="button" data-bnav="video"><span>▶</span><span>ভিডিও</span></button>
    <button type="button" data-bnav="lock"><span>🔒</span><span>লক</span></button>
  </nav>

  <div id="select-bar" class="select-bar hidden">
    <span id="select-count" style="font-size:13px;font-weight:600">0 নির্বাচিত</span>
    <div style="display:flex;gap:6px">
      <button type="button" id="batch-dl-btn" class="btn" style="width:auto;height:38px;padding:0 12px;font-size:12px">Download</button>
      <button type="button" id="batch-del-btn" class="btn btn-danger" style="width:auto;height:38px;padding:0 12px;font-size:12px">Delete</button>
    </div>
  </div>
</div>

<div id="upload-progress" class="progress-bar hidden">
  <div id="up-text" style="font-size:12px;color:#CBD5E1">আপলোড ও এনক্রিপ্ট হচ্ছে…</div>
  <div class="bar-track"><div id="up-fill" class="bar-fill" style="width:0%"></div></div>
</div>

<div id="drawer-bg" class="drawer-bg hidden">
  <aside class="drawer">
    <div class="drawer-hdr"><span>মেনু</span><button type="button" id="drawer-close" class="icon-btn">✕</button></div>
    <nav>
      <button type="button" data-menu="home">🏠 Home (হোম)</button>
      <button type="button" data-menu="photos">🖼 All Photos (সকল ছবি)</button>
      <button type="button" data-menu="videos">🎬 All Videos (সকল ভিডিও)</button>
      <button type="button" data-menu="upload">⬆ Upload Files (আপলোড)</button>
      <button type="button" data-menu="pass">🔑 Change Password (পাসওয়ার্ড পরিবর্তন)</button>
      <button type="button" data-menu="storage">💾 Storage Info (স্টোরেজ তথ্য)</button>
      <button type="button" data-menu="about">ℹ About App (অ্যাপ সম্পর্কে)</button>
      <button type="button" data-menu="lock" class="danger">🔒 Lock App (লক করুন)</button>
    </nav>
  </aside>
</div>

<div id="upload-modal" class="modal-bg hidden">
  <div class="modal-card">
    <h3 style="margin:0 0 8px;font-size:17px">ফাইল আপলোড</h3>
    <p class="sub" style="text-align:left;margin-bottom:14px">গ্যালারি বা ফাইল ম্যানেজার থেকে একসাথে একাধিক ছবি ও ভিডিও নির্বাচন করুন।</p>
    <button type="button" id="pick-gallery-btn" class="btn" style="margin-bottom:10px">🖼 মোবাইল গ্যালারি থেকে</button>
    <button type="button" id="pick-files-btn" class="btn btn-soft" style="margin-bottom:10px">📁 ফাইল ম্যানেজার থেকে</button>
    <button type="button" id="upload-cancel-btn" class="btn btn-soft">বন্ধ করুন</button>
    <input id="input-gallery" type="file" accept="image/*,video/*" multiple class="hidden" />
    <input id="input-files" type="file" accept="image/*,video/*,.jpg,.jpeg,.png,.webp,.gif,.heic,.mp4,.mov,.mkv,.webm,.3gp,.avi" multiple class="hidden" />
  </div>
</div>

<div id="confirm-modal" class="modal-bg hidden">
  <div class="modal-card">
    <h3 id="confirm-title" style="margin:0 0 8px;font-size:17px">ডিলিট নিশ্চিত করুন</h3>
    <p id="confirm-desc" class="sub" style="text-align:left"></p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <button type="button" id="confirm-cancel" class="btn btn-soft">বাতিল</button>
      <button type="button" id="confirm-ok" class="btn btn-danger">ডিলিট করুন</button>
    </div>
  </div>
</div>

<div id="viewer" class="viewer hidden">
  <div class="viewer-top">
    <button type="button" id="v-close" class="icon-btn">✕</button>
    <div style="min-width:0;flex:1">
      <div id="v-name" style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
      <div id="v-meta" style="font-size:11px;color:#94A3B8;font-family:monospace"></div>
    </div>
  </div>
  <div id="v-stage" class="viewer-stage"></div>
  <div class="viewer-bot">
    <button type="button" id="v-dl" class="btn" style="width:auto;padding:0 18px">⬇ ফোনে সেভ করুন</button>
    <button type="button" id="v-del" class="btn btn-danger" style="width:auto;padding:0 18px">🗑 ডিলিট</button>
  </div>
</div>

<div id="toast" class="toast hidden"></div>

<script>
(()=>{
  const DB_NAME="GoponVaultStandaloneDB",CH=4*1024*1024,ITER=310000;
  let db=null,dek=null,cfg=null,items=[],filter="all",selectMode=false,selected=new Set(),viewerIdx=null,viewerUrl=null,viewerBlob=null,pickingFile=false,unlockedViaRec=false,pendingSetup=null,confirmCb=null;
  const $=id=>document.getElementById(id);
  const b64=u=>{let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
  const unb64=s=>{const r=atob(s),b=new Uint8Array(r.length);for(let i=0;i<r.length;i++)b[i]=r.charCodeAt(i);return b};
  const fmtBytes=n=>n<=0?"0 B":n<1024?n+" B":n<1048576?(n/1024).toFixed(1)+" KB":(n/1048576).toFixed(1)+" MB";
  const fmtDur=s=>{s=Math.floor(s||0);const m=Math.floor(s/60),r=s%60;return m+":"+String(r).padStart(2,"0")};
  const toast=msg=>{const t=$("toast");t.textContent=msg;t.classList.remove("hidden");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.add("hidden"),2400)};
  const openDB=()=>new Promise((res,rej)=>{
    const r=indexedDB.open(DB_NAME,1);
    r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains("config"))d.createObjectStore("config",{keyPath:"id"});if(!d.objectStoreNames.contains("items"))d.createObjectStore("items",{keyPath:"id"});if(!d.objectStoreNames.contains("blobs"))d.createObjectStore("blobs",{keyPath:"id"});};
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
  });
  const getCfg=()=>new Promise((res,rej)=>{const r=db.transaction("config").objectStore("config").get("primary");r.onsuccess=()=>res(r.result||null);r.onerror=()=>rej(r.error)});
  const putCfg=c=>new Promise((res,rej)=>{const tx=db.transaction("config","readwrite");tx.objectStore("config").put(c);tx.oncomplete=res;tx.onerror=()=>rej(tx.error)});
  const genRec=()=>{const a="23456789ABCDEFGHJKMNPQRSTUVWXYZ",r=crypto.getRandomValues(new Uint8Array(20));return Array.from(r,x=>a[x%a.length]).join("").match(/.{1,4}/g).join("-")};
  const deriveKEK=async(p,salt,it)=>{const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(p),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:it,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["wrapKey","unwrapKey"])};
  const wrapDEK=async(k,p)=>{const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),kek=await deriveKEK(p,salt,ITER),w=await crypto.subtle.wrapKey("raw",k,kek,{name:"AES-GCM",iv});return{salt:b64(salt),iv:b64(iv),wrappedKey:b64(new Uint8Array(w)),iterations:ITER}};
  const unwrapDEK=async(env,p)=>{try{const kek=await deriveKEK(p,unb64(env.salt),env.iterations);return await crypto.subtle.unwrapKey("raw",unb64(env.wrappedKey),kek,{name:"AES-GCM",iv:unb64(env.iv)},{name:"AES-GCM",length:256},true,["encrypt","decrypt"])}catch{return null}};
  const encBytes=async(k,buf)=>{const iv=crypto.getRandomValues(new Uint8Array(12)),c=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,buf);return{iv:b64(iv),cipher:c}};
  const decBytes=async(k,iv,buf)=>crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(iv)},k,buf);
  const encBlob=async(k,blob,onP)=>{const n=Math.max(1,Math.ceil(blob.size/CH)),parts=[];const hdr=new ArrayBuffer(4);new DataView(hdr).setUint32(0,n,true);parts.push(hdr);for(let i=0;i<n;i++){const slice=await blob.slice(i*CH,Math.min(blob.size,(i+1)*CH)).arrayBuffer(),iv=crypto.getRandomValues(new Uint8Array(12)),c=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,slice),lb=new ArrayBuffer(4);new DataView(lb).setUint32(0,c.byteLength,true);parts.push(lb,iv,c);onP&&onP(Math.round(((i+1)/n)*100));}return new Blob(parts,{type:"application/octet-stream"})};
  const decBlob=async(k,blob,mime)=>{const n=new DataView(await blob.slice(0,4).arrayBuffer()).getUint32(0,true);let off=4;const out=[];for(let i=0;i<n;i++){const l=new DataView(await blob.slice(off,off+4).arrayBuffer()).getUint32(0,true);off+=4;const iv=new Uint8Array(await blob.slice(off,off+12).arrayBuffer());off+=12;const c=await blob.slice(off,off+l).arrayBuffer();off+=l;out.push(await crypto.subtle.decrypt({name:"AES-GCM",iv},k,c));}return new Blob(out,{type:mime||"application/octet-stream"})};
  const mkThumb=f=>new Promise(res=>{
    const isVid=f.type.startsWith("video/")||/\.(mp4|mov|webm|mkv|3gp|avi)$/i.test(f.name);
    const url=URL.createObjectURL(f);
    if(isVid){
      const v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="metadata";
      const done=(b,d)=>{URL.revokeObjectURL(url);res({kind:"video",thumb:b,dur:d||0})};
      const t=setTimeout(()=>done(null,v.duration||0),5000);
      v.onloadedmetadata=()=>{try{v.currentTime=Math.min(1,(v.duration||1)/3)}catch{clearTimeout(t);done(null,v.duration||0)}};
      v.onseeked=()=>{clearTimeout(t);const c=document.createElement("canvas");const w=v.videoWidth||320,h=v.videoHeight||240,s=Math.min(1,480/Math.max(w,h));c.width=w*s;c.height=h*s;c.getContext("2d").drawImage(v,0,0,c.width,c.height);c.toBlob(async b=>done(b?await b.arrayBuffer():null,v.duration||0),"image/jpeg",.75)};
      v.onerror=()=>{clearTimeout(t);done(null,0)};v.src=url;
    } else {
      const im=new Image();im.onload=()=>{const c=document.createElement("canvas"),s=Math.min(1,480/Math.max(im.naturalWidth,im.naturalHeight));c.width=Math.max(1,im.naturalWidth*s);c.height=Math.max(1,im.naturalHeight*s);c.getContext("2d").drawImage(im,0,0,c.width,c.height);c.toBlob(async b=>{URL.revokeObjectURL(url);res({kind:"photo",thumb:b?await b.arrayBuffer():null,dur:0})},"image/jpeg",.75)};
      im.onerror=()=>{URL.revokeObjectURL(url);res({kind:"photo",thumb:null,dur:0})};im.src=url;
    }
  });
  const showErr=m=>{const e=$("lock-err");e.textContent=m;e.classList.remove("hidden");const c=$("lock-card");c.classList.remove("shake");void c.offsetWidth;c.classList.add("shake")};
  const lockVault=()=>{
    items.forEach(x=>x.thumbUrl&&URL.revokeObjectURL(x.thumbUrl));items=[];dek=null;selected.clear();selectMode=false;viewerIdx=null;if(viewerUrl){URL.revokeObjectURL(viewerUrl);viewerUrl=null}
    $("viewer").classList.add("hidden");$("app-screen").classList.add("hidden");$("drawer-bg").classList.add("hidden");$("lock-screen").classList.remove("hidden");$("unlock-pass").value="";$("lock-err").classList.add("hidden");
  };
  const loadGallery=async()=>{
    items.forEach(x=>x.thumbUrl&&URL.revokeObjectURL(x.thumbUrl));items=[];
    const recs=await new Promise((res,rej)=>{const r=db.transaction("items").objectStore("items").getAll();r.onsuccess=()=>res(r.result||[]);r.onerror=()=>rej(r.error)});
    recs.sort((a,b)=>b.createdAt-a.createdAt);
    for(const r of recs){try{const meta=JSON.parse(new TextDecoder().decode(await decBytes(dek,r.metaIv,r.metaCipher)));let thumbUrl=null;if(r.thumbCipher){const tb=await decBytes(dek,r.thumbIv,r.thumbCipher);thumbUrl=URL.createObjectURL(new Blob([tb],{type:"image/jpeg"}));}items.push({...meta,thumbUrl});}catch{}}
    renderGallery();
  };
  const visible=()=>filter==="all"?items:items.filter(x=>x.kind===filter);
  const renderGallery=()=>{
    $("view-gallery").classList.remove("hidden");$("view-panel").classList.add("hidden");
    const list=visible(),pc=items.filter(x=>x.kind==="photo").length,vc=items.filter(x=>x.kind==="video").length,tot=items.reduce((s,x)=>s+(x.size||0),0);
    $("gallery-stats").textContent=pc+" ছবি · "+vc+" ভিডিও · "+fmtBytes(tot);
    document.querySelectorAll(".tabs button").forEach(b=>b.classList.toggle("active",b.dataset.filter===filter));
    document.querySelectorAll(".bottom-nav button[data-bnav]").forEach(b=>b.classList.toggle("active",b.dataset.bnav===filter));
    $("toggle-select-btn").textContent=selectMode?"বাতিল":"Select";
    $("select-bar").classList.toggle("hidden",!selectMode||selected.size===0);
    $("select-count").textContent=selected.size+" নির্বাচিত";
    const grid=$("gallery-grid");grid.innerHTML="";
    $("gallery-empty").classList.toggle("hidden",list.length>0);
    list.forEach((it,idx)=>{
      const btn=document.createElement("button");btn.type="button";btn.className="tile"+(selected.has(it.id)?" selected":"");
      if(it.thumbUrl){const img=document.createElement("img");img.src=it.thumbUrl;img.alt=it.name;btn.appendChild(img)}
      else{const f=document.createElement("div");f.className="tile-fallback";f.textContent=it.kind==="video"?"🎬":"🖼";btn.appendChild(f)}
      if(it.kind==="video"){const vb=document.createElement("div");vb.className="vid-bar";vb.innerHTML="<span>▶</span><span>"+fmtDur(it.dur)+"</span>";btn.appendChild(vb)}
      if(selectMode){const c=document.createElement("div");c.className="chk";c.textContent=selected.has(it.id)?"✓":"";btn.appendChild(c)}
      btn.onclick=()=>{if(selectMode){selected.has(it.id)?selected.delete(it.id):selected.add(it.id);renderGallery()}else openViewer(idx)};
      grid.appendChild(btn);
    });
  };
  const openViewer=async idx=>{
    const list=visible(),it=list[idx];if(!it)return;viewerIdx=idx;
    if(viewerUrl){URL.revokeObjectURL(viewerUrl);viewerUrl=null}viewerBlob=null;
    $("viewer").classList.remove("hidden");$("v-name").textContent=it.name;$("v-meta").textContent=(idx+1)+"/"+list.length+" · "+fmtBytes(it.size);
    const st=$("v-stage");st.innerHTML="<div style='color:#94A3B8;font-size:14px'>ডিক্রিপ্ট হচ্ছে…</div>";
    const enc=await new Promise((res,rej)=>{const r=db.transaction("blobs").objectStore("blobs").get(it.id);r.onsuccess=()=>res(r.result?.blob||null);r.onerror=()=>rej(r.error)});
    if(!enc)return;const plain=await decBlob(dek,enc,it.mime);viewerBlob=plain;viewerUrl=URL.createObjectURL(plain);
    st.innerHTML="";const el=document.createElement(it.kind==="video"?"video":"img");el.src=viewerUrl;if(it.kind==="video"){el.controls=true;el.playsInline=true;el.autoplay=true}st.appendChild(el);
  };
  const dlBlob=(b,name)=>{const u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)};
  const delIds=async ids=>{
    const tx=db.transaction(["items","blobs"],"readwrite");ids.forEach(id=>{tx.objectStore("items").delete(id);tx.objectStore("blobs").delete(id)});
    await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=()=>rej(tx.error)});
    selected.clear();selectMode=false;$("viewer").classList.add("hidden");await loadGallery();toast(ids.length+"টি ফাইল ডিলিট হয়েছে");
  };
  const askConfirm=(title,desc,cb)=>{$("confirm-title").textContent=title;$("confirm-desc").textContent=desc;confirmCb=cb;$("confirm-modal").classList.remove("hidden")};
  const handleFiles=async fileList=>{
    const arr=Array.from(fileList||[]).filter(f=>f.type.startsWith("image/")||f.type.startsWith("video/")||/\.(jpg|jpeg|png|webp|gif|heic|mp4|mov|mkv|webm|3gp|avi)$/i.test(f.name));
    if(!arr.length)return;
    $("upload-progress").classList.remove("hidden");
    for(let i=0;i<arr.length;i++){
      const f=arr[i];$("up-text").textContent="আপলোড ও এনক্রিপ্ট ("+(i+1)+"/"+arr.length+"): "+f.name;
      const {kind,thumb,dur}=await mkThumb(f);
      const id=crypto.randomUUID(),now=Date.now();
      const eb=await encBlob(dek,f,p=>{$("up-fill").style.width=p+"%"});
      const em=await encBytes(dek,new TextEncoder().encode(JSON.stringify({id,name:f.name,mime:f.type||(kind==="video"?"video/mp4":"image/jpeg"),kind,size:f.size,encSize:eb.size,dur,createdAt:now})));
      const et=thumb?await encBytes(dek,thumb):null;
      const tx=db.transaction(["items","blobs"],"readwrite");
      tx.objectStore("items").put({id,createdAt:now,metaIv:em.iv,metaCipher:em.cipher,thumbIv:et?et.iv:null,thumbCipher:et?et.cipher:null});
      tx.objectStore("blobs").put({id,blob:eb});
      await new Promise((res,rej)=>{tx.oncomplete=res;tx.onerror=()=>rej(tx.error)});
    }
    $("upload-progress").classList.add("hidden");$("up-fill").style.width="0%";await loadGallery();toast(arr.length+"টি ফাইল নিরাপদে সংরক্ষিত");
  };
  const showPanel=type=>{
    $("view-gallery").classList.add("hidden");$("view-panel").classList.remove("hidden");const b=$("panel-body");
    if(type==="storage"){
      const pc=items.filter(x=>x.kind==="photo"),vc=items.filter(x=>x.kind==="video"),pb=pc.reduce((s,x)=>s+x.size,0),vb=vc.reduce((s,x)=>s+x.size,0),eb=items.reduce((s,x)=>s+(x.encSize||0),0);
      b.innerHTML="<h2 style='margin:0 0 12px'>স্টোরেজ তথ্য</h2><p style='font-size:14px;color:#CBD5E1'>মোট ফাইল: <b>"+items.length+"</b><br>ছবি: <b>"+pc.length+"</b> ("+fmtBytes(pb)+")<br>ভিডিও: <b>"+vc.length+"</b> ("+fmtBytes(vb)+")<br>এনক্রিপ্টেড সাইজ (IndexedDB): <b>"+fmtBytes(eb)+"</b></p>";
    } else if(type==="about"){
      b.innerHTML="<h2 style='margin:0 0 10px'>গোপন ভল্ট</h2><p style='font-size:13px;color:#CBD5E1;line-height:1.6'>এই সিঙ্গেল HTML ফাইলটি সম্পূর্ণ অফলাইনে IndexedDB ও AES-256-GCM এনক্রিপশন ব্যবহার করে আপনার ছবি ও ভিডিও নিরাপদ রাখে।<br><br><b>নোট:</b> স্ক্রিনশট ব্লক, ফোনের গ্যালারি থেকে অটো-হাইড ও হার্ডওয়্যার বায়োমেট্রিক লকের জন্য Native App প্রয়োজন, এবং মাল্টি-ডিভাইস অ্যাডমিন রিকভারির জন্য Backend সার্ভার প্রয়োজন।</p>";
    } else if(type==="pass"){
      b.innerHTML="<h2 style='margin:0 0 10px'>পাসওয়ার্ড পরিবর্তন</h2><div id='cp-msg' class='hidden'></div><form id='cp-form'>"+(unlockedViaRec?"":"<label class='lbl'>পুরোনো পাসওয়ার্ড</label><div class='input-wrap'><input id='cp-old' type='password' /></div>")+"<label class='lbl'>নতুন পাসওয়ার্ড</label><div class='input-wrap'><input id='cp-new' type='password' /></div><label class='lbl'>নতুন পাসওয়ার্ড নিশ্চিত</label><div class='input-wrap'><input id='cp-cf' type='password' /></div><button class='btn'>সংরক্ষণ করুন</button></form>";
      $("cp-form").onsubmit=async e=>{
        e.preventDefault();const m=$("cp-msg");m.className="err";
        if(!unlockedViaRec){const ok=await unwrapDEK(cfg.userEnvelope,$("cp-old").value);if(!ok){m.textContent="পুরোনো পাসওয়ার্ড ভুল।";return}}
        const np=$("cp-new").value,cf=$("cp-cf").value;if(np.length<4){m.textContent="কমপক্ষে ৪ অক্ষর দিন।";return}if(np!==cf){m.textContent="পাসওয়ার্ড মিলছে না।";return}
        cfg.userEnvelope=await wrapDEK(dek,np);await putCfg(cfg);unlockedViaRec=false;m.className="ok";m.textContent="পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।";$("cp-form").reset();
      };
    }
  };
  document.querySelectorAll("[data-toggle]").forEach(btn=>btn.onclick=()=>{const inp=$(btn.dataset.toggle);inp.type=inp.type==="password"?"text":"password"});
  let recMode="auto";
  $("rec-auto").onclick=()=>{recMode="auto";$("rec-auto").classList.add("active");$("rec-custom").classList.remove("active");$("rec-custom-wrap").classList.add("hidden")};
  $("rec-custom").onclick=()=>{recMode="custom";$("rec-custom").classList.add("active");$("rec-auto").classList.remove("active");$("rec-custom-wrap").classList.remove("hidden")};
  $("setup-form").onsubmit=async e=>{
    e.preventDefault();const p=$("setup-pass").value,c=$("setup-confirm").value;
    if(p.length<4)return showErr("পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের দিন।");
    if(p!==c)return showErr("দুটি পাসওয়ার্ড এক নয়।");
    let rk=recMode==="auto"?genRec():$("setup-rec").value.trim();
    if(recMode==="custom"&&rk.length<6)return showErr("মাস্টার পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।");
    const newDek=await crypto.subtle.generateKey({name:"AES-GCM",length:256},true,["encrypt","decrypt"]);
    const nc={id:"primary",userEnvelope:await wrapDEK(newDek,p),recoveryEnvelope:await wrapDEK(newDek,recMode==="auto"?rk.toUpperCase():rk)};
    if(recMode==="auto"){pendingSetup={nc,newDek};$("setup-form").classList.add("hidden");$("rec-once").classList.remove("hidden");$("rec-once-key").textContent=rk;$("lock-err").classList.add("hidden")}
    else{cfg=nc;dek=newDek;await putCfg(cfg);$("lock-screen").classList.add("hidden");$("app-screen").classList.remove("hidden");loadGallery()}
  };
  $("copy-rec-btn").onclick=()=>{navigator.clipboard?.writeText($("rec-once-key").textContent);toast("কপি হয়েছে")};
  $("enter-vault-btn").onclick=async()=>{cfg=pendingSetup.nc;dek=pendingSetup.newDek;pendingSetup=null;await putCfg(cfg);$("rec-once").classList.add("hidden");$("lock-screen").classList.add("hidden");$("app-screen").classList.remove("hidden");loadGallery()};
  $("unlock-form").onsubmit=async e=>{
    e.preventDefault();const p=$("unlock-pass").value;if(!p)return showErr("পাসওয়ার্ড লিখুন।");
    let k=await unwrapDEK(cfg.userEnvelope,p),viaRec=false;
    if(!k&&cfg.recoveryEnvelope){k=(await unwrapDEK(cfg.recoveryEnvelope,p.trim().toUpperCase()))||(await unwrapDEK(cfg.recoveryEnvelope,p));if(k)viaRec=true}
    if(!k){$("unlock-pass").value="";return showErr("ভুল পাসওয়ার্ড। আবার চেষ্টা করুন।")}
    dek=k;unlockedViaRec=viaRec;$("lock-screen").classList.add("hidden");$("app-screen").classList.remove("hidden");await loadGallery();if(viaRec)toast("রিকভারি কী দিয়ে আনলক হয়েছে");
  };
  $("hdr-lock-btn").onclick=lockVault;$("hdr-menu-btn").onclick=()=>$("drawer-bg").classList.remove("hidden");$("drawer-close").onclick=()=>$("drawer-bg").classList.add("hidden");$("drawer-bg").onclick=e=>{if(e.target===$("drawer-bg"))$("drawer-bg").classList.add("hidden")};
  document.querySelectorAll("[data-menu]").forEach(b=>b.onclick=()=>{
    $("drawer-bg").classList.add("hidden");const m=b.dataset.menu;
    if(m==="home"){filter="all";renderGallery()}else if(m==="photos"){filter="photo";renderGallery()}else if(m==="videos"){filter="video";renderGallery()}else if(m==="upload"){$("upload-modal").classList.remove("hidden")}else if(m==="lock")lockVault();else showPanel(m);
  });
  document.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;renderGallery()});
  document.querySelectorAll(".bottom-nav button").forEach(b=>b.onclick=()=>{const n=b.dataset.bnav;if(n==="lock")lockVault();else{filter=n;renderGallery()}});
  $("panel-back-btn").onclick=renderGallery;
  $("toggle-select-btn").onclick=()=>{selectMode=!selectMode;selected.clear();renderGallery()};
  $("fab-upload").onclick=()=>$("upload-modal").classList.remove("hidden");$("empty-upload-btn").onclick=()=>$("upload-modal").classList.remove("hidden");$("upload-cancel-btn").onclick=()=>$("upload-modal").classList.add("hidden");
  $("pick-gallery-btn").onclick=()=>{pickingFile=true;$("input-gallery").click()};$("pick-files-btn").onclick=()=>{pickingFile=true;$("input-files").click()};
  $("input-gallery").onchange=e=>{pickingFile=false;$("upload-modal").classList.add("hidden");handleFiles(e.target.files);e.target.value=""};
  $("input-files").onchange=e=>{pickingFile=false;$("upload-modal").classList.add("hidden");handleFiles(e.target.files);e.target.value=""};
  $("batch-dl-btn").onclick=async()=>{const list=items.filter(x=>selected.has(x.id));for(const it of list){const enc=await new Promise(r=>{const q=db.transaction("blobs").objectStore("blobs").get(it.id);q.onsuccess=()=>r(q.result?.blob||null)});if(enc)dlBlob(await decBlob(dek,enc,it.mime),it.name)}toast(list.length+"টি ফাইল ডাউনলোড হচ্ছে")};
  $("batch-del-btn").onclick=()=>askConfirm("ফাইল ডিলিট নিশ্চিত করুন",selected.size+"টি নির্বাচিত ফাইল স্থায়ীভাবে মুছে ফেলতে চান?",()=>delIds(Array.from(selected)));
  $("confirm-cancel").onclick=()=>$("confirm-modal").classList.add("hidden");$("confirm-ok").onclick=()=>{const c=confirmCb;confirmCb=null;$("confirm-modal").classList.add("hidden");c&&c()};
  $("v-close").onclick=()=>{$("viewer").classList.add("hidden");viewerUrl&&URL.revokeObjectURL(viewerUrl);viewerUrl=null};
  $("v-dl").onclick=()=>{const it=visible()[viewerIdx];if(it&&viewerBlob)dlBlob(viewerBlob,it.name)};
  $("v-del").onclick=()=>{const it=visible()[viewerIdx];if(it)askConfirm("ফাইল ডিলিট",it.name+" স্থায়ীভাবে মুছে ফেলতে চান?",()=>delIds([it.id]))};
  let tx0=null;const st=$("v-stage");st.ontouchstart=e=>tx0=e.touches[0].clientX;st.ontouchend=e=>{if(tx0===null||viewerIdx===null)return;const d=tx0-e.changedTouches[0].clientX;if(Math.abs(d)>50){const l=visible();if(d>0&&viewerIdx<l.length-1)openViewer(viewerIdx+1);else if(d<0&&viewerIdx>0)openViewer(viewerIdx-1)}tx0=null};
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&dek&&!pickingFile)lockVault()});
  window.addEventListener("focus",()=>{if(pickingFile)setTimeout(()=>pickingFile=false,800)});
  (async()=>{
    try{db=await openDB();cfg=await getCfg();if(cfg){$("lock-sub").textContent="আপনার ছবি ও ভিডিও দেখতে পাসওয়ার্ড দিন";$("unlock-form").classList.remove("hidden")}else{$("lock-sub").textContent="প্রথমবার ব্যবহারের জন্য পাসওয়ার্ড সেট করুন";$("setup-form").classList.remove("hidden")}}
    catch(e){showErr("আপনার ব্রাউজারে IndexedDB/Web Crypto চালু নেই।")}
  })();
})();
</script>
</body>
</html>`;
}
