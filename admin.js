const SUPABASE_URL = "https://obivywhxvksxgwugodvm.supabase.co";
const SUPABASE_KEY = "sb_publishable_Qme-PxsDCT0VEsGEIDij_A_zzssYIjm";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (id) => document.getElementById(id);
let categories = [];
let products = [];

function message(text, type = "secondary") {
  const el = $("status");
  if (!el) return;
  el.className = "alert alert-" + type + " py-2";
  el.textContent = text;
}
function show(id, yes = true) { $(id).classList.toggle("hidden", !yes); }
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
async function checkAdmin() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) { show("authPanel"); show("dashboard", false); show("deniedPanel", false); show("logoutBtn", false); return; }
  show("authPanel", false); show("logoutBtn", true);
  const { data, error } = await db.from("od_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (error || !data) { show("deniedPanel"); show("dashboard", false); return; }
  show("deniedPanel", false); show("dashboard");
  await loadAll();
}
async function loadAll() {
  message("ডেটা লোড হচ্ছে…");
  const [catRes, productRes] = await Promise.all([
    db.from("od_categories").select("*").order("sort_order"),
    db.from("od_products").select("*").order("sort_order")
  ]);
  if (catRes.error || productRes.error) {
    message((catRes.error || productRes.error).message, "danger"); return;
  }
  categories = catRes.data || []; products = productRes.data || [];
  $("categoryCount").textContent = categories.length;
  $("productCount").textContent = products.length;
  renderCategories(); renderProducts(); fillCategoryOptions();
  message("ডেটা আপডেট হয়েছে।", "success");
}
function renderCategories() {
  $("categoryRows").innerHTML = categories.map(c => `<tr>
    <td>${escapeHtml(c.name)}</td><td><code>${escapeHtml(c.slug)}</code></td>
    <td><button class="btn btn-sm ${c.is_active ? "btn-outline-success" : "btn-outline-secondary"}" data-cat-toggle="${c.id}">${c.is_active ? "Active" : "Hidden"}</button></td>
    <td class="text-end text-nowrap"><button class="btn btn-sm btn-outline-info" data-cat-edit="${c.id}">Edit</button> <button class="btn btn-sm btn-outline-danger" data-cat-delete="${c.id}">Delete</button></td>
  </tr>`).join("");
}
function fillCategoryOptions() {
  $("productCategory").innerHTML = categories.map(c => `<option value="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</option>`).join("");
}
function renderProducts() {
  const q = ($("productSearch").value || "").toLowerCase();
  $("productRows").innerHTML = products.filter(p => (p.title + " " + p.short_desc).toLowerCase().includes(q)).map(p => {
    const cat = categories.find(c => c.slug === p.category_slug);
    return `<tr><td><div class="d-flex align-items-center gap-2"><img class="preview" src="${escapeHtml(p.image || "")}" onerror="this.style.visibility='hidden'"><span>${escapeHtml(p.title)}</span></div></td>
    <td>${escapeHtml(cat?.name || p.category_slug)}</td><td>৳${Number(p.price).toLocaleString("en-BD")}</td>
    <td>${p.is_active ? "Active" : "Hidden"}</td>
    <td class="text-nowrap"><button class="btn btn-sm btn-outline-info" data-product-edit="${p.id}">Edit</button> <button class="btn btn-sm btn-outline-danger" data-product-delete="${p.id}">Delete</button></td></tr>`;
  }).join("");
}
function resetCategoryForm() { $("categoryForm").reset(); $("categoryId").value = ""; show("categoryForm", false); }
function resetProductForm() { $("productForm").reset(); $("productId").value = ""; $("productActive").checked = true; $("productImageFile").value = ""; fillCategoryOptions(); show("productForm", false); }
$("loginBtn").addEventListener("click", async () => {
  const { error } = await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
  if (error) return alert(error.message);
  await checkAdmin();
});
$("signupBtn").addEventListener("click", async () => {
  const email = $("email").value.trim(), password = $("password").value;
  if (!email || password.length < 8) return alert("ইমেইল দিন এবং কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড ব্যবহার করুন।");
  const { error } = await db.auth.signUp({email,password});
  if (error) return alert(error.message);
  alert("Account তৈরি হয়েছে। Email confirmation প্রয়োজন হলে inbox থেকে confirm করুন। এরপর Admin permission সক্রিয় করতে হবে।");
});
$("logoutBtn").addEventListener("click", async () => { await db.auth.signOut(); await checkAdmin(); });
$("newCategoryBtn").addEventListener("click", () => { resetCategoryForm(); show("categoryForm"); });
$("cancelCategoryBtn").addEventListener("click", resetCategoryForm);
$("categoryForm").addEventListener("submit", async e => {
  e.preventDefault();
  const id = $("categoryId").value;
  const payload = {name:$("categoryName").value.trim(),slug:$("categorySlug").value.trim().toLowerCase().replace(/[^a-z0-9-]/g,"-")};
  const result = id ? await db.from("od_categories").update(payload).eq("id",id) : await db.from("od_categories").insert(payload);
  if (result.error) return message(result.error.message,"danger");
  resetCategoryForm(); await loadAll();
});
$("categoryRows").addEventListener("click", async e => {
  const edit=e.target.closest("[data-cat-edit]"), del=e.target.closest("[data-cat-delete]"), toggle=e.target.closest("[data-cat-toggle]");
  if(edit){const c=categories.find(x=>x.id===edit.dataset.catEdit);$("categoryId").value=c.id;$("categoryName").value=c.name;$("categorySlug").value=c.slug;show("categoryForm");}
  if(toggle){const c=categories.find(x=>x.id===toggle.dataset.catToggle);const {error}=await db.from("od_categories").update({is_active:!c.is_active}).eq("id",c.id);if(error)return message(error.message,"danger");await loadAll();}
  if(del){const c=categories.find(x=>x.id===del.dataset.catDelete);if(!confirm(`“${c.name}” Category মুছবেন? সংশ্লিষ্ট Product আগে অন্য Category-তে নিতে হবে।`))return;const used=products.some(p=>p.category_slug===c.slug);if(used)return alert("এই Category-তে Product আছে। আগে Product অন্য Category-তে সরান বা মুছুন।");const {error}=await db.from("od_categories").delete().eq("id",c.id);if(error)return message(error.message,"danger");await loadAll();}
});
$("newProductBtn").addEventListener("click",()=>{resetProductForm();show("productForm");});
$("cancelProductBtn").addEventListener("click",resetProductForm);
$("productSearch").addEventListener("input",renderProducts);
$("productForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const id=$("productId").value;
  let image=$("productImage").value.trim();
  const file=$("productImageFile").files[0];
  if(file){
    const safe=file.name.toLowerCase().replace(/[^a-z0-9.-]/g,"-");
    const path=Date.now()+"-"+safe;
    const {error:uploadError}=await db.storage.from("one-digital-products").upload(path,file,{upsert:true,contentType:file.type});
    if(uploadError)return message(uploadError.message,"danger");
    image=db.storage.from("one-digital-products").getPublicUrl(path).data.publicUrl;
  }
  const payload={
    title:$("productTitle").value.trim(),category_slug:$("productCategory").value,
    price:Number($("productPrice").value),original_price:$("productOriginalPrice").value===""?null:Number($("productOriginalPrice").value),
    image:image||null,short_desc:$("productShort").value,full_desc:$("productFull").value,video_embed:$("productVideo").value,
    sort_order:Number($("productSort").value)||0,is_active:$("productActive").checked,updated_at:new Date().toISOString()
  };
  const result=id?await db.from("od_products").update(payload).eq("id",id):await db.from("od_products").insert(payload);
  if(result.error)return message(result.error.message,"danger");
  resetProductForm();await loadAll();
});
$("productRows").addEventListener("click",async e=>{
  const edit=e.target.closest("[data-product-edit]"),del=e.target.closest("[data-product-delete]");
  if(edit){
    const p=products.find(x=>x.id===edit.dataset.productEdit);
    $("productId").value=p.id;$("productTitle").value=p.title;$("productCategory").value=p.category_slug;
    $("productPrice").value=p.price;$("productOriginalPrice").value=p.original_price??"";
    $("productImage").value=p.image||"";$("productShort").value=p.short_desc||"";$("productFull").value=p.full_desc||"";$("productVideo").value=p.video_embed||"";
    $("productSort").value=p.sort_order;$("productActive").checked=p.is_active;show("productForm");window.scrollTo({top:$("productForm").offsetTop-20,behavior:"smooth"});
  }
  if(del){const p=products.find(x=>x.id===del.dataset.productDelete);if(!confirm(`“${p.title}” Product মুছবেন?`))return;const {error}=await db.from("od_products").delete().eq("id",p.id);if(error)return message(error.message,"danger");await loadAll();}
});
checkAdmin();
