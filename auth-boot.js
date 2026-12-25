const cfg = window.N9VISORA_SUPABASE || {};
const configured = /^https:\/\/[\w.-]+\.supabase\.co$/.test(cfg.url || '') && typeof cfg.anonKey === 'string' && cfg.anonKey.length > 20;
const authScreen = document.getElementById('authScreen');
const shell = document.querySelector('.shell');
const appScript = () => new Promise((resolve, reject) => {
  const script = document.createElement('script'); script.src = 'app.js'; script.onload = () => { const f = document.createElement('script'); f.src = 'features.js'; f.onload = resolve; f.onerror = reject; document.body.appendChild(f); }; script.onerror = reject; document.body.appendChild(script);
});
function localMode(){
  window.N9_AUTH_USER = null;
  authScreen.hidden = true; shell.style.display = '';
  const label = document.querySelector('.store-chip small'); if(label) label.textContent = 'LOCAL MODE';
  appScript().catch(()=>showMsg('Gagal memuat aplikasi. Refresh halaman.'));
}
function showMsg(msg){const el=document.getElementById('authMessage'); if(el) el.textContent=msg;}
if(!configured){
  // Fail closed: do not silently bypass auth into LOCAL MODE in production.
  shell.style.display='none';
  authScreen.hidden=false;
  const card = authScreen.querySelector('.auth-card');
  card.innerHTML = `<div class="auth-brand"><div class="brandmark">N9</div><div><strong>N9VISORA</strong><small>SECURE POS ACCESS</small></div></div><h1>Konfigurasi Supabase belum terbaca</h1><p class="auth-sub">Login belum dapat diaktifkan. Pastikan file supabase-config.js di root deployment berisi Project URL dan Publishable key yang benar, lalu deploy ulang.</p><p class="auth-message" role="status">Mode lokal dinonaktifkan agar aplikasi tidak melewati autentikasi.</p>`;
} else {
  shell.style.display='none'; authScreen.hidden=false;
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  const recovery = location.hash.includes('type=recovery');
  const supabase = createClient(cfg.url, cfg.anonKey, {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const card = authScreen.querySelector('.auth-card');
  card.innerHTML = `<div class="auth-brand"><div class="brandmark">N9</div><div><strong>N9VISORA</strong><small>SECURE POS ACCESS</small></div></div><h1 id="authTitle">Masuk ke N9VISORA</h1><p class="auth-sub">Gunakan akun Supabase Auth toko.</p><form id="authForm"><label>Email<input id="authEmail" type="email" autocomplete="email" required placeholder="email@toko.com"></label><label>Password<input id="authPassword" type="password" autocomplete="current-password" minlength="8" required placeholder="Minimal 8 karakter"></label><button class="btn primary auth-submit" id="authSubmit">Masuk</button></form><p id="authMessage" class="auth-message" role="status" aria-live="polite"></p><div class="auth-actions"><button id="authSignup" class="btn subtle">Buat akun Owner</button><button id="authReset" class="btn subtle">Reset password</button></div><p class="auth-foot">Akses menggunakan Supabase Auth. Database POS cloud belum disinkronkan di build ini; data aplikasi masih tersimpan per akun di browser.</p>`;
  let mode='login';
  const title=document.getElementById('authTitle'), submit=document.getElementById('authSubmit'), pass=document.getElementById('authPassword');
  document.getElementById('authSignup').onclick=()=>{mode=mode==='signup'?'login':'signup';title.textContent=mode==='signup'?'Daftar akun Owner':'Masuk ke N9VISORA';submit.textContent=mode==='signup'?'Daftar':'Masuk';pass.autocomplete=mode==='signup'?'new-password':'current-password';showMsg('');};
  document.getElementById('authReset').onclick=async()=>{const email=document.getElementById('authEmail').value.trim();if(!email)return showMsg('Masukkan email terlebih dahulu.');const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin});showMsg(error?error.message:'Permintaan reset password dikirim jika email terdaftar.');};
  document.getElementById('authForm').onsubmit=async e=>{e.preventDefault();submit.disabled=true;showMsg('Memproses…');const email=document.getElementById('authEmail').value.trim(),password=pass.value;let result;if(mode==='signup')result=await supabase.auth.signUp({email,password});else result=await supabase.auth.signInWithPassword({email,password});submit.disabled=false;if(result.error)return showMsg(result.error.message);if(mode==='signup'&&!result.data.session)return showMsg('Pendaftaran diterima. Cek email untuk verifikasi, lalu login.');if(result.data.session)await bootUser(result.data.session.user);};
  function newPasswordForm(){card.innerHTML='<h1>Password baru</h1><form id="pwForm"><label>Password baru<input id="pwNew" type="password" minlength="8" required></label><button class="btn primary auth-submit">Simpan</button></form><p id="authMessage" class="auth-message"></p>';document.getElementById('pwForm').onsubmit=async e=>{e.preventDefault();const {error}=await supabase.auth.updateUser({password:document.getElementById('pwNew').value});if(error)return showMsg(error.message);location.replace(location.origin);};}
  async function bootUser(user){window.N9_AUTH_USER={id:user.id,email:user.email};authScreen.hidden=true;shell.style.display='';const storeSmall=document.querySelector('.store-chip small');if(storeSmall)storeSmall.textContent='AUTHENTICATED • LOCAL DATA';const sidebarBottom=document.querySelector('.sidebar-bottom');if(sidebarBottom){const who=sidebarBottom.querySelector('div:nth-child(2)');if(who){who.querySelector('strong').textContent=user.email||'User';who.querySelector('small').textContent='Signed in (cloud sync pending)';}let out=document.getElementById('authLogout');if(!out){out=document.createElement('button');out.id='authLogout';out.className='btn subtle auth-logout';out.textContent='Keluar';sidebarBottom.appendChild(out);}}await appScript();}
  document.addEventListener('click',async e=>{if(e.target?.id==='authLogout'){e.target.disabled=true;const {error}=await supabase.auth.signOut();if(error){e.target.disabled=false;showMsg(error.message);}else location.reload();}});
  supabase.auth.getSession().then(({data,error})=>{if(error)showMsg(error.message);if(data.session&&recovery)newPasswordForm();else if(data.session)bootUser(data.session.user);else{authScreen.hidden=false;shell.style.display='none';}});
  supabase.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'){window.N9_AUTH_USER=null;location.reload();}});
}
