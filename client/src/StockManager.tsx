import {useMemo,useRef,useState,type FormEvent} from 'react';
import {AlertTriangle,Clock,Download,Package,Plus,Search,Trash2,Upload} from 'lucide-react';
import {api,uploadImageFile} from './api';
import {parseCsv} from './csv';
import {DEFAULT_CATEGORIES,dateLabel,emptyStock,fresh,type Stock,type Store} from './types';
import {useToast} from './Toast';

type StockFilter='all'|'in'|'low'|'out'|'expiring';

function expiryState(exp?:string):'none'|'ok'|'soon'|'expired'{
 if(!exp||!/^\d{4}-\d{2}(-\d{2})?$/.test(exp))return 'none';
 const d=new Date(exp.length===7?exp+'-28T23:59:59':exp+'T23:59:59');
 if(Number.isNaN(d.getTime()))return 'none';
 const diff=d.getTime()-Date.now();
 if(diff<0)return 'expired';
 if(diff<=60*86400000)return 'soon';
 return 'ok';
}

const fmtErr=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';

export default function StockManager({store,saved}:{store:Store;saved:(s:Store,msg?:string)=>void}){
 const toast=useToast();
 const [rows,setRows]=useState<Stock[]>(store.stock);
 const [customCats,setCustomCats]=useState<string[]>(()=>{
  const s=new Set<string>();
  for(const r of store.stock){const c=r.category?.trim();if(c&&!DEFAULT_CATEGORIES.includes(c))s.add(c)}
  return Array.from(s);
 });
 const [newCat,setNewCat]=useState('');
 const [selectedCat,setSelectedCat]=useState('All');
 const [filter,setFilter]=useState<StockFilter>('all');
 const [search,setSearch]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const file=useRef<HTMLInputElement>(null);
 const hospital=store.profile.hospital;

 const allCategories=useMemo(()=>[...DEFAULT_CATEGORIES,...customCats],[customCats]);

 const catCounts=useMemo(()=>{
  const m=new Map<string,number>();
  for(const r of rows){const c=(r.category||'Uncategorised').trim();m.set(c,(m.get(c)??0)+1)}
  return m;
 },[rows]);

 const stats=useMemo(()=>{
  let inStock=0,low=0,out=0,expiring=0;
  for(const r of rows){
   if(r.quantity===0)out++;
   else if(r.quantity<=5){low++;inStock++}
   else inStock++;
   const st=expiryState(r.expiry);
   if(st==='soon'||st==='expired')expiring++;
  }
  return {total:rows.length,inStock,low,out,expiring};
 },[rows]);

 const visibleRows=useMemo(()=>{
  const q=search.trim().toLowerCase();
  return rows.filter(r=>{
   if(selectedCat!=='All'){
    const rc=(r.category||'Uncategorised').trim();
    if(rc!==selectedCat)return false;
   }
   if(filter==='in'&&r.quantity<=0)return false;
   if(filter==='low'&&!(r.quantity>0&&r.quantity<=5))return false;
   if(filter==='out'&&r.quantity!==0)return false;
   if(filter==='expiring'){const st=expiryState(r.expiry);if(st!=='soon'&&st!=='expired')return false}
   if(q){
    const hay=`${r.medicine} ${r.generic} ${r.manufacturer} ${r.category??''} ${r.batch??''}`.toLowerCase();
    if(!hay.includes(q))return false;
   }
   return true;
  });
 },[rows,selectedCat,filter,search]);

 const change=(id:string,k:keyof Stock,v:string|number|null)=>setRows(a=>a.map(r=>r.id===id?{...r,[k]:v}:r));
 const stepQty=(id:string,delta:number)=>setRows(a=>a.map(r=>r.id===id?{...r,quantity:Math.max(0,Math.min(1000000,(Number(r.quantity)||0)+delta))}:r));

 function addCategory(){
  const clean=newCat.trim().slice(0,40);
  if(!clean)return;
  if(allCategories.some(c=>c.toLowerCase()===clean.toLowerCase())){toast.info('Category already exists.');return}
  setCustomCats(prev=>[...prev,clean]);
  setSelectedCat(clean);
  setNewCat('');
  toast.success(`Category "${clean}" added! Assign it to any medicine below.`);
 }

 async function uploadProductImage(id:string,f?:File){
  if(!f)return;
  setBusy(true);setError('');
  try{const res=await uploadImageFile(f,'product');change(id,'image',res.url);toast.success('Product image uploaded. Save stock to apply.')}
  catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}
  finally{setBusy(false)}
 }

 async function save(e:FormEvent){
  e.preventDefault();setError('');setBusy(true);
  try{saved(await api<Store>('/stores/'+store.id+'/stock','PUT',{stock:rows,version:store.version}),'Stock & categories saved! Republish to update your live website.')}
  catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}
  finally{setBusy(false)}
 }

 async function importFile(f?:File){
  if(!f)return;
  try{
   if(f.size>2000000)throw new Error('CSV too large (max 2 MB).');
   const a=parseCsv(await f.text());
   if(rows.length&&!window.confirm('Replace your current draft stock list with '+a.length+' CSV rows?'))return;
   setRows(a);setError('');toast.success(`Imported ${a.length} medicine(s). Click Save stock update.`);
  }catch(e){const m=fmtErr(e);setError(m);toast.error(m)}
  finally{if(file.current)file.current.value=''}
 }

 function downloadCsv(items:Stock[],filename:string,label:string){
  const esc=(v:unknown)=>{const s=String(v??'');return /[",\n]/.test(s)?`"${s.replaceAll('"','""')}"`:s};
  const header='medicine,category,manufacturer,generic,quantity,batch,expiry,mrp,purchaseprice,saleprice';
  const body=items.map(r=>[r.medicine,r.category??'',r.manufacturer,r.generic,r.quantity,r.batch??'',r.expiry??'',r.mrp??'',r.purchasePrice??'',r.salePrice??''].map(esc).join(','));
  const url=URL.createObjectURL(new Blob([[header,...body].join('\n')],{type:'text/csv'}));
  const a=document.createElement('a');a.href=url;a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast.success(`Exported ${items.length} ${label}.`);
 }

 const sample=()=>{
  const url=URL.createObjectURL(new Blob(['medicine,manufacturer,generic,quantity,purchaseprice,saleprice\n'],{type:'text/csv'}));
  const a=document.createElement('a');a.href=url;a.download='stock-template.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 };

 const activeCatsForFilter=Array.from(catCounts.entries()).sort((a,b)=>b[1]-a[1]);

 return <form onSubmit={save} className="form-stack">
  {error&&<div className="notice error" role="alert"><AlertTriangle size={18}/><span>{error}</span></div>}
  <div className={'notice '+(fresh(store.stockUpdatedAt)?'success':'warning')}>
   <Clock size={18}/><span>Last stock update: {dateLabel(store.stockUpdatedAt)}. Refresh at least weekly.</span>
  </div>

  {/* Pro KPI Strip */}
  <div className="sm-kpis">
   <button type="button" className={'sm-kpi '+(filter==='all'?'active':'')} onClick={()=>setFilter('all')}><span>Total SKUs</span><strong>{stats.total}</strong></button>
   <button type="button" className={'sm-kpi good '+(filter==='in'?'active':'')} onClick={()=>setFilter('in')}><span>In stock</span><strong>{stats.inStock}</strong></button>
   <button type="button" className={'sm-kpi warn '+(filter==='low'?'active':'')} onClick={()=>setFilter('low')}><span>Low (1–5)</span><strong>{stats.low}</strong></button>
   <button type="button" className={'sm-kpi bad '+(filter==='out'?'active':'')} onClick={()=>setFilter('out')}><span>Out of stock</span><strong>{stats.out}</strong></button>
   <button type="button" className={'sm-kpi exp '+(filter==='expiring'?'active':'')} onClick={()=>setFilter('expiring')}><span>Expiring ≤60d</span><strong>{stats.expiring}</strong></button>
  </div>

  {/* Category Management Bar */}
  <section className="card sm-cat-card">
   <div className="sm-cat-head">
    <div><h3>Categories</h3><p className="tiny muted">Organise medicines into custom categories — automatically synced to your live storefront filters.</p></div>
    <div className="sm-cat-add">
     <input maxLength={40} value={newCat} onChange={e=>setNewCat(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addCategory()}}} placeholder="New category (e.g. Ayurvedic)"/>
     <button type="button" className="btn secondary btn-sm" onClick={addCategory}><Plus size={14}/> Add</button>
    </div>
   </div>
   <div className="sm-cat-chips">
    <button type="button" className={'sm-chip '+(selectedCat==='All'?'active':'')} onClick={()=>setSelectedCat('All')}>All <b>{rows.length}</b></button>
    {activeCatsForFilter.map(([cat,cnt])=><button key={cat} type="button" className={'sm-chip '+(selectedCat===cat?'active':'')} onClick={()=>setSelectedCat(cat)}>{cat} <b>{cnt}</b></button>)}
    {customCats.filter(c=>!catCounts.has(c)).map(cat=><button key={cat} type="button" className={'sm-chip '+(selectedCat===cat?'active':'')} onClick={()=>setSelectedCat(cat)}>{cat} <b>0</b></button>)}
   </div>
  </section>

  {/* Stock Table Card */}
  <div className="card stock-card">
   <div className="card-head">
    <div><h2>Stock list</h2><p>{visibleRows.length} shown of {rows.length} · {hospital?'Hospital pricing enabled':'Retail pharmacy'} · Category, Batch, Expiry &amp; MRP</p></div>
    <div className="actions">
     <button type="button" className="btn secondary btn-sm" onClick={()=>file.current?.click()}><Upload size={15}/> Import CSV</button>
     <input hidden ref={file} type="file" accept=".csv,text/csv" onChange={e=>void importFile(e.target.files?.[0])}/>
     {rows.length>0&&<button type="button" className="btn secondary btn-sm" onClick={()=>downloadCsv(rows,`${store.profile.slug}-stock.csv`,'stock row(s)')}><Download size={15}/> Export CSV</button>}
     {(stats.low+stats.out)>0&&<button type="button" className="btn secondary btn-sm" onClick={()=>downloadCsv(rows.filter(r=>r.quantity<=5),`${store.profile.slug}-low-stock.csv`,'low-stock row(s)')}><AlertTriangle size={14}/> Reorder CSV</button>}
     <button type="button" className="btn primary btn-sm" disabled={rows.length>=2000} onClick={()=>{setSearch('');setFilter('all');setRows(a=>[...a,emptyStock(selectedCat==='All'||selectedCat==='Uncategorised'?'':selectedCat)])}}><Plus size={15}/> Add medicine</button>
    </div>
   </div>

   <div className="table-tools">
    <div className="search"><Search size={17}/><input aria-label="Search stock" placeholder="Search medicine, category, generic or batch…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    <button type="button" className="text-link" onClick={sample}><Download size={15}/> CSV template</button>
   </div>

   <div className="table-wrap">
    <table>
     <thead><tr><th>Photo</th><th>Medicine</th><th>Category</th><th>Manufacturer</th><th>Generic name</th><th>Batch</th><th>Expiry</th><th>MRP ₹</th><th>Quantity</th>{hospital&&<><th>Purchase ₹</th><th>Sale ₹</th></>}<th>Action</th></tr></thead>
     <tbody>
      {visibleRows.map(r=>{
       const es=expiryState(r.expiry);
       return <tr key={r.id}>
        <td><div className="stock-img-cell">{r.image?<img src={r.image} alt={r.medicine||'Product'} className="stock-thumb"/>:<div className="stock-thumb empty-thumb"><Upload size={14}/></div>}<label className="text-link stock-img-btn">{r.image?'Change':'Add'}<input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{void uploadProductImage(r.id,e.target.files?.[0]);e.target.value=''}}/></label>{r.image&&<button type="button" className="stock-img-clear" aria-label="Remove product image" onClick={()=>change(r.id,'image','')}>×</button>}</div></td>
        <td><input aria-label="Medicine" value={r.medicine} required maxLength={140} onChange={e=>change(r.id,'medicine',e.target.value)} placeholder="Medicine name"/></td>
        <td><select aria-label="Category" className="sm-select" value={r.category??''} onChange={e=>change(r.id,'category',e.target.value)}><option value="">Auto</option>{allCategories.map(c=><option key={c} value={c}>{c}</option>)}</select></td>
        <td><input aria-label="Manufacturer" value={r.manufacturer} required={hospital} maxLength={140} onChange={e=>change(r.id,'manufacturer',e.target.value)}/></td>
        <td><input aria-label="Generic" value={r.generic} required={hospital} maxLength={140} onChange={e=>change(r.id,'generic',e.target.value)}/></td>
        <td><input aria-label="Batch" className="sm-narrow" value={r.batch??''} maxLength={40} placeholder="B123" onChange={e=>change(r.id,'batch',e.target.value)}/></td>
        <td><div className="sm-exp-cell"><input aria-label="Expiry" className="sm-exp" type="month" value={(r.expiry??'').slice(0,7)} onChange={e=>change(r.id,'expiry',e.target.value)}/>{es==='expired'&&<small className="sm-tag bad">Expired</small>}{es==='soon'&&<small className="sm-tag warn">Soon</small>}</div></td>
        <td><input aria-label="MRP" type="number" min={0} max={1000000} step=".01" value={r.mrp??''} placeholder="₹" onChange={e=>change(r.id,'mrp',e.target.value===''?null:e.target.valueAsNumber)}/></td>
        <td><div className="sm-qty"><button type="button" aria-label="Decrease quantity" onClick={()=>stepQty(r.id,-1)}>−</button><input aria-label="Quantity" type="number" min={0} max={1000000} required value={r.quantity} onChange={e=>change(r.id,'quantity',e.target.valueAsNumber)}/><button type="button" aria-label="Increase quantity" onClick={()=>stepQty(r.id,1)}>+</button></div></td>
        {hospital&&(['purchasePrice','salePrice'] as const).map(k=><td key={k}><input aria-label={k} type="number" required min={0} max={1000000} step=".01" value={r[k]??''} onChange={e=>change(r.id,k,e.target.value===''?null:e.target.valueAsNumber)}/></td>)}
        <td><button type="button" className="icon-btn delete" aria-label={'Remove '+r.medicine} onClick={()=>setRows(a=>a.filter(x=>x.id!==r.id))}><Trash2 size={17}/></button></td>
       </tr>;
      })}
     </tbody>
    </table>
    {rows.length===0&&<div className="empty"><Package size={30}/><h3>No stock entries yet</h3><p>Add medicines individually or import a CSV list.</p></div>}
    {rows.length>0&&visibleRows.length===0&&<div className="empty">No matching medicines for this filter.</div>}
   </div>
  </div>
  <div className="actions"><button className="btn primary" disabled={busy}>{busy?'Saving…':'Save stock & categories'}</button></div>
 </form>;
}
