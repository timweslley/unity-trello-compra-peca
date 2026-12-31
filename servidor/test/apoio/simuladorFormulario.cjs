// 23/12/2026 (revisão do formulário): Trello, planilha TRAVA e serviços do Google em memória, com o código real do robô. Dados inventados.
const fs=require('fs');
const src=fs.readFileSync(__dirname+"/../../recursos/formulario.gs.js","utf8");
const L=['FALTA DADOS PARA COTAR','EM COTAÇÃO','PENDENTE AUTORIZAR','COTAÇÃO FINALIZADA','AUTORIZADO COMPRA','FALTA CHEGAR','ENCERRADO COMPRAS/FORNEC.','ENTREGUES'];
module.exports=function(o){
 const W={cards:{},lists:L.map((n,i)=>({id:'L'+i,name:n})),falhaFetch:null,falhaAba:0,props:{},cache:{},trava:[],eventos:[],comentarios:[],backup:[],log:[],n:1,seg:null,files:o.files||{}};
 const nid=()=>String(W.n++).padStart(24,'a');
 W.nid=nid;
 const find=r=>Object.values(W.cards).find(c=>c.id===r||c.shortLink===r);
 function resp(code,obj){const t=typeof obj==='string'?obj:JSON.stringify(obj);return{getResponseCode:()=>code,getContentText:()=>t,getBlob:()=>null}}
 function fetch(url,p){p=p||{};const m=(p.method||'get').toUpperCase();const u=new URL(url);if(/run\.app$/.test(u.hostname)){const q=W.servidor(JSON.parse(p.payload),u);return resp(q[0],q[1])}const path=u.pathname.replace('/1','');let b={};try{b=JSON.parse(p.payload)}catch(e){b=p.payload||{}}
  W.log.push(m+' '+path); if(W.antes)W.antes(m,path,b);
  if(W.falhaFetch&&W.falhaFetch(m,path,b,u))return resp(W.codigoFalha||429,'Rate limit exceeded');
  let x;
  if(path==='/members/me')return resp(200,W.me);
  if(x=path.match(/^\/boards\/[^/]+(\/(\w+))?$/)){const k=x[2];if(!k)return resp(200,{id:'BOARD',name:'q'});if(k==='members')return resp(200,[{id:W.me.id,username:W.me.username}]);if(k==='lists')return resp(200,W.lists);if(k==='cards')return resp(200,Object.values(W.cards).map(c=>JSON.parse(JSON.stringify(c))));if(k==='labels'){if(m==='POST')return resp(200,{id:'lab'});return resp(200,[]);}return resp(200,[]);}
  if(x=path.match(/^\/lists\/([^/]+)$/))return resp(200,W.lists.find(l=>l.id===x[1]));
  if(x=path.match(/^\/lists\/([^/]+)\/cards/))return resp(200,JSON.parse(JSON.stringify(Object.values(W.cards).filter(c=>c.idList===x[1]))));
  if(path==='/cards'&&m==='POST'){const c={id:nid(),shortLink:'NOVO'+W.n+'xx',shortUrl:'u',idBoard:'BOARD',labels:[],checklists:[],attachments:[],customFieldItems:[],...b};W.cards[c.id]=c;return resp(200,c)}
  if(path==='/checklists'){const c=find(b.idCard);const k={id:nid(),name:b.name,checkItems:[]};c.checklists.push(k);return resp(200,k)}
  if(x=path.match(/^\/checklists\/([^/]+)\/checkItems/)){for(const c of Object.values(W.cards))for(const k of c.checklists)if(k.id===x[1]){const i={id:nid(),state:'incomplete',due:null,...b};k.checkItems.push(i);return resp(200,i)}return resp(404,'nf')}
  if(x=path.match(/^\/cards\/([^/]+)(\/(.*))?$/)){const c=find(x[1]);if(!c)return resp(404,'nf');const s=x[3]||'';
   if(!s){if(m==='PUT'){Object.assign(c,b);return resp(200,c)}return resp(200,JSON.parse(JSON.stringify(c)))}
   if(s==='actions/comments'){W.comentarios.push(b.text);return resp(200,{id:nid()})}
   if(s==='actions')return resp(200,[]);if(x=null,s.match(/^attachments\/\w+$/)&&m==='GET')return resp(200,c.attachments.find(a=>a.id===s.split('/')[1]));
   if(s==='checklists'){if(m==='POST'){const k={id:nid(),name:b.name,checkItems:[]};c.checklists.push(k);return resp(200,k)}return resp(200,c.checklists)}
   if(s==='attachments'){if(m==='POST'){const a={id:nid(),name:b.name,isUpload:true};c.attachments.push(a);return resp(200,a)}return resp(200,c.attachments)}
   if(s==='labels')return resp(200,c.labels);if(s==='customFieldItems')return resp(200,c.customFieldItems);
   let y;if(y=s.match(/^checkItem\/(.*)/)){for(const k of c.checklists){const i=k.checkItems.findIndex(z=>z.id===y[1]);if(i>=0){if(m==='DELETE')k.checkItems.splice(i,1);else Object.assign(k.checkItems[i],b);return resp(200,{})}}return resp(404,'The requested resource was not found.')}
   return resp(200,{})}
  return resp(200,{});
 }
 const props={getProperty:k=>k in W.props?W.props[k]:null,setProperty:(k,v)=>{W.props[k]=String(v)},setProperties:q=>Object.assign(W.props,q),deleteProperty:k=>{delete W.props[k]},getProperties:()=>({...W.props}),getKeys:()=>Object.keys(W.props)};
 const cache={get:k=>k in W.cache?W.cache[k]:null,put:(k,v)=>{W.cache[k]=v},remove:k=>{delete W.cache[k]},getAll:()=>({})};
 const sheet={getLastRow:()=>W.trava.length+1,getRange:function(a,b,n,c){
   if(a==='A:A')return{createTextFinder:id=>({matchEntireCell:()=>({findAll:()=>{if(W.falhaAba>0){W.falhaAba--;throw new Error('Quota exceeded for quota metric Read requests')}return W.trava.map((r,i)=>r[0]===id?{getRow:()=>i+2}:null).filter(Boolean)},findNext:()=>null})})};
   return{getValues:()=>Array.from({length:n},(_,i)=>Array.from({length:c},(_,j)=>(W.trava[a-2+i]||[])[b-1+j]??'')),setValues:v=>v.forEach((r,i)=>{const t=W.trava[a-2+i]=W.trava[a-2+i]||[];r.forEach((q,j)=>t[b-1+j]=q)})}}};
 const G={console:{log:(...a)=>W.log.push('LOG '+a.join(' '))},PropertiesService:{getScriptProperties:()=>props},CacheService:{getScriptCache:()=>cache},
  LockService:{getUserLock:()=>({waitLock(){}, releaseLock(){}}),getScriptLock:()=>({tryLock:()=>true,waitLock(){},releaseLock(){}})},
  Utilities:{sleep(ms){W.dormir&&W.dormir(ms)},getUuid:()=>String(Math.random()),formatDate:(d,t,f)=>{const s=new Date(d.getTime()-3*36e5).toISOString();return f.replace(/yyyy/g,s.slice(0,4)).replace(/MM/g,s.slice(5,7)).replace(/dd/g,s.slice(8,10)).replace(/HH/g,s.slice(11,13)).replace(/mm/g,s.slice(14,16)).replace(/ss/g,s.slice(17,19))},DigestAlgorithm:{MD5:1},Charset:{UTF_8:1},computeDigest:(a,s)=>[...require('crypto').createHash('md5').update(String(s)).digest()].map(b=>b>127?b-256:b),base64Encode:b=>Buffer.from(b).toString('base64')},
  UrlFetchApp:{fetch},ContentService:{MimeType:{JSON:1},createTextOutput:t=>({setMimeType:()=>t})},DriveApp:{getFolderById:id=>({getId:()=>id}),getFileById:id=>{const q=W.files[id];if(!q)throw new Error('arquivo não existe');let v=0;return{getName:()=>q,getSize:()=>10,getMimeType:()=>/pdf$/.test(q)?'application/pdf':'image/jpeg',getBlob:()=>({getBytes:()=>[1,2,3],nome:q}),setTrashed(){W.lixo=(W.lixo||0)+1;if(W.falhaLixo)throw new Error('Drive fora')},getParents:()=>({hasNext:()=>v++<1,next:()=>({getId:()=>'TMP'})})}}},SpreadsheetApp:{},Logger:{log(){}},MailApp:{},HtmlService:{},Session:{},ScriptApp:{getScriptId:()=>{if(!W.idScript)throw new Error('sem script');return W.idScript}}};
 G.__fetch=fetch;G.__sheet=sheet;G.__W=W;G.globalThis={};   // doPost chama a função pelo nome
 const names=Object.keys(G);
 const f=new Function(...names,src+`
 qt_fetch_=function(u,p){return __fetch(u,p)};qt_fetchAll_=function(rs){return rs.map(function(r){return __fetch(r.url,r)})};
 vd_auth_=function(){return 'x'};tr_aba_=function(){return __sheet};
 ax_md5_=function(b){return 'md5'+b.nome};
 var anxReal=vd_anxIndisponivel_;vd_anxIndisponivel_=function(){return __W.anexosOk?false:anxReal()};
 vd_backup_=function(c,m){__W.backup.push([m,c.desc])};
 ev_registrar_=function(t,c,u,ps,x){__W.eventos.push([t,ps,x])};
 cf_defs_=function(){return {}};cf_opcoesUnidade_=function(){return []};cf_sincronizar_=function(){};
 fo_lista_=function(){return []};fo_resolver_=function(x){return {nome:String(x||'').trim().toUpperCase()}};fo_registrarUso_=function(){};
 vd_criador_=function(){return __W.criador||'jeziel'};vd_fixarTopo_=function(){};vd_marcar_=function(){};
  `+(o.patch||'')+`
  function zero(){SG_TRAVADO=false;SG_CHAVE='';VDF_EQUIPE_MEM={};}
 function testeValores(W,c){vd_lerAnexoTrello_=function(){W.ocr();return {orcamento:'CILIA',orcFull:{oficina:[{codigo:'5U0941005',descricao:'FAROL DIREITO',valorOrc:'1.200,00'}],fo:[]}}};return vdf_valoresOrcamento('t',c.shortLink)}
 return {zero,testeValores,`+[...src.matchAll(/^function (\w+)\(/gm)].map(m=>m[1]).filter((v,i,a)=>a.indexOf(v)===i).join(',')+`}`)(...names.map(n=>G[n]));
 Object.assign(G.globalThis,f);
 W.user=(u)=>{W.me={id:'u_'+u,username:u,fullName:u.toUpperCase()};W.cache={...Object.fromEntries(Object.entries(W.cache).filter(([k])=>!/membros|sg_/.test(k)))};f.zero&&f.zero()};
 W.props.VD_PASTA_TEMP='TMP';W.props.VD_BOARD='oH4TbTqb';W.props.VD_VIRADA_EM_oH4TbTqb='1';
 W.novoCard=(nome,desc,lista,extra)=>{const c={id:nid(),shortLink:'ABCDEF'+(10+W.n),shortUrl:'u',idBoard:'BOARD',name:nome,labels:[{id:'o',name:'ORDEM AUTORIZADA'}],checklists:[],attachments:[],customFieldItems:[],desc:'',idList:'L'+L.indexOf(lista),...extra};W.cards[c.id]=c;W.me={id:'r',username:'robo',fullName:'robo'};f.vd_gravarDesc_(c.id,desc,'t');f.vd_pkSet_(c.id,f.vd_linhasConsultor_(f.vd_dividir_(desc).bloco).map(f.vd_sigItem_));W.comentarios.length=0;return c};
 W.lista=c=>W.lists.find(l=>l.id===c.idList).name;
 return{W,f};
};
