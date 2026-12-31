const $=s=>document.querySelector(s);
const store={clients:"bizflow_clients",quotes:"bizflow_quotes",invoices:"bizflow_invoices"};
const read=k=>JSON.parse(localStorage.getItem(store[k])||"[]");
const write=(k,v)=>localStorage.setItem(store[k],JSON.stringify(v));
let current="overview", modalKind="", modalFields=[];
const money=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(Number(n)||0);
const toast=m=>{const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)};
function setView(v){current=v;document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===v));render()}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
function render(){
 const titles={overview:["Overview","A clear view of your business activity."],clients:["Clients","Keep your customer relationships organized."],quotes:["Quotations","Prepare clear, itemized project proposals."],invoices:["Invoices","Track billing and outstanding balances."],license:["License","Activate a purchased lifetime license."]};
 $("#view-title").textContent=titles[current][0];$("#view-subtitle").textContent=titles[current][1];
 const clients=read("clients"),quotes=read("quotes"),invoices=read("invoices");
 if(current==="overview"){
 const total=invoices.filter(x=>x.status==="Paid").reduce((s,x)=>s+Number(x.amount),0),out=invoices.filter(x=>x.status!=="Paid").reduce((s,x)=>s+Number(x.amount),0);
 $("#view").innerHTML=`<div class="kpis"><div class="panel kpi"><small>PAID REVENUE</small><strong>${money(total)}</strong><span class="notice">Recorded paid invoices</span></div><div class="panel kpi"><small>OUTSTANDING</small><strong>${money(out)}</strong><span class="notice">Unpaid invoices</span></div><div class="panel kpi"><small>ACTIVE CLIENTS</small><strong>${clients.length}</strong><span class="notice">In your directory</span></div></div><div class="panel"><h3>Recent invoices</h3>${table("invoices",invoices.slice(-5).reverse())}</div><div class="notice">Demo data is stored in this browser only. Deploy a production database and authenticated user accounts before using real customer information.</div>`;
 } else if(current==="license"){
 $("#view").innerHTML=`<div class="panel"><h3>Lifetime license activation</h3><p class="notice">Enter the license key delivered after a successful Bitcoin payment. The demo checks the license against this project's server.</p><div class="license-row"><input id="license-key" class="field" placeholder="BIZ-XXXX-XXXX-XXXX"><button class="btn" id="verify">Verify license</button></div><p id="license-result" class="notice"></p></div>`;
 $("#verify").onclick=async()=>{const key=$("#license-key").value.trim();const r=await fetch("/api/license/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({licenseKey:key})});const d=await r.json();$("#license-result").textContent=d.valid?`Valid ${d.plan} license · Issued ${d.issuedAt}`:"License not found. Check the key and try again.";};
 }else{
 const names={clients:["Name","Email","Company"],quotes:["Title","Client","Amount"],invoices:["Title","Client","Amount","Status"]};
 const data={clients,quotes,invoices}[current];
 $("#view").innerHTML=`<div class="panel"><div class="toolbar"><input id="search" class="field" placeholder="Search ${current}…"><button class="btn" id="add">+ Add ${current.slice(0,-1)}</button></div><div id="table-host">${table(current,data)}</div></div>`;
 $("#add").onclick=()=>openModal(current,names[current]);
 $("#search").oninput=e=>{const q=e.target.value.toLowerCase();$("#table-host").innerHTML=table(current,data.filter(x=>Object.values(x).join(" ").toLowerCase().includes(q)))};
 }
}
function table(kind,rows){if(!rows.length)return `<div class="empty">No ${kind} yet. Add your first record to get started.</div>`;let cols=kind==="clients"?["name","email","company"]:["title","client","amount",...(kind==="invoices"?["status"]:[])];return `<div class="table-wrap"><table><thead><tr>${cols.map(c=>`<th>${c.toUpperCase()}</th>`).join("")}</tr></thead><tbody>${rows.map(x=>`<tr>${cols.map(c=>`<td>${c==="amount"?money(x[c]):c==="status"?`<span class="tag">${esc(x[c])}</span>`:esc(x[c]||"—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function openModal(kind,fields){modalKind=kind;modalFields=fields;$("#modal-title").textContent="Add "+kind.slice(0,-1);$("#modal-fields").innerHTML=fields.map((f,i)=>`<input class="field" name="${f.toLowerCase()}" placeholder="${f}" ${i===0?"required":""} ${f==="Amount"?'type="number" min="0" step="0.01"': 'type="text"'}>`).join("") ;$("#modal").classList.add("open")}
$("#cancel").onclick=()=>$("#modal").classList.remove("open");
$("#record-form").onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));if(modalKind==="invoices"&&!data.status)data.status="Unpaid";const all=read(modalKind);all.push({...data,createdAt:new Date().toISOString()});write(modalKind,all);$("#modal").classList.remove("open");render();toast("Record saved in this browser.")};
render();
