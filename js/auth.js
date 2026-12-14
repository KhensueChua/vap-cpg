(async function () {
 const login = document.body.dataset.page === 'login';
 const root = document.body.dataset.root || './';
 const status = document.getElementById('authStatus');
 const show = message => { if(status) status.textContent = message; };
 try {
 const config = window.VAP_AUTH_CONFIG;
 if (!config?.url || !config?.publishableKey || !window.supabase) throw new Error('Authentication is not configured. Contact the website administrator.');
 const client = window.supabase.createClient(config.url, config.publishableKey);
 const {data, error} = await client.auth.getSession();
 if(error) throw error;
 if(login) {
   if(data.session) { location.replace(root+'index.html'); return; }
   const form = document.getElementById('authForm');
   const submit = document.getElementById('authSubmit');
   const toggle = document.getElementById('authToggle');
   let register = false;
   const confirm = document.getElementById('confirmPassword');
   const passwordInput = document.getElementById('password');
   const section = document.getElementById('confirmSection');
   const recovery = document.querySelector('.recovery');
   toggle.onclick = () => { register = !register; section.hidden = !register; confirm.required = register; confirm.value = ''; passwordInput.value = ''; passwordInput.autocomplete = register ? 'new-password' : 'current-password'; recovery.hidden = register; submit.textContent = register ? 'Create account' : 'Sign in'; toggle.textContent = register ? 'Already registered? Sign in' : 'Create a student account'; document.getElementById('authHeading').textContent = register ? 'Student registration' : 'Student login'; show(''); };
   form.onsubmit = async event => {
     event.preventDefault();
     const id = document.getElementById('studentId').value.trim();
     const password = document.getElementById('password').value;
     if(!/^\d{7}$/.test(id)) { show('Student ID must contain exactly 7 digits.'); return; }
     if(password.length < 8) { show('Password must contain at least 8 characters.'); return; }
     if(register && password !== confirm.value) { show('Passwords do not match.'); return; }
     submit.disabled = toggle.disabled = true; show('Please wait…');
     try {
       const credentials = {email: id+'@students.vap.example.com', password};
       const result = register ? await client.auth.signUp(credentials) : await client.auth.signInWithPassword(credentials);
       if(result.error) throw result.error;
       if(register) {
         if(!result.data.session) {
           if(result.data.user?.identities?.length === 0) { show('This Student ID is already registered.'); return; }
           show('Registration could not be confirmed. Contact the administrator to check email confirmation settings.'); return;
         }
         const signedOut = await client.auth.signOut({scope:'local'});
         if(signedOut.error) throw signedOut.error;
         toggle.onclick();
         show('Account created successfully! Please sign in.');
         return;
       }
       if(!result.data.session) { show('Unable to sign in. Contact the administrator.'); return; }
       location.replace(root+'index.html');
      } catch(e) {
       const code = e.code || '';
       if(register && (['user_already_exists','email_exists'].includes(code) || /already registered|already exists/i.test(e.message || ''))) show('This Student ID is already registered.');
       else if(!register && code === 'invalid_credentials') show('Incorrect Student ID or password.');
       else show(e.message || 'Unable to authenticate.');
     }
     finally { submit.disabled = toggle.disabled = false; }
   };
   submit.disabled = toggle.disabled = false;
   return;
 }
 if(!data.session) { location.replace(root+'login.html'); return; }
 const verified = await client.auth.getUser();
 if(verified.error || !verified.data.user) { await client.auth.signOut({scope:'local'}); location.replace(root+'login.html'); return; }
 const user = verified.data.user;
 if(document.body.dataset.clinical === 'yes') {
 const cloud=document.createElement('script'); cloud.src=root+'js/cloud-records.js';
 await new Promise((resolve,reject)=>{cloud.onload=resolve;cloud.onerror=()=>reject(new Error('Cloud module could not load'));document.body.append(cloud);});
 await window.initCloudRecords(client,user);
 }
 const header = document.querySelector('.navbar') || document.body;
 const controls = document.createElement('div'); controls.className = 'auth-controls';
 const label = document.createElement('span'); label.textContent = 'Student '+(user.email || '').split('@')[0];
 const logout = document.createElement('button'); logout.type='button'; logout.textContent='Log out'; logout.className='home-button';
 logout.onclick = async () => { logout.disabled=true; const result=await client.auth.signOut({scope:'local'}); if(result.error){alert('Unable to log out. Try again.'); logout.disabled=false; return;} location.replace(root+'login.html'); };
 controls.append(label,logout); header.append(controls);
 client.auth.onAuthStateChange((event,session) => { if(!session) location.replace(root+'login.html'); });
 if(document.body.dataset.clinical === 'yes') { const script=document.createElement('script'); script.src=root+'js/script.js'; script.onload=()=>{const ux=document.createElement('script');ux.src=root+'js/ux.js';ux.onload=ux.onerror=()=>document.documentElement.classList.remove('auth-pending');document.body.append(ux);}; script.onerror=()=>{document.documentElement.classList.remove('auth-pending'); alert('Clinical script could not load.');}; document.body.append(script); } else document.documentElement.classList.remove('auth-pending');
 } catch(e) { if(login) show(e.message); else { document.body.replaceChildren(); const p=document.createElement('p'); p.textContent=e.message; document.body.append(p); const a=document.createElement('a'); a.href=root+'login.html'; a.textContent='Return to login'; document.body.append(a); document.documentElement.classList.remove('auth-pending'); } }
})();
