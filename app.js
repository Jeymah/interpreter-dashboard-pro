(() => {
  const $=s=>document.querySelector(s), money=n=>new Intl.NumberFormat('fr-FR').format(Number(n||0))+' FCFA', today=()=>new Date().toISOString().slice(0,10), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const cfg=window.APP_CONFIG||{};let sb=null,user=null,workspaceId=null,currentPage='dashboard',cache={clients:[],missions:[],invoices:[],payments:[],expenses:[],partners:[],mission_partners:[],partner_payments:[]},deferredPrompt=null;
  const tables={clients:'clients',missions:'missions',invoices:'invoices',payments:'payments',expenses:'expenses',partners:'interpreter_partners',mission_partners:'mission_partners',partner_payments:'partner_payments'};
  const labels={dashboard:'Tableau de bord',missions:'Missions',clients:'Clients',invoices:'Factures',payments:'Paiements',expenses:'Dépenses',calendar:'Calendrier des missions',reports:'Statistiques',binomes:'Gestion des binômes'};
  // Internationalisation de l'interface : choix mémorisé localement, sans toucher aux données métier.
  let language=localStorage.getItem('idp-language')==='en'?'en':'fr';
  const translations={
    'Tableau de bord':'Dashboard','Accueil':'Home','Espace de gestion':'MANAGEMENT SPACE','Missions':'Assignments','Clients':'Clients','Factures':'Invoices','Paiements':'Payments','Dépenses':'Expenses','Calendrier':'Calendar','Calendrier des missions':'Assignment calendar','Binômes':'Interpreting partners','Gestion des binômes':'Partner management','Statistiques':'Reports','Plus':'More','Autres rubriques':'Other sections','Déconnexion':'Log out','Connexion en cours…':'Connecting…','Synchronisation…':'Synchronizing…','Synchronisé':'Synchronized','Rechercher un client, événement, date, facture…':'Search a client, event, date, invoice…','Recherche globale':'Global search','Effacer la recherche':'Clear search','Installer l’application':'Install app','Français ↔ Anglais':'French ↔ English',
    'Missions enregistrées':'Recorded assignments','Toutes périodes':'All periods','Votre portefeuille':'Your portfolio','Recettes encaissées':'Payments received','Paiements enregistrés':'Recorded payments','Solde recettes - dépenses':'Income - expenses balance','Factures en attente':'Unpaid invoices','Prochaines missions':'Upcoming assignments','Aucune mission à venir':'No upcoming assignments','Aucun enregistrement pour le moment.':'No records yet.','Ajouter':'Add','Nouvelle mission':'New assignment','Nouveau client':'New client','Nouvelle facture':'New invoice','Nouveau paiement':'New payment','Nouvelle dépense':'New expense','Modifier':'Edit','Supprimer':'Delete','Enregistrer':'Save','Annuler':'Cancel','Actions':'Actions','Nom':'Name','Prénom':'First name','Téléphone':'Phone','E-mail':'Email','Adresse':'Address','Société':'Company','Date':'Date','Montant':'Amount','Statut':'Status','Mode':'Method','Référence':'Reference','Description':'Description','Notes':'Notes','Langues':'Languages','Spécialités':'Specialties','Affectations aux missions':'Assignment allocation','Historique des règlements':'Payment history','Affecter un binôme':'Assign a partner','Binômes enregistrés':'Registered partners','Affectations':'Assignments','Jours calendaires':'Calendar days','Solde net à régler':'Net balance due','Répertoire des collaborateurs':'Partner directory','Toutes périodes':'All periods','Aucun résultat':'No results','Rechercher':'Search','Fermer':'Close','Payer':'Pay','Enregistrer la mission':'Save assignment','Enregistrer le client':'Save client','Enregistrer la facture':'Save invoice','Enregistrer le paiement':'Save payment','Enregistrer la dépense':'Save expense','Date de début':'Start date','Date de fin':'End date','Lieu':'Location','Client':'Client','Mission':'Assignment','Facture':'Invoice','Type':'Type','Honoraires':'Fees','Commission':'Commission','Rétrocession':'Rebate','Aucune':'None','Pourcentage des honoraires':'Percentage of fees','Montant fixe':'Fixed amount','Vérifiez les dates de début et de fin.':'Please check the start and end dates.','Affectation enregistrée.':'Assignment saved.','Fiche binôme enregistrée.':'Partner profile saved.','Enregistrement impossible : ':'Unable to save: ','Affectation impossible : ':'Unable to assign: ','Supprimer':'Delete','Aucun paiement':'No payment','Payé':'Paid','En attente':'Pending','Annulé':'Cancelled','Terminé':'Completed','Brouillon':'Draft','En cours':'In progress','Événement':'Event','Interprète':'Interpreter','Interprétation':'Interpreting','Traduction':'Translation','Anglais':'English','Français':'French','Du':'From','Au':'To','Calendrier':'Calendar','Janvier':'January','Février':'February','Mars':'March','Avril':'April','Mai':'May','Juin':'June','Juillet':'July','Août':'August','Septembre':'September','Octobre':'October','Novembre':'November','Décembre':'December','Lundi':'Monday','Mardi':'Tuesday','Mercredi':'Wednesday','Jeudi':'Thursday','Vendredi':'Friday','Samedi':'Saturday','Dimanche':'Sunday'
  };
  const originalTextNodes=new WeakMap();
  function applyLanguage(root=document){
    const en=language==='en'; document.documentElement.lang=language;
    document.querySelectorAll('.language-btn').forEach(b=>{const active=b.dataset.lang===language;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    for(const node of nodes){const parent=node.parentElement;if(!parent||['SCRIPT','STYLE','INPUT','TEXTAREA'].includes(parent.tagName)||parent.closest('.language-switch'))continue;if(!originalTextNodes.has(node))originalTextNodes.set(node,node.nodeValue);const raw=originalTextNodes.get(node);if(!en){node.nodeValue=raw;continue}const trim=raw.trim();if(!trim)continue;const translated=translations[trim];if(translated&&translated!==trim)node.nodeValue=raw.replace(trim,translated)}
    root.querySelectorAll?.('input[placeholder],input[aria-label],button[aria-label]').forEach(el=>{const attr=el.hasAttribute('placeholder')?'placeholder':'aria-label';const v=el.getAttribute(attr);if(translations[v])el.setAttribute(attr,translations[v])});
  }
  function setLanguage(next){language=next==='en'?'en':'fr';localStorage.setItem('idp-language',language);applyLanguage();if(workspaceId)render();}
  function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2800)}
  function setSync(s){$('#syncState').textContent=s}
  function showAuth(){ $('#authScreen').classList.remove('hidden');$('#appScreen').classList.add('hidden') }
  function showApp(){ $('#authScreen').classList.add('hidden');$('#appScreen').classList.remove('hidden');applyLanguage() }
  async function loadWorkspace(){
    const {data,error}=await sb.from('workspace_members').select('workspace_id,role').eq('user_id',user.id).limit(1).maybeSingle();
    if(error)throw error;if(data){workspaceId=data.workspace_id;return}
    const {data:created,error:createError}=await sb.rpc('create_workspace',{p_name:'Mon espace professionnel'});if(createError)throw createError;
    if(typeof created==='string')workspaceId=created;else if(created?.workspace_id)workspaceId=created.workspace_id;else if(created?.id)workspaceId=created.id;
    if(!workspaceId){const {data:again,error:againError}=await sb.from('workspace_members').select('workspace_id').eq('user_id',user.id).limit(1).single();if(againError)throw againError;workspaceId=again.workspace_id}
  }
  async function refreshAll(){setSync('● Synchronisation…');for(const key of Object.keys(tables)){const {data,error}=await sb.from(tables[key]).select('*').eq('workspace_id',workspaceId).order(key==='missions'?'start_date':'created_at',{ascending:false}).limit(500);if(error)throw error;cache[key]=data||[]}setSync('● Synchronisé');render()}
  function subscribe(){Object.values(tables).forEach(table=>sb.channel('rt-'+table).on('postgres_changes',{event:'*',schema:'public',table,filter:'workspace_id=eq.'+workspaceId},()=>refreshAll().catch(console.error)).subscribe())}
  async function login(e){e.preventDefault();$('#authMessage').textContent='Connexion…';const email=$('#email').value.trim(),password=$('#password').value;const {data,error}=await sb.auth.signInWithPassword({email,password});if(error){$('#authMessage').textContent=error.message;return}user=data.user;try{await loadWorkspace();showApp();await refreshAll();subscribe()}catch(err){$('#authMessage').textContent='Erreur de configuration de l’espace : '+err.message;await sb.auth.signOut()}}
  function nav(){
    if(!Object.prototype.hasOwnProperty.call(labels,currentPage))currentPage='dashboard';
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===currentPage));
    document.querySelectorAll('.mobile-nav-item[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===currentPage));
    const more=['payments','expenses','calendar','binomes','reports'].includes(currentPage);
    $('#mobileMoreBtn')?.classList.toggle('active',more);
    $('#pageTitle').textContent=labels[currentPage];render();applyLanguage();
    $('#mobileMoreBackdrop')?.classList.add('hidden');$('#mobileMoreBtn')?.setAttribute('aria-expanded','false');
  }
  function stat(label,value,note){return `<div class="stat-card"><div class="label">${label}</div><strong>${value}</strong><small>${note||''}</small></div>`}
  function table(headers,rows){const rowsHtml=Array.isArray(rows)?rows.join(''):(rows||'');const mobileRows=rowsHtml.replace(/<tr>([\s\S]*?)<\/tr>/g,(row,body)=>{let i=0;const labelled=body.replace(/<td(\s|>)/g,(match,after)=>{const label=headers[i++]||'';return `<td data-label="${String(label).replace(/&/g,'&amp;').replace(/\"/g,'&quot;')}"${after}`});return `<tr>${labelled}</tr>`});return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${mobileRows||'<tr><td colspan="8" class="empty">Aucun enregistrement pour le moment.</td></tr>'}</tbody></table></div>`}
  function actionButtons(type,id){return `<div class="actions"><button class="secondary" data-edit="${type}" data-id="${id}">Modifier</button><button class="danger" data-delete="${type}" data-id="${id}">Supprimer</button></div>`}
  function dashboard(){const revenue=cache.payments.reduce((a,x)=>a+Number(x.amount||0),0),expenses=cache.expenses.reduce((a,x)=>a+Number(x.amount||0),0),pending=cache.invoices.filter(x=>x.status!=='paid').reduce((a,x)=>a+Number(x.amount||0),0),upcoming=cache.missions.filter(x=>x.end_date>=today()&&x.status!=='cancelled').sort((a,b)=>a.start_date.localeCompare(b.start_date)).slice(0,5);return `<div class="stats-grid">${stat('Missions enregistrées',cache.missions.length,'Toutes périodes')}${stat('Clients',cache.clients.length,'Votre portefeuille')}${stat('Recettes encaissées',money(revenue),'Paiements enregistrés')}${stat('Solde recettes - dépenses',money(revenue-expenses),'Hors factures impayées')}</div><div class="two-col"><div class="panel"><h3>Prochaines missions</h3>${table(['Mission','Début','Fin','Montant'],upcoming.map(m=>`<tr><td>${esc(m.title)}</td><td>${esc(m.start_date)}</td><td>${esc(m.end_date)}</td><td>${money(m.total_amount)}</td></tr>`).join(''))}</div><div class="panel"><h3>Situation financière</h3>${[['Recettes encaissées',revenue],['Dépenses',expenses],['Factures à recouvrer',pending]].map(([l,v])=>`<div class="bar-row"><span>${l}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100,(v/Math.max(revenue,expenses,pending,1))*100)}%"></div></div><b>${money(v)}</b></div>`).join('')}<p class="muted">Les montants sont calculés à partir des paiements et dépenses saisis.</p></div></div><div class="notice">Enregistrement automatique après chaque validation. Les données sont stockées dans votre espace Supabase et synchronisées entre vos appareils connectés.</div>`}
  const configs={clients:{title:'Nouveau client',fields:[['name','Nom du client','text',true],['email','Adresse e-mail','email'],['phone','Téléphone','text'],['organization','Organisation','text'],['address','Adresse','text']]},missions:{title:'Nouvelle mission',fields:[['title','Intitulé de la mission','text',true],['client_id','Client','client',true],['start_date','Date de début','date',true],['end_date','Date de fin','date',true],['daily_rate','Tarif journalier (FCFA)','number',true],['language_pair','Combinaison linguistique','text'],['location','Lieu','text'],['status','Statut','status'],['notes','Notes','textarea']]},invoices:{title:'Nouvelle facture',fields:[['invoice_number','Numéro de facture','text',true],['client_id','Client','client',true],['mission_id','Mission','mission'],['issue_date','Date d’émission','date',true],['due_date','Date d’échéance','date'],['amount','Montant (FCFA)','number',true],['status','Statut','invoiceStatus'],['notes','Notes','textarea']]},payments:{title:'Nouveau paiement',fields:[['invoice_id','Facture','invoice'],['client_id','Client','client'],['payment_date','Date du paiement','date',true],['amount','Montant reçu (FCFA)','number',true],['method','Mode de paiement','text'],['reference','Référence','text'],['notes','Notes','textarea']]},expenses:{title:'Nouvelle dépense',fields:[['label','Libellé','text',true],['expense_date','Date','date',true],['category','Catégorie','text'],['amount','Montant (FCFA)','number',true],['notes','Notes','textarea']]}};
  function options(type,selected){const list=type==='client'?cache.clients:type==='mission'?cache.missions:type==='invoice'?cache.invoices:[];return `<option value="">— Sélectionner —</option>`+list.map(x=>`<option value="${x.id}" ${x.id===selected?'selected':''}>${esc(x.name||x.title||x.invoice_number)}</option>`).join('')}
  function fieldHtml(f,val){const [key,label,type,required]=f;let html='';if(type==='client'||type==='mission'||type==='invoice')html=`<select name="${key}" ${required?'required':''}>${options(type,val)}</select>`;else if(type==='status'||type==='invoiceStatus'){const opts=type==='status'?['planned','confirmed','completed','cancelled']:['draft','sent','paid','overdue'];html=`<select name="${key}">${opts.map(o=>`<option value="${o}" ${val===o?'selected':''}>${o}</option>`).join('')}</select>`}else if(type==='textarea')html=`<textarea name="${key}">${esc(val||'')}</textarea>`;else html=`<input name="${key}" type="${type}" value="${esc(val??(key==='language_pair'?'Français ↔ Anglais':key.includes('date')?'': ''))}" ${required?'required':''} ${type==='number'?'min="0" step="1"':''}>`;return `<label class="field ${type==='textarea'?'full-field':''}">${label}${html}</label>`}
  function openModal(type,id){const conf=configs[type],old=id?cache[type].find(x=>x.id===id):{};$('#modalRoot').innerHTML=`<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h3>${id?'Modifier':'Ajouter'} — ${conf.title}</h3><button class="close" type="button" data-close>✕</button></div><form id="recordForm"><div class="form-grid">${conf.fields.map(f=>fieldHtml(f,old?.[f[0]])).join('')}</div><div class="modal-actions"><button class="secondary" type="button" data-close>Annuler</button><button class="primary" type="submit">Enregistrer</button></div></form></div></div>`;$('#recordForm').onsubmit=e=>saveRecord(e,type,id);$('#modalRoot').querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$('#modalRoot').innerHTML='');$('#modalRoot').querySelector('.modal-backdrop').onclick=e=>{if(e.target.classList.contains('modal-backdrop'))$('#modalRoot').innerHTML=''} }
  async function saveRecord(e,type,id){e.preventDefault();const fd=new FormData(e.target),payload=Object.fromEntries(fd.entries());payload.workspace_id=workspaceId;if(type==='missions'){const a=new Date(payload.start_date+'T00:00:00Z'),b=new Date(payload.end_date+'T00:00:00Z');const days=Math.floor((b-a)/86400000)+1;if(days<1){toast('La date de fin doit être postérieure ou égale à la date de début.');return}payload.billable_days=days;payload.total_amount=days*Number(payload.daily_rate);payload.language_pair=payload.language_pair||'Français ↔ Anglais'}if(type==='payments'&&!payload.invoice_id)delete payload.invoice_id;if(type==='payments'&&!payload.client_id)delete payload.client_id;Object.keys(payload).forEach(k=>{if(payload[k]==='')payload[k]=null});const query=id?sb.from(tables[type]).update(payload).eq('id',id).eq('workspace_id',workspaceId):sb.from(tables[type]).insert(payload);const {error}=await query;if(error){toast('Enregistrement impossible : '+error.message);return}$('#modalRoot').innerHTML='';toast('Enregistrement effectué.');await refreshAll()}
  async function removeRecord(type,id){if(!confirm('Confirmer la suppression de cet enregistrement ?'))return;const {error}=await sb.from(tables[type]).delete().eq('id',id).eq('workspace_id',workspaceId);if(error){toast('Suppression impossible : '+error.message);return}toast('Enregistrement supprimé.');await refreshAll()}
  function crudPage(type){const conf=configs[type],data=cache[type];let headers=[],rows=[];if(type==='clients'){headers=['Client','E-mail','Téléphone','Organisation','Actions'];rows=data.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.email||'—')}</td><td>${esc(x.phone||'—')}</td><td>${esc(x.organization||'—')}</td><td>${actionButtons(type,x.id)}</td></tr>`)}if(type==='missions'){headers=['Mission','Client','Période','Jours','Tarif / jour','Total','Statut','Actions'];rows=data.map(x=>`<tr><td>${esc(x.title)}</td><td>${esc(cache.clients.find(c=>c.id===x.client_id)?.name||'—')}</td><td>${esc(x.start_date)} au ${esc(x.end_date)}</td><td>${x.billable_days||'—'}</td><td>${money(x.daily_rate)}</td><td><b>${money(x.total_amount)}</b></td><td><span class="pill ${esc(x.status)}">${esc(x.status||'planned')}</span></td><td>${actionButtons(type,x.id)}</td></tr>`)}if(type==='invoices'){headers=['N° facture','Client','Émission','Échéance','Montant','Statut','Actions'];rows=data.map(x=>`<tr><td>${esc(x.invoice_number)}</td><td>${esc(cache.clients.find(c=>c.id===x.client_id)?.name||'—')}</td><td>${esc(x.issue_date)}</td><td>${esc(x.due_date||'—')}</td><td>${money(x.amount)}</td><td><span class="pill ${esc(x.status)}">${esc(x.status)}</span></td><td>${actionButtons(type,x.id)}</td></tr>`)}if(type==='payments'){headers=['Date','Client','Facture','Mode','Référence','Montant','Actions'];rows=data.map(x=>`<tr><td>${esc(x.payment_date)}</td><td>${esc(cache.clients.find(c=>c.id===x.client_id)?.name||'—')}</td><td>${esc(cache.invoices.find(i=>i.id===x.invoice_id)?.invoice_number||'—')}</td><td>${esc(x.method||'—')}</td><td>${esc(x.reference||'—')}</td><td>${money(x.amount)}</td><td>${actionButtons(type,x.id)}</td></tr>`)}if(type==='expenses'){headers=['Date','Libellé','Catégorie','Montant','Notes','Actions'];rows=data.map(x=>`<tr><td>${esc(x.expense_date)}</td><td>${esc(x.label)}</td><td>${esc(x.category||'—')}</td><td>${money(x.amount)}</td><td>${esc(x.notes||'—')}</td><td>${actionButtons(type,x.id)}</td></tr>`)}return `<div class="page-head"><h3>${data.length} enregistrement(s)</h3><button class="primary" data-add="${type}">＋ ${conf.title}</button></div>${table(headers,rows)}`}
  function calendar(){const now=new Date(),year=now.getFullYear(),month=now.getMonth(),first=new Date(year,month,1),offset=(first.getDay()+6)%7,days=new Date(year,month+1,0).getDate(),names=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];let cells=names.map(n=>`<div class="calendar-day" style="min-height:auto;background:#edf3f6"><b>${n}</b></div>`).join('');for(let i=0;i<offset;i++)cells+='<div></div>';for(let d=1;d<=days;d++){const date=`${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`,events=cache.missions.filter(m=>m.start_date<=date&&m.end_date>=date);cells+=`<div class="calendar-day ${date===today()?'today':''}"><b>${d}</b>${events.map(m=>`<div class="calendar-event" title="${esc(m.title)}">${esc(m.title)}</div>`).join('')}</div>`}return `<div class="panel"><h3>${now.toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}</h3><div class="calendar-grid">${cells}</div></div>`}
  function reports(){const rev=cache.payments.reduce((s,x)=>s+Number(x.amount||0),0),exp=cache.expenses.reduce((s,x)=>s+Number(x.amount||0),0),max=Math.max(rev,exp,1);return `<div class="stats-grid">${stat('Recettes encaissées',money(rev),'Total des paiements')}${stat('Dépenses',money(exp),'Total des dépenses')}${stat('Résultat net',money(rev-exp),'Recettes moins dépenses')}${stat('Jours facturés',cache.missions.reduce((s,x)=>s+Number(x.billable_days||0),0),'Toutes les missions')}</div><div class="panel"><h3>Comparatif financier</h3>${[['Recettes',rev],['Dépenses',exp]].map(([l,v])=>`<div class="bar-row"><span>${l}</span><div class="bar-track"><div class="bar-fill" style="width:${v/max*100}%"></div></div><b>${money(v)}</b></div>`).join('')}</div><div class="panel"><h3>Activité</h3><p>${cache.missions.length} missions, ${cache.clients.length} clients, ${cache.invoices.length} factures et ${cache.payments.length} paiements enregistrés.</p></div>`}
  function render(){
    if(!workspaceId)return;
    let html;
    if(currentPage==='dashboard')html=dashboard();
    else if(['clients','missions','invoices','payments','expenses'].includes(currentPage))html=crudPage(currentPage);
    else if(currentPage==='calendar')html=calendar();
    else if(currentPage==='binomes')html=binomesPage();
    else if(currentPage==='reports')html=reports();
    else {currentPage='dashboard';html=dashboard();}
    $('#pageContent').innerHTML=html;
    applyLanguage($('#pageContent'));
    if(currentPage==='binomes')wireBinomes();
    $('#pageContent').querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>openModal(b.dataset.add));
    $('#pageContent').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openModal(b.dataset.edit,b.dataset.id));
    $('#pageContent').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>removeRecord(b.dataset.delete,b.dataset.id));
  }


  // Module Binômes — V1
  const fmtDate = d => d ? new Date(d+'T00:00:00Z').toLocaleDateString('fr-FR',{timeZone:'UTC'}) : '—';
  const calcDays = (a,b) => {
    if(!a||!b) return 0;
    const x=Date.parse(a+'T00:00:00Z'), y=Date.parse(b+'T00:00:00Z');
    return Number.isFinite(x)&&Number.isFinite(y)&&y>=x ? Math.floor((y-x)/86400000)+1 : 0;
  };
  const partnerName = id => cache.partners.find(x=>x.id===id)?.name||'—';
  const missionName = id => cache.missions.find(x=>x.id===id)?.title||'—';
  const assignedPaid = id => cache.partner_payments.filter(p=>p.mission_partner_id===id).reduce((s,p)=>s+Number(p.amount||0),0);
  const assignmentAmounts = a => {
    const fee=Number(a.fee_total||0), com=Number(a.commission_amount||0), ret=Number(a.retrocession_amount||0), paid=assignedPaid(a.id);
    return {fee,com,ret,paid,balance:fee+com+ret-paid};
  };
  function binomesPage(){
    const due=cache.mission_partners.reduce((s,a)=>s+assignmentAmounts(a).balance,0);
    const days=cache.mission_partners.reduce((s,a)=>s+Number(a.calendar_days||0),0);
    const rows=cache.mission_partners.map(a=>{
      const v=assignmentAmounts(a);
      return `<tr><td><b>${esc(partnerName(a.partner_id))}</b></td><td>${esc(missionName(a.mission_id))}</td><td>${fmtDate(a.start_date)} → ${fmtDate(a.end_date)}</td><td><b>${Number(a.calendar_days||0)} j</b></td><td>${money(a.daily_rate)}</td><td>${money(v.fee)}</td><td>${money(v.com)}</td><td>${money(v.ret)}</td><td>${money(v.paid)}</td><td><b>${money(v.balance)}</b></td><td><div class="actions"><button class="secondary" data-partner-edit-assignment="${a.id}">Modifier</button><button class="secondary" data-partner-pay="${a.id}">Payer</button><button class="danger" data-partner-delete-assignment="${a.id}">Supprimer</button></div></td></tr>`;
    }).join('');
    const people=cache.partners.map(p=>`<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.phone||'—')}</td><td>${esc(p.email||'—')}</td><td>${esc(p.languages||'—')}</td><td>${esc(p.specialties||'—')}</td><td><button class="secondary" data-partner-statement="${p.id}">Relevé</button> <button class="secondary" data-partner-edit="${p.id}">Modifier</button> <button class="danger" data-partner-delete="${p.id}">Supprimer</button></td></tr>`).join('');
    const payments=cache.partner_payments.slice().sort((a,b)=>String(b.payment_date).localeCompare(String(a.payment_date))).map(p=>`<tr><td>${fmtDate(p.payment_date)}</td><td>${esc(partnerName(p.partner_id))}</td><td>${esc(missionName(p.mission_id))}</td><td>${money(p.amount)}</td><td>${esc(p.method||'—')}</td><td>${esc(p.reference||'—')}</td><td><button class="danger" data-partner-delete-payment="${p.id}">Supprimer</button></td></tr>`).join('');
    return `<div class="stats-grid">${stat('Binômes enregistrés',cache.partners.length,'Répertoire des collaborateurs')}${stat('Affectations',cache.mission_partners.length,'Collaborations enregistrées')}${stat('Jours calendaires',days,'Somme des jours affectés')}${stat('Solde net à régler',money(due),'Honoraires + commissions + rétrocessions − paiements')}</div>
      <div class="page-head"><h3>Répertoire des binômes</h3><button class="primary" id="addPartner">＋ Ajouter un binôme</button></div>
      ${table(['Nom','Téléphone','E-mail','Langues','Spécialités','Actions'],people)}
      <div class="page-head"><h3>Affectations aux missions</h3><button class="primary" id="addPartnerAssignment">＋ Affecter un binôme</button></div>
      <div class="notice">Les jours sont calculés en jours calendaires, dates de début et de fin incluses. Une correction manuelle reste possible pour chaque affectation.</div>
      ${table(['Binôme','Mission','Période','Jours','Tarif / jour','Honoraires','Commission','Rétrocession','Payé','Solde','Actions'],rows)}
      <div class="page-head"><h3>Historique des règlements</h3></div>
      ${table(['Date','Binôme','Mission','Montant','Mode','Référence','Action'],payments)}`;
  }
  function openPartnerModal(id){
    const old=id?cache.partners.find(x=>x.id===id)||{}:{};
    $('#modalRoot').innerHTML=`<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h3>${id?'Modifier':'Ajouter'} un binôme</h3><button class="close" type="button" data-close>✕</button></div><form id="partnerForm"><div class="form-grid">
      <label class="field">Nom et prénoms<input name="name" required value="${esc(old.name||'')}"></label>
      <label class="field">Téléphone<input name="phone" value="${esc(old.phone||'')}"></label>
      <label class="field">Adresse e-mail<input name="email" type="email" value="${esc(old.email||'')}"></label>
      <label class="field">Langues de travail<input name="languages" placeholder="Français, anglais…" value="${esc(old.languages||'')}"></label>
      <label class="field full-field">Spécialités<input name="specialties" placeholder="Simultanée, consécutive…" value="${esc(old.specialties||'')}"></label>
      <label class="field full-field">Notes<textarea name="notes">${esc(old.notes||'')}</textarea></label>
      </div><div class="modal-actions"><button class="secondary" type="button" data-close>Annuler</button><button class="primary" type="submit">Enregistrer</button></div></form></div></div>`;
    bindModalClose();$('#partnerForm').onsubmit=async e=>{e.preventDefault();const payload=Object.fromEntries(new FormData(e.target));payload.workspace_id=workspaceId;const q=id?sb.from('interpreter_partners').update(payload).eq('id',id).eq('workspace_id',workspaceId):sb.from('interpreter_partners').insert(payload);const {error}=await q;if(error){toast('Enregistrement impossible : '+error.message);return}$('#modalRoot').innerHTML='';toast('Fiche binôme enregistrée.');await refreshAll()};
  }
  function openAssignmentModal(id){
    const old=id?cache.mission_partners.find(x=>x.id===id)||{}:{};
    const partnerOpts=cache.partners.map(p=>`<option value="${p.id}" ${old.partner_id===p.id?'selected':''}>${esc(p.name)}</option>`).join('');
    const missionOpts=cache.missions.map(m=>`<option value="${m.id}" ${old.mission_id===m.id?'selected':''}>${esc(m.title)} (${fmtDate(m.start_date)})</option>`).join('');
    $('#modalRoot').innerHTML=`<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h3>${id?'Modifier':'Nouvelle'} affectation</h3><button class="close" type="button" data-close>✕</button></div><form id="assignmentForm"><div class="form-grid">
      <label class="field">Binôme<select name="partner_id" required><option value="">— Choisir —</option>${partnerOpts}</select></label>
      <label class="field">Mission<select name="mission_id" required><option value="">— Choisir —</option>${missionOpts}</select></label>
      <label class="field">Date de début<input name="start_date" type="date" required value="${esc(old.start_date||'')}"></label>
      <label class="field">Date de fin<input name="end_date" type="date" required value="${esc(old.end_date||'')}"></label>
      <label class="field">Tarif journalier (FCFA)<input name="daily_rate" type="number" min="0" step="1" required value="${esc(old.daily_rate??0)}"></label>
      <label class="field">Correction jours calendaires (facultatif)<input name="manual_days" type="number" min="0" step="1" placeholder="Laisser vide pour calcul automatique" value="${old.manual_days?esc(old.calendar_days):''}"></label>
      <label class="field">Commission<select name="commission_mode"><option value="none" ${!old.commission_mode||old.commission_mode==='none'?'selected':''}>Aucune</option><option value="percent" ${old.commission_mode==='percent'?'selected':''}>Pourcentage des honoraires</option><option value="fixed" ${old.commission_mode==='fixed'?'selected':''}>Montant fixe</option></select></label>
      <label class="field">Valeur commission<input name="commission_value" type="number" min="0" step="0.01" value="${esc(old.commission_value??0)}"></label>
      <label class="field">Rétrocession<select name="retrocession_mode"><option value="none" ${!old.retrocession_mode||old.retrocession_mode==='none'?'selected':''}>Aucune</option><option value="percent" ${old.retrocession_mode==='percent'?'selected':''}>Pourcentage des honoraires</option><option value="fixed" ${old.retrocession_mode==='fixed'?'selected':''}>Montant fixe</option></select></label>
      <label class="field">Valeur rétrocession<input name="retrocession_value" type="number" min="0" step="0.01" value="${esc(old.retrocession_value??0)}"></label>
      <label class="field full-field">Observations<textarea name="notes">${esc(old.notes||'')}</textarea></label>
      </div><p class="notice">Le nombre de jours est calculé automatiquement en jours calendaires, du début à la fin inclus. Vous pouvez saisir une correction si nécessaire.</p>
      <div class="modal-actions"><button class="secondary" type="button" data-close>Annuler</button><button class="primary" type="submit">Enregistrer l'affectation</button></div></form></div></div>`;
    bindModalClose();
    $('#assignmentForm [name="mission_id"]').addEventListener('change',e=>{
      const m=cache.missions.find(x=>x.id===e.target.value);if(!m)return;
      const start=$('#assignmentForm [name="start_date"]'),end=$('#assignmentForm [name="end_date"]');
      if(!start.value)start.value=m.start_date||'';if(!end.value)end.value=m.end_date||'';
    });
    $('#assignmentForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target),p=Object.fromEntries(fd);const computed=calcDays(p.start_date,p.end_date);if(!computed){toast('Vérifiez les dates de début et de fin.');return}
      const days=p.manual_days===''?computed:Number(p.manual_days);if(!Number.isInteger(days)||days<0){toast('Le nombre de jours corrigé est invalide.');return}
      const fee=days*Number(p.daily_rate||0),cv=Number(p.commission_value||0),rv=Number(p.retrocession_value||0);
      const commission=p.commission_mode==='percent'?fee*cv/100:p.commission_mode==='fixed'?cv:0;
      const retro=p.retrocession_mode==='percent'?fee*rv/100:p.retrocession_mode==='fixed'?rv:0;
      const payload={workspace_id:workspaceId,partner_id:p.partner_id,mission_id:p.mission_id,start_date:p.start_date,end_date:p.end_date,calendar_days:days,manual_days:p.manual_days!=='',daily_rate:Number(p.daily_rate||0),fee_total:fee,commission_mode:p.commission_mode,commission_value:cv,commission_amount:commission,retrocession_mode:p.retrocession_mode,retrocession_value:rv,retrocession_amount:retro,notes:p.notes||null};
      const q=id?sb.from('mission_partners').update(payload).eq('id',id).eq('workspace_id',workspaceId):sb.from('mission_partners').insert(payload);const {error}=await q;if(error){toast('Affectation impossible : '+error.message);return}$('#modalRoot').innerHTML='';toast('Affectation enregistrée.');await refreshAll();
    };
  }
  function openPartnerPaymentModal(assignmentId){
    const a=cache.mission_partners.find(x=>x.id===assignmentId);if(!a)return;
    $('#modalRoot').innerHTML=`<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h3>Enregistrer un règlement</h3><button class="close" type="button" data-close>✕</button></div><form id="partnerPaymentForm"><div class="form-grid">
      <label class="field">Binôme<input value="${esc(partnerName(a.partner_id))}" disabled></label>
      <label class="field">Mission<input value="${esc(missionName(a.mission_id))}" disabled></label>
      <label class="field">Date du paiement<input name="payment_date" type="date" required value="${today()}"></label>
      <label class="field">Montant versé (FCFA)<input name="amount" type="number" min="1" step="1" required></label>
      <label class="field">Mode de paiement<input name="method" placeholder="Wave, Orange Money, virement…"></label>
      <label class="field">Référence<input name="reference"></label>
      <label class="field full-field">Notes<textarea name="notes"></textarea></label>
      </div><div class="modal-actions"><button class="secondary" type="button" data-close>Annuler</button><button class="primary" type="submit">Enregistrer le paiement</button></div></form></div></div>`;
    bindModalClose();$('#partnerPaymentForm').onsubmit=async e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.target));const amount=Number(p.amount);if(!(amount>0)){toast('Le montant doit être supérieur à zéro.');return}const payload={workspace_id:workspaceId,mission_partner_id:a.id,partner_id:a.partner_id,mission_id:a.mission_id,payment_date:p.payment_date,amount,method:p.method||null,reference:p.reference||null,notes:p.notes||null};const {error}=await sb.from('partner_payments').insert(payload);if(error){toast('Paiement impossible : '+error.message);return}$('#modalRoot').innerHTML='';toast('Règlement enregistré.');await refreshAll()};
  }

  function partnerStatement(partnerId){
    const p=cache.partners.find(x=>x.id===partnerId);if(!p)return;
    const assignments=cache.mission_partners.filter(a=>a.partner_id===partnerId);
    const totals=assignments.reduce((t,a)=>{const v=assignmentAmounts(a);t.days+=Number(a.calendar_days||0);t.fee+=v.fee;t.com+=v.com;t.ret+=v.ret;t.paid+=v.paid;t.balance+=v.balance;return t},{days:0,fee:0,com:0,ret:0,paid:0,balance:0});
    const rows=assignments.map(a=>{const v=assignmentAmounts(a);return `<tr><td>${esc(missionName(a.mission_id))}</td><td>${fmtDate(a.start_date)} – ${fmtDate(a.end_date)}</td><td>${a.calendar_days||0}</td><td>${money(v.fee)}</td><td>${money(v.com)}</td><td>${money(v.ret)}</td><td>${money(v.paid)}</td><td>${money(v.balance)}</td></tr>`}).join('');
    const pays=cache.partner_payments.filter(x=>x.partner_id===partnerId).sort((a,b)=>String(b.payment_date).localeCompare(String(a.payment_date)));
    $('#modalRoot').innerHTML=`<div class="modal-backdrop"><div class="modal search-detail-modal"><div class="modal-head"><div><p class="eyebrow">RELEVÉ INDIVIDUEL</p><h3>${esc(p.name)}</h3></div><button class="close" type="button" data-close>✕</button></div>
      <div class="stats-grid">${stat('Jours calendaires',totals.days,'Missions affectées')}${stat('Honoraires',money(totals.fee),'Base journalière')}${stat('Commissions + rétrocessions',money(totals.com+totals.ret),'Montants convenus')}${stat('Solde net',money(totals.balance),'Après règlements')}</div>
      <h4>Missions et rémunérations</h4>${table(['Mission','Période','Jours','Honoraires','Commission','Rétrocession','Payé','Solde'],rows)}
      <h4 style="margin-top:18px">Paiements enregistrés</h4>${table(['Date','Mission','Montant','Mode','Référence'],pays.map(x=>`<tr><td>${fmtDate(x.payment_date)}</td><td>${esc(missionName(x.mission_id))}</td><td>${money(x.amount)}</td><td>${esc(x.method||'—')}</td><td>${esc(x.reference||'—')}</td></tr>`).join(''))}
      <div class="modal-actions"><button class="secondary" type="button" id="statementCsv">Exporter Excel (CSV)</button><button class="secondary" type="button" id="statementPrint">Imprimer / PDF</button><button class="primary" type="button" data-close>Fermer</button></div></div></div>`;
    bindModalClose();
    $('#statementCsv').onclick=()=>{
      const head=['Mission','Début','Fin','Jours calendaires','Tarif journalier FCFA','Honoraires FCFA','Commission FCFA','Rétrocession FCFA','Paiements FCFA','Solde FCFA'];
      const data=assignments.map(a=>{const v=assignmentAmounts(a);return [missionName(a.mission_id),a.start_date,a.end_date,a.calendar_days,a.daily_rate,v.fee,v.com,v.ret,v.paid,v.balance]});
      const csv=[head,...data].map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');
      const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='releve-binome-'+p.name.trim().replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.csv';a.click();URL.revokeObjectURL(url);
    };
    $('#statementPrint').onclick=()=>{
      const w=window.open('','_blank');if(!w){toast('Autorisez les fenêtres contextuelles pour imprimer le relevé.');return}
      w.document.write(`<!doctype html><html lang="fr"><meta charset="utf-8"><title>Relevé - ${esc(p.name)}</title><style>body{font:14px Arial;padding:28px;color:#223}h1{color:#087b36}table{width:100%;border-collapse:collapse;margin-top:15px}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:11px}th{background:#f2f6f2}.tot{margin:18px 0;font-weight:bold}</style><h1>INTERPRETER DASHBOARD PRO</h1><h2>Relevé individuel — ${esc(p.name)}</h2><p>Téléphone : ${esc(p.phone||'—')} | E-mail : ${esc(p.email||'—')}</p><p class="tot">Jours : ${totals.days} | Honoraires : ${money(totals.fee)} | Commissions : ${money(totals.com)} | Rétrocessions : ${money(totals.ret)} | Payé : ${money(totals.paid)} | Solde : ${money(totals.balance)}</p><table><thead><tr><th>Mission</th><th>Période</th><th>Jours</th><th>Honoraires</th><th>Commission</th><th>Rétrocession</th><th>Payé</th><th>Solde</th></tr></thead><tbody>${rows}</tbody></table></html>`);
      w.document.close();w.focus();w.print();
    };
  }

  function bindModalClose(){$('#modalRoot').querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$('#modalRoot').innerHTML='');$('#modalRoot').querySelector('.modal-backdrop').onclick=e=>{if(e.target.classList.contains('modal-backdrop'))$('#modalRoot').innerHTML=''}}
  async function deletePartnerRow(table,id){if(!confirm('Confirmer la suppression ?'))return;const {error}=await sb.from(table).delete().eq('id',id).eq('workspace_id',workspaceId);if(error){toast('Suppression impossible : '+error.message);return}toast('Enregistrement supprimé.');await refreshAll()}
  function wireBinomes(){
    $('#addPartner')?.addEventListener('click',()=>openPartnerModal());
    $('#addPartnerAssignment')?.addEventListener('click',()=>{if(!cache.partners.length||!cache.missions.length){toast('Créez d’abord un binôme et une mission.');return}openAssignmentModal()});
    $('#pageContent').querySelectorAll('[data-partner-statement]').forEach(b=>b.onclick=()=>partnerStatement(b.dataset.partnerStatement));
    $('#pageContent').querySelectorAll('[data-partner-edit]').forEach(b=>b.onclick=()=>openPartnerModal(b.dataset.partnerEdit));
    $('#pageContent').querySelectorAll('[data-partner-delete]').forEach(b=>b.onclick=()=>deletePartnerRow('interpreter_partners',b.dataset.partnerDelete));
    $('#pageContent').querySelectorAll('[data-partner-edit-assignment]').forEach(b=>b.onclick=()=>openAssignmentModal(b.dataset.partnerEditAssignment));
    $('#pageContent').querySelectorAll('[data-partner-delete-assignment]').forEach(b=>b.onclick=()=>deletePartnerRow('mission_partners',b.dataset.partnerDeleteAssignment));
    $('#pageContent').querySelectorAll('[data-partner-pay]').forEach(b=>b.onclick=()=>openPartnerPaymentModal(b.dataset.partnerPay));
    $('#pageContent').querySelectorAll('[data-partner-delete-payment]').forEach(b=>b.onclick=()=>deletePartnerRow('partner_payments',b.dataset.partnerDeletePayment));
  }

  const searchTypes={clients:'Client',missions:'Mission / événement',invoices:'Facture',payments:'Paiement',expenses:'Dépense',partners:'Binôme'};
  function norm(v){return String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
  function clientName(id){return cache.clients.find(c=>c.id===id)?.name||''}
  function searchRecords(query){
    const q=norm(query).trim();if(!q)return [];
    const out=[];
    Object.entries(searchTypes).forEach(([type,label])=>{
      (cache[type]||[]).forEach(record=>{
        const client=clientName(record.client_id);
        const invoice=cache.invoices.find(i=>i.id===record.invoice_id)?.invoice_number||'';
        const searchable=[...Object.values(record),client,invoice].join(' ');
        if(norm(searchable).includes(q)){
          let title=record.name||record.title||record.invoice_number||record.label||record.reference||label;
          let detail=type==='clients'?[record.organization,record.phone,record.email].filter(Boolean).join(' • ')
            :type==='missions'?[client,record.start_date&&record.end_date?`${record.start_date} → ${record.end_date}`:record.start_date,record.location].filter(Boolean).join(' • ')
            :type==='invoices'?[client,record.issue_date,record.status].filter(Boolean).join(' • ')
            :type==='payments'?[client,record.payment_date,record.method].filter(Boolean).join(' • ')
            :[record.expense_date,record.category].filter(Boolean).join(' • ');
          out.push({type,id:record.id,label,title,detail:detail||label,record});
        }
      });
    });
    return out.slice(0,40);
  }
  function showSearchResults(query){
    const box=$('#searchResults');if(!box)return;
    const q=query.trim();if(q.length<2){box.classList.add('hidden');box.innerHTML='';return}
    const hits=searchRecords(q);
    box.innerHTML=hits.length?`<div class="search-results-heading">${hits.length} résultat(s) correspondant(s)</div>${hits.map(x=>`<button type="button" class="search-result" data-search-open="${esc(x.type)}" data-id="${esc(x.id)}"><span class="search-result-type">${esc(x.label)}</span><b>${esc(x.title)}</b><small>${esc(x.detail)}</small></button>`).join('')}`:`<div class="search-empty">Aucun résultat pour « ${esc(q)} »</div>`;
    box.classList.remove('hidden');
    box.querySelectorAll('[data-search-open]').forEach(b=>b.addEventListener('click',()=>{const type=b.dataset.searchOpen,id=b.dataset.id;box.classList.add('hidden');$('#globalSearch').blur();showSearchDetail(type,id)}));
  }
  function showSearchDetail(type,id){
    const r=(cache[type]||[]).find(x=>x.id===id);if(!r)return;
    const linked=[];
    if(type==='clients'){
      const ms=cache.missions.filter(x=>x.client_id===id),ins=cache.invoices.filter(x=>x.client_id===id),ps=cache.payments.filter(x=>x.client_id===id);
      linked.push(['Missions',ms.map(x=>`${x.title} (${x.start_date||'date non précisée'})`)],['Factures',ins.map(x=>`${x.invoice_number} — ${money(x.amount)} (${x.status||'—'})`)],['Paiements',ps.map(x=>`${x.payment_date||'—'} — ${money(x.amount)}`)]);
    }else if(type==='missions'){
      const c=cache.clients.find(x=>x.id===r.client_id);if(c)linked.push(['Client',[c.name]]);
      const ins=cache.invoices.filter(x=>x.mission_id===id);linked.push(['Factures associées',ins.map(x=>`${x.invoice_number} — ${money(x.amount)}`)]);
    }else if(type==='invoices'){
      const c=cache.clients.find(x=>x.id===r.client_id);if(c)linked.push(['Client',[c.name]]);
      const ps=cache.payments.filter(x=>x.invoice_id===id);linked.push(['Paiements associés',ps.map(x=>`${x.payment_date||'—'} — ${money(x.amount)}`)]);
    }else if(type==='payments'){
      const c=cache.clients.find(x=>x.id===r.client_id);if(c)linked.push(['Client',[c.name]]);
      const inv=cache.invoices.find(x=>x.id===r.invoice_id);if(inv)linked.push(['Facture',[inv.invoice_number]]);
    }else if(type==='partners'){
      const assignments=cache.mission_partners.filter(x=>x.partner_id===id);
      linked.push(['Missions associées',assignments.map(x=>`${cache.missions.find(m=>m.id===x.mission_id)?.title||'Mission'} — ${x.calendar_days||0} jours`)]);
    }
    const skip=new Set(['id','workspace_id','created_at','updated_at']);
    const fields=Object.entries(r).filter(([k,v])=>!skip.has(k)&&v!==null&&v!==''&&typeof v!=='object');
    const pretty=k=>({name:'Nom',email:'E-mail',phone:'Téléphone',organization:'Organisation',address:'Adresse',title:'Intitulé',start_date:'Date de début',end_date:'Date de fin',daily_rate:'Tarif journalier',total_amount:'Montant total',billable_days:'Jours facturés',location:'Lieu',status:'Statut',invoice_number:'N° facture',issue_date:'Date d’émission',due_date:'Échéance',amount:'Montant',payment_date:'Date du paiement',method:'Mode de paiement',reference:'Référence',expense_date:'Date',label:'Libellé',category:'Catégorie',notes:'Notes'}[k]||k.replaceAll('_',' '));
    $('#modalRoot').innerHTML=`<div class="modal-backdrop"><div class="modal search-detail-modal"><div class="modal-head"><div><p class="eyebrow">${esc(searchTypes[type])}</p><h3>${esc(r.name||r.title||r.invoice_number||r.label||'Détails')}</h3></div><button class="close" type="button" data-close>✕</button></div><div class="detail-grid">${fields.map(([k,v])=>`<div class="detail-field"><small>${esc(pretty(k))}</small><b>${esc(k.includes('amount')||k==='daily_rate'?money(v):v)}</b></div>`).join('')}</div>${linked.filter(x=>x[1].length).map(([heading,items])=>`<section class="linked-detail"><h4>${esc(heading)}</h4><ul>${items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`).join('')}<div class="modal-actions"><button class="secondary" type="button" data-close>Fermer</button><button class="primary" type="button" id="editSearchRecord">Modifier cette fiche</button></div></div></div>`;
    $('#modalRoot').querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$('#modalRoot').innerHTML='');
    $('#modalRoot').querySelector('.modal-backdrop').onclick=e=>{if(e.target.classList.contains('modal-backdrop'))$('#modalRoot').innerHTML=''};
    $('#editSearchRecord').onclick=()=>openModal(type,id);
  }

  async function init(){document.querySelectorAll('.language-btn').forEach(b=>b.addEventListener('click',()=>setLanguage(b.dataset.lang)));applyLanguage();if(!cfg.SUPABASE_URL||!cfg.SUPABASE_ANON_KEY||cfg.SUPABASE_URL.includes('VOTRE-NOUVEAU-PROJET')||cfg.SUPABASE_ANON_KEY.includes('VOTRE_CLE')||!window.supabase){$('#authMessage').textContent='Configuration non terminée : ajoutez l’URL et la clé publishable de votre nouveau projet Supabase dans config.js.';return}sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);$('#loginForm').addEventListener('submit',login);$('#logoutBtn').onclick=async()=>{await sb.auth.signOut();user=null;workspaceId=null;showAuth()};$('#globalSearch').addEventListener('input',e=>showSearchResults(e.target.value));
    $('#clearSearch').addEventListener('click',()=>{$('#globalSearch').value='';showSearchResults('');$('#globalSearch').focus()});
    document.addEventListener('click',e=>{if(!e.target.closest('#globalSearchWrap'))$('#searchResults')?.classList.add('hidden')});
    // Navigation Android/PWA : écouteurs attachés directement aux zones
    // de navigation (plus fiables que la délégation globale dans certaines WebView).
    const handleNavigationClick=e=>{
      const button=e.target instanceof Element ? e.target.closest('button[data-page],button#mobileMoreBtn') : null;
      if(!button)return;
      e.preventDefault();
      e.stopPropagation();
      if(button.id==='mobileMoreBtn'){
        const panel=$('#mobileMoreBackdrop');
        if(!panel)return;
        panel.classList.toggle('hidden');
        button.setAttribute('aria-expanded',String(!panel.classList.contains('hidden')));
        return;
      }
      const page=button.dataset.page;
      if(!page||!Object.prototype.hasOwnProperty.call(labels,page))return;
      currentPage=page;
      nav();
    };
    ['mainNav','mobileBottomNav','mobileMoreBackdrop'].forEach(id=>{
      const zone=document.getElementById(id);
      if(zone)zone.addEventListener('click',handleNavigationClick);
    });
    $('#mobileMoreBackdrop').addEventListener('click',e=>{
      if(e.target.id==='mobileMoreBackdrop'||e.target.closest('#mobileMoreClose')){
        $('#mobileMoreBackdrop').classList.add('hidden');
        $('#mobileMoreBtn').setAttribute('aria-expanded','false');
      }
    });
    $('#mobileLogoutBtn').addEventListener('click',()=>$('#logoutBtn').click());
    const {data}=await sb.auth.getSession();if(data.session){user=data.session.user;try{await loadWorkspace();showApp();await refreshAll();subscribe()}catch(e){console.error(e);$('#authMessage').textContent='Impossible de charger votre espace : '+e.message;await sb.auth.signOut()}}if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn)}
  const languageObserver=new MutationObserver(records=>{if(language==='en')records.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1)applyLanguage(n)}))});languageObserver.observe(document.getElementById('modalRoot'),{childList:true,subtree:true});
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('#installBtn').classList.remove('hidden')});$('#installBtn').onclick=async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$('#installBtn').classList.add('hidden')};init();
})();
