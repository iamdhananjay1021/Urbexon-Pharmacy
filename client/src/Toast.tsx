import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {AlertCircle,Check,Info,TriangleAlert,X} from 'lucide-react';

export type ToastKind='success'|'error'|'info'|'warning';
type ToastItem={id:number;kind:ToastKind;message:string;title?:string;duration:number};
type ToastApi={
 show:(message:string,kind?:ToastKind,opts?:{title?:string;duration?:number})=>void;
 success:(message:string,title?:string)=>void;
 error:(message:string,title?:string)=>void;
 info:(message:string,title?:string)=>void;
 warning:(message:string,title?:string)=>void;
};

const ToastCtx=createContext<ToastApi|null>(null);

const fallback:ToastApi={
 show:()=>{},
 success:()=>{},
 error:()=>{},
 info:()=>{},
 warning:()=>{},
};

export function useToast(){
 return useContext(ToastCtx)??fallback;
}

const ICONS={
 success:Check,
 error:AlertCircle,
 info:Info,
 warning:TriangleAlert,
};

export function ToastProvider({children}:{children:ReactNode}){
 const [items,setItems]=useState<ToastItem[]>([]);
 const nextId=useRef(1);
 const timers=useRef<Map<number,number>>(new Map());

 const dismiss=useCallback((id:number)=>{
  const t=timers.current.get(id);
  if(t){window.clearTimeout(t);timers.current.delete(id)}
  setItems(prev=>prev.filter(x=>x.id!==id));
 },[]);

 const show=useCallback((message:string,kind:ToastKind='info',opts?:{title?:string;duration?:number})=>{
  const text=message.trim();
  if(!text)return;
  const id=nextId.current++;
  const duration=opts?.duration??(kind==='error'?6000:4200);
  setItems(prev=>[...prev.slice(-3),{id,kind,message:text,title:opts?.title,duration}]);
  const timer=window.setTimeout(()=>dismiss(id),duration);
  timers.current.set(id,timer);
 },[dismiss]);

 useEffect(()=>()=>{
  timers.current.forEach(t=>window.clearTimeout(t));
  timers.current.clear();
 },[]);

 const api:ToastApi={
  show,
  success:(m,title)=>show(m,'success',{title}),
  error:(m,title)=>show(m,'error',{title}),
  info:(m,title)=>show(m,'info',{title}),
  warning:(m,title)=>show(m,'warning',{title}),
 };

 return <ToastCtx.Provider value={api}>
  {children}
  <div className="toast-stack" role="region" aria-label="Notifications" aria-live="polite">
   {items.map(item=>{
    const Icon=ICONS[item.kind];
    return <div key={item.id} className={'toast toast-'+item.kind} role={item.kind==='error'?'alert':'status'}>
     <span className="toast-ic" aria-hidden="true"><Icon size={17}/></span>
     <div className="toast-body">
      {item.title&&<strong>{item.title}</strong>}
      <p>{item.message}</p>
     </div>
     <button type="button" className="toast-close" aria-label="Dismiss notification" onClick={()=>dismiss(item.id)}><X size={15}/></button>
     <span className="toast-bar" style={{animationDuration:item.duration+'ms'}} aria-hidden="true"/>
    </div>;
   })}
  </div>
 </ToastCtx.Provider>;
}
