const db=supabase.createClient(SUPABASE_URL,SUPABASE_KEY),$=s=>document.querySelector(s);
let me,W,M=[],C=[],T=[],A=[],tab='Home',F={period:'month',type:'',user:'',cat:'',q:'',from:'',to:''},channel;
const base=[['Food and drinks','🍜'],['Shopping','🛍️'],['Transport','🚌'],['Petrol','⛽'],['Groceries','🥦'],['Bills','🧾'],['Mobile recharge','📱'],['Health','💊'],['Education','📚'],['Entertainment','🎬'],['Home expenses','🏠'],['Other','📦'],['Cash added','💵']];
const cats=()=>base.concat(C.map(c=>[c.name,c.icon])),icon=n=>(cats().find(c=>c[0]==n)||[0,'📦'])[1];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const rs=n=>'Rs. '+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
const who=id=>esc(M.find(m=>m.user_id==id)?.name||'Former member');
const sum=(a,t)=>a.reduce((s,x)=>s+(x.type==t?Math.round(x.amount*100):0),0)/100;
const day=d=>new Date(d).toLocaleDateString('en-CA');
function say(t){const m=$('#msg');m.textContent=t;m.style.display='block';m.hidePopover?.();m.showPopover?.();clearTimeout(say.t);say.t=setTimeout(()=>{m.hidePopover?.();m.style.display='none'},4000)}
async function call(fn,args){if(!navigator.onLine){say('You are offline. Nothing was saved.');return}const{data,error}=await db.rpc(fn,args);if(error){say(error.message);return}await load();return data??true}
async function all(table,order){let out=[];for(let i=0;;i+=1000){const{data,error}=await db.from(table).select('*').eq('wallet_id',W.id).order(order).order('id').range(i,i+999);if(error)throw error;out.push(...data);if(data.length<1000)return out}}
async function load(){try{
 const{data:{session}}=await db.auth.getSession();me=session?.user;if(!me)return auth();
 const w=await db.from('wallets').select('*').limit(1);if(w.error)throw w.error;W=w.data[0];if(!W)return setup();
 const m=await db.from('members').select('*').eq('wallet_id',W.id);if(m.error)throw m.error;M=m.data;
 [C,T,A]=await Promise.all([all('categories','name'),all('transactions','date'),all('audit','at')]);
 if(!channel){channel=db.channel('w').on('postgres_changes',{event:'*',schema:'public'},p=>{const n=p.new;if(p.eventType=='INSERT'&&n.type=='expense'&&n.user_id!=me.id&&window.Notification?.permission=='granted')navigator.serviceWorker?.ready.then(r=>r.showNotification(who(n.user_id)+' spent '+rs(n.amount)));load()}).subscribe(s=>s=='SUBSCRIBED'&&load())}
 render()}catch(e){say('Could not load: '+e.message)}}
function auth(){$('#nav').hidden=true;$('#app').innerHTML=`<h1>💵 My Wallet</h1><form class="card" id="f"><input name="email" type="email" placeholder="Email" required><input name="password" type="password" placeholder="Password (8+ characters)" minlength="8" required><button class="p" value="in">Log in</button><button value="up">Create account</button></form>`;
 $('#f').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target)),r=await db.auth[e.submitter?.value=='up'?'signUp':'signInWithPassword'](v);r.error?say(r.error.message):load()}}
function setup(){$('#nav').hidden=true;$('#app').innerHTML=`<h1>Set up your wallet</h1><div class="card"><input id="n" placeholder="Your name"><h2>Start a new wallet</h2><input id="wn" value="My Wallet"><button class="p" id="mk">Create wallet</button><h2>Or join your brother</h2><input id="code" placeholder="Invite code"><button id="jn">Join wallet</button></div><button id="out">Log out</button>`;
 const name=()=>$('#n').value.trim()||(say('Enter your name'),0);
 $('#mk').onclick=()=>name()&&call('create_wallet',{wname:$('#wn').value,uname:name()});
 $('#jn').onclick=()=>name()&&call('join_wallet',{c:$('#code').value,uname:name()});$('#out').onclick=logout}
async function logout(){await db.auth.signOut();location.reload()}
function filtered(){const now=new Date,today=day(now),wk=new Date(now);wk.setDate(now.getDate()-now.getDay());
 return T.filter(x=>{const d=day(x.date),p=F.period;return !x.deleted&&(p=='all'||p=='today'&&d==today||p=='week'&&d>=day(wk)&&d<=today||p=='month'&&d.slice(0,7)==today.slice(0,7)||p=='custom'&&(!F.from||d>=F.from)&&(!F.to||d<=F.to))&&(!F.type||x.type==F.type)&&(!F.user||x.user_id==F.user)&&(!F.cat||x.category==F.cat)&&(x.description+' '+x.note+' '+x.category).toLowerCase().includes(F.q.toLowerCase())})}
const opt=(list,sel)=>list.map(([v,l])=>`<option value="${esc(v)}" ${v==sel?'selected':''}>${esc(l)}</option>`).join('');
const periods=[['today','Today'],['week','This week'],['month','This month'],['all','All time'],['custom','Custom dates']];
function rows(list){const bal={};let b=0;T.filter(x=>!x.deleted).forEach(x=>{b+=(x.type=='income'?1:-1)*Math.round(x.amount*100);bal[x.id]=b/100});
 return list.slice().reverse().map(x=>`<button class="card row" style="text-align:left" data-id="${x.id}"><span>${esc(icon(x.category))}</span><span class="grow">${esc(x.description||x.category)}<br><small>${who(x.user_id)}, ${new Date(x.date).toLocaleString()}</small></span><span style="text-align:right;color:var(--${x.type=='income'?'g':'r'})">${x.type=='income'?'+':'−'}${rs(x.amount)}<br><small>Left ${rs(bal[x.id])}</small></span></button>`).join('')||'<p>No entries here yet. Add your cash or change the filters.</p>'}
function group(list,key){const g={};list.filter(x=>x.type=='expense').forEach(x=>g[key(x)]=(g[key(x)]||0)+Number(x.amount));return Object.entries(g)}
function donut(list,key){const g=group(list,key).sort((a,b)=>b[1]-a[1]),total=g.reduce((s,x)=>s+x[1],0);if(!total)return '<p>No spending in this period.</p>';let at=0;const col=i=>`hsl(${(i*67+155)%360} 62% 48%)`;
 const stops=g.map(([,v],i)=>`${col(i)} ${at}% ${at+=v/total*100}%`);return `<div class="donut" style="background:conic-gradient(${stops})"></div>`+g.map(([k,v],i)=>`<div class="row"><span style="color:${col(i)}">●</span><span class="grow">${k}</span>${rs(v)} <small>${Math.round(v/total*100)}%</small></div>`).join('')}
function bars(list,key){const g=group(list,key),max=Math.max(...g.map(x=>x[1]));return g.slice(-12).map(([k,v])=>`<small>${k}: ${rs(v)}</small><div class="bar" style="width:${v/max*100}%"></div>`).join('')||'<p>No spending yet.</p>'}
let lastPct=100;
function render(){const live=T.filter(x=>!x.deleted),bal=(Math.round(sum(live,'income')*100)-Math.round(sum(live,'expense')*100))/100,list=filtered(),today=day(Date.now());
 const last=live.map(x=>x.type).lastIndexOf('income'),spent=sum(live.slice(last+1),'expense'),total=bal+spent,pct=total>0?Math.max(0,bal/total*100):0;
 const sel=(k,o)=>`<select data-f="${k}">${opt(o,F[k])}</select>`;
 const period=sel('period',periods)+(F.period=='custom'?`<div class="row"><input type="date" data-f="from" value="${F.from}"><input type="date" data-f="to" value="${F.to}"></div>`:'');
 let h=`<h1>${esc(W.name)}</h1>`;
 if(tab=='Home')h+=`<div class="card"><div class="ring" style="--p:${lastPct}"><div><small>Cash left</small><b>${rs(bal)}</b><small>of ${rs(total)}</small></div></div><p style="text-align:center"><small>Since the last top-up: ${rs(spent)} spent</small></p><div class="row"><button class="p" data-add="income">+ Add Money</button><button class="red" data-add="expense">− Spend Money</button></div></div><div class="card">${[['Total added',sum(live,'income')],['Total spent',sum(live,'expense')],['Spent today',sum(live.filter(x=>day(x.date)==today),'expense')],['Spent this month',sum(live.filter(x=>day(x.date).slice(0,7)==today.slice(0,7)),'expense')]].map(([k,v])=>`<div class="row"><span class="grow">${k}</span><b>${rs(v)}</b></div>`).join('')}</div><h2>Where it went</h2><div class="card">${period}${donut(list,x=>esc(x.category))}</div><h2>Recent</h2>${rows(live.slice(-5))}`;
 if(tab=='Transactions')h+=`<input data-f="q" placeholder="Search, then press Enter" value="${esc(F.q)}">${period}<div class="row">${sel('type',[['','All types'],['income','Added'],['expense','Spent']])}${sel('user',[['','Everyone'],...M.map(m=>[m.user_id,m.name])])}</div>${sel('cat',[['','All categories'],...cats().map(c=>[c[0],c[0]])])}${rows(list)}<h2>Change history</h2>${A.slice().reverse().map(a=>`<p><small>${new Date(a.at).toLocaleString()}: ${who(a.user_id)} ${a.action} ${esc(a.old.category)} ${rs(a.old.amount)}${a.action=='edited'?' → '+esc(a.new.category)+' '+rs(a.new.amount):''}</small></p>`).join('')||'<small>No edits or deletions.</small>'}`;
 if(tab=='Reports')h+=`${period}<div class="card">Added ${rs(sum(list,'income'))}<br>Spent ${rs(sum(list,'expense'))}</div>`+[['By category',donut(list,x=>esc(x.category))],['By person',donut(list,x=>who(x.user_id))],['Daily',bars(list,x=>day(x.date))],['Weekly (from Sunday)',bars(list,x=>{const d=new Date(x.date);d.setDate(d.getDate()-d.getDay());return day(d)})],['Monthly (all records)',bars(live,x=>day(x.date).slice(0,7))]].map(([t,b])=>`<h2>${t}</h2><div class="card">${b}</div>`).join('');
 if(tab=='Settings')h+=`<div class="card">${M.map(m=>`<div class="row"><span class="grow">${esc(m.name)}${m.user_id==me.id?' (you)':''}</span>${W.owner==me.id&&m.user_id!=me.id?`<button data-rm="${m.user_id}" style="width:auto">Remove</button>`:''}</div>`).join('')}<small>${esc(me.email)}. Currency: NPR (Rs.)</small>${W.owner==me.id?'<button class="p" id="inv">Create invite code</button><input id="code" readonly hidden>':''}</div><div class="card"><input id="cn" placeholder="New category name"><input id="ci" placeholder="Emoji" value="🏷️"><button id="ac">Add category</button></div><button id="dk">Light / dark mode</button><button id="nt">Enable spending alerts</button><button id="csv">Export CSV</button><button id="out">Log out</button>`;
 $('#app').innerHTML=h;$('#nav').hidden=false;
 $('#nav').innerHTML=['Home','Transactions','Reports','Settings'].map(t=>`<button class="${t==tab?'on':''}" data-tab="${t}">${t}</button>`).join('');
 const ring=$('.ring');if(ring){ring.offsetWidth;ring.style.setProperty('--p',lastPct=pct)}}
function form(type,x){const id=x?.id||crypto.randomUUID(),d=new Date(x?.date||Date.now()),local=new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16),inc=type=='income';
 $('#dlg').innerHTML=`<form><h2>${x?'Edit entry':inc?'Add money':'Spend money'}</h2><input name="amt" type="number" min="0.01" step="0.01" max="9999999999" placeholder="Amount in NPR" value="${x?.amount||''}" required><select name="cat">${opt(cats().map(c=>[c[0],c[1]+' '+c[0]]),x?.category||(inc?'Cash added':'Food and drinks'))}</select><input name="descr" placeholder="${inc?'Source of money':'Where was it spent?'}" value="${esc(x?.description)}" required><input name="nt" placeholder="Note (optional)" value="${esc(x?.note)}"><input name="d" type="datetime-local" value="${local}" required><small>${inc?'Added':'Spent'} by ${who(x?.user_id||me.id)}</small><button class="p">${inc?'Save':'Save expense'}</button>${x?'<button class="red" type="button" id="del">Delete</button>':''}<button type="button" id="no">Cancel</button></form>`;
 $('#dlg').showModal();$('#no').onclick=()=>$('#dlg').close();
 const send=async(v,del)=>{if(await call('save_tx',{w:W.id,tid:id,ty:type,...v,del})){$('#dlg').close();say(del?'Entry deleted':inc?'Money saved':'Expense saved')}};
 $('#dlg form').onsubmit=async e=>{e.preventDefault();const b=e.submitter;if(b)b.disabled=true;const v=Object.fromEntries(new FormData(e.target));v.d=new Date(v.d).toISOString();await send(v,false);if(b)b.disabled=false};
 if(x)$('#del').onclick=()=>confirm('Delete this entry?')&&send({amt:x.amount,cat:x.category,descr:x.description,nt:x.note,d:x.date},true)}
document.addEventListener('change',e=>{const k=e.target.dataset.f;if(k){F[k]=e.target.value;render()}});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.tab){tab=d.tab;render()}if(d.add)form(d.add);if(d.id){const x=T.find(t=>t.id==d.id);form(x.type,x)}
 if(d.rm&&confirm('Remove this member?'))call('remove_member',{w:W.id,u:d.rm});
 if(b.id=='inv'){const c=await call('make_invite',{w:W.id});if(c){$('#code').value=c;$('#code').hidden=false}}
 if(b.id=='ac'&&$('#cn').value.trim())call('add_category',{w:W.id,n:$('#cn').value.trim(),i:$('#ci').value});
 if(b.id=='dk')localStorage.dark=document.documentElement.classList.toggle('dark')?1:'';
 if(b.id=='nt')say(window.Notification?await Notification.requestPermission():'Not supported on this device');
 if(b.id=='out')logout();
 if(b.id=='csv'){const q=s=>'"'+String(s).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"',a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff'+[['Date','Type','Amount','Category','Description','Note','Person'],...T.filter(x=>!x.deleted).map(x=>[new Date(x.date).toLocaleString(),x.type,x.amount,x.category,x.description,x.note,M.find(m=>m.user_id==x.user_id)?.name||''])].map(r=>r.map(q)).join('\n')],{type:'text/csv'}));a.download='my-wallet.csv';a.click()}});
if(localStorage.dark)document.documentElement.classList.add('dark');
addEventListener('online',load);addEventListener('offline',()=>say('You are offline'));addEventListener('visibilitychange',()=>!document.hidden&&me&&load());
navigator.serviceWorker?.register('sw.js');load();
