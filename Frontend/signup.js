/* signup.js – handles account registration, email verification and profile setup. */

const first=n=>(n||'').trim().split(' ')[0]||'there';
const EMAIL=/^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const PAGES_INIT={

  /* ---- step 1: choose a role ---- */
  role(){
    const st=buildWizard(1,false,'generic'); let role=st.role||'traveler';
    const cards=[...document.querySelectorAll('.rolecard')];
    const paint=()=>cards.forEach(c=>{const on=c.dataset.role===role;c.classList.toggle('sel',on);c.querySelector('.chip').textContent=on?'Selected':'Select'});
    cards.forEach(c=>c.onclick=()=>{role=c.dataset.role;paint()}); paint();
    $('next').onclick=()=>{setState({role});navigate('signup-account.html')};
    bindGo(document);
  },

  /* ---- step 2: account details (both roles) ---- */
  
account(){
  const st=buildWizard(2);
  if(!st.role){navigate('signup.html');return}

  ['name','phone','email'].forEach(k=>{if(st[k])$(k).value=st[k]});

  $('back').onclick=()=>navigate('signup.html');

  $('next').onclick=async()=>{
    const name=$('name').value.trim();
    const phone=$('phone').value.trim();
    const email=$('email').value.trim();
    const pw=$('pw').value;
    const pw2=$('pw2').value;

    let ok=true;
    const bad=(el,msg)=>{setErr(el,msg);if(msg)ok=false};

    bad($('name'),name?'':'Please enter your full name');
    bad($('phone'),!phone||/^[+\d][\d\s-]{6,}$/.test(phone)?'':'Enter a valid phone number');
    bad($('email'),EMAIL.test(email)?'':'Enter a valid email address');
    bad($('pw'),pw.length>=8&&/\d/.test(pw)&&/[^A-Za-z0-9]/.test(pw)?'':'Use at least 8 characters, with a number and a symbol');
    bad($('pw2'),pw2===pw&&pw2?'':'Passwords do not match');

    $('terms-err').textContent=$('terms').checked?'':'Please accept the Terms of Service to continue';
    if(!$('terms').checked)ok=false;
    if(!ok)return;

    $('next').disabled=true;

    try{
      await api.post('/api/register',{name,phone,email,password:pw,role:st.role});
      setState({name,phone,email,registered:email,role:st.role});
      navigate('signup-verify-email.html');
    }catch(e){
      alert(e.message);
      $('next').disabled=false;
    }
  };
},
  /* ---- step 3: email verification ---- */
  verify(){
    const st=buildWizard(3);
    if(!st.email||!st.role){navigate('signup.html');return}

    $('email-display').textContent=st.email;

    $('verify').onclick=async()=>{
      const code=$('otp').value.trim();

      if(!/^\d{6}$/.test(code)){
        showAlert('Enter the 6-digit verification code.');
        return;
      }

      $('verify').disabled=true;

      try{
        await api.post('/api/verify-email',{code});

        if(st.role==='traveler'){
          navigate('signup-preferences.html');
        }else{
          navigate('signup-guide-profile.html');
        }
      }catch(e){
        showAlert(e.message);
        $('verify').disabled=false;
      }
    };

    $('resend').onclick=async()=>{
      $('resend').disabled=true;

      try{
        const result=await api.post('/api/resend-verification');
        showAlert(result.message);
      }catch(e){
        showAlert(e.message);
      }

      setTimeout(()=>$('resend').disabled=false,60000);
    };
  },

  /* ---- traveler step 3: preferences ---- */
  prefs(){
    const st=buildWizard(4); if(st.role!=='traveler'){navigate('signup.html');return}
    chips($('interests'));chips($('budget'),true);chips($('transport'));seg($('style'));seg($('group'));
    if(st.interests)$('interests').querySelectorAll('span').forEach(s=>s.classList.toggle('sel',st.interests.includes(s.textContent)));
    if(st.transport)$('transport').querySelectorAll('span').forEach(s=>s.classList.toggle('sel',st.transport.includes(s.textContent)));
    $('back').onclick=()=>navigate('signup-account.html');
    $('next').onclick=()=>{
      const interests=picked($('interests'));
      if(!interests.length){showAlert('Please choose at least one interest so we can recommend places.');return}
      setState({interests,style:segValue($('style')),group:segValue($('group')),budget:picked($('budget'))[0]||'',transport:picked($('transport'))});
      fetch('/api/signup/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({interests,style:segValue($('style')),group:segValue($('group')),budget:picked($('budget'))[0]||'',transport:picked($('transport'))})})
        .finally(()=>navigate('signup-welcome.html'));
    };
  },

  /* ---- traveler: all set ---- */
  welcome(){
    const st=buildWizard(5,true);
    $('hello').textContent=`You’re all set, ${first(st.name)}!`;
    const rows=[['Interests',(st.interests||[]).join(' · ')||'—'],['Style',`${st.style||'Balanced'} · ${st.group||'Solo'}`],['Budget',st.budget||'—'],['Transport',(st.transport||[]).join(' · ')||'—']];
    $('summary').innerHTML=rows.map(([a,b])=>`<div><span>${a}</span><b>${esc(b)}</b></div>`).join('');
    $('todash').onclick=()=>{clearState();navigate('dashboard.html')};
    $('comp').onclick=()=>{clearState();navigate('companions.html')};
  },

  /* ---- guide step 3: profile ---- */
  gprofile(){
    const st=buildWizard(4); if(st.role!=='guide'){navigate('signup.html');return}
    chips($('langs'));chips($('specs'));chips($('days'));
    const g=st.guide||{};
    if(g.location){$('loc').value=g.location;$('years').value=g.years;$('price').value=g.price;$('about').value=g.about||'';
      $('langs').querySelectorAll('span').forEach(s=>s.classList.toggle('sel',(g.languages||[]).includes(s.textContent)));
      $('specs').querySelectorAll('span').forEach(s=>s.classList.toggle('sel',(g.specialties||[]).includes(s.textContent)));}
    $('back').onclick=()=>navigate('signup-account.html');
    $('next').onclick=()=>{
      const loc=$('loc').value.trim(), years=$('years').value, price=$('price').value, langs=picked($('langs'));
      let ok=true; const bad=(el,msg)=>{setErr(el,msg);if(msg)ok=false};
      bad($('loc'),loc?'':'Enter your base location');
      bad($('years'),years!==''&&+years>=0?'':'Enter your years of experience');
      bad($('price'),+price>0?'':'Enter your price per day');
      if(!langs.length){showAlert('Please choose at least one language.');ok=false}else showAlert('');
      if(!ok)return;
      setState({guide:{location:loc,years:+years,price:+price,languages:langs,specialties:picked($('specs')),weekdays:picked($('days')),about:$('about').value.trim()}});
      navigate('signup-guide-documents.html');
    };
  },

  /* ---- guide step 4: documents ---- */
  gdocs(){
    const st=buildWizard(5); if(st.role!=='guide'||!st.guide){navigate('signup.html');return}
    const files={}, fileObjs={}, OK=['pdf','jpg','jpeg','png'];
    document.querySelectorAll('.upload').forEach(box=>{
      const key=box.dataset.doc, input=box.querySelector('input'), t=box.querySelector('.t'), small=box.querySelector('small');
      const handle=()=>{
        const f=input.files&&input.files[0]; if(!f)return;
        const ext=f.name.split('.').pop().toLowerCase();
        if(!OK.includes(ext)){showAlert('Only PDF, JPG or PNG files are allowed.');return}
        if(f.size>5*1024*1024){showAlert('Each file must be 5 MB or smaller.');return}
        showAlert(''); files[key]=f.name;fileObjs[key]=f; box.classList.add('ok');
        t.innerHTML=`<span>${esc(f.name)}</span>`; small.innerHTML='<span style="color:#16a34a">&#10003; Uploaded · click to replace</span>';
      };
      input.onchange=handle;
      box.ondragover=e=>{e.preventDefault();box.classList.add('dragover')};
      box.ondragleave=()=>box.classList.remove('dragover');
      box.ondrop=e=>{e.preventDefault();box.classList.remove('dragover');if(e.dataTransfer&&e.dataTransfer.files.length){input.files=e.dataTransfer.files;handle()}};
    });
    $('back').onclick=()=>navigate('signup-guide-profile.html');
    $('next').onclick=()=>{
      if(!files.id||!files.license){showAlert('Please upload your government ID and your tourism / guide license.');return}
      const read=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
      $('next').disabled=true;
      Promise.all([read(fileObjs.id),read(fileObjs.license)]).then(([a,b])=>fetch('/api/signup/guide',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({guide:st.guide,docs:{id:{name:files.id,data:a},license:{name:files.license,data:b}}})}))
        .then(async r=>{if(!r.ok)throw new Error((await r.json()).error);setState({docs:files});navigate('signup-guide-submitted.html')})
        .catch(e=>{$('next').disabled=false;showAlert(e.message||'Could not upload. Please try again.')});
    };
  },

  /* ---- guide: application submitted ---- */
  gdone(){
    const st=buildWizard(6,true);
    $('thanks').textContent=`Thanks, ${first(st.name)}! We’ll email you once an administrator has reviewed your documents.`;
    $('home').onclick=()=>{clearState();navigate('login.html')};
    $('edit').onclick=()=>navigate('signup-guide-profile.html');
  }
};

PAGES_INIT[document.body.dataset.page]();
fit();
