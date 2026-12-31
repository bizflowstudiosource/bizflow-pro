const toast = (msg) => { const el=document.getElementById("toast"); if(!el)return; el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),3200); };
document.getElementById("year").textContent = new Date().getFullYear();
document.querySelectorAll(".buy").forEach(btn => btn.addEventListener("click", async () => {
  btn.disabled=true; btn.textContent="Creating invoice…";
  try {
    const r=await fetch("/api/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({plan:btn.dataset.plan})});
    const data=await r.json(); if(!r.ok) throw new Error(data.error||"Checkout failed");
    location.href=data.checkoutLink;
  } catch(e){toast(e.message);btn.disabled=false;btn.textContent="Buy with Bitcoin →";}
}));
