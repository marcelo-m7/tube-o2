import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Mount below-fold work once the reader approaches it; never unmount on scrolling away. */
export function DeferredSection({children}:{children:ReactNode}) {
  const target=useRef<HTMLDivElement>(null);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    if(ready) return;
    if(typeof IntersectionObserver==='undefined' || !target.current){setReady(true);return;}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){setReady(true);observer.disconnect();}
    },{rootMargin:'400px 0px'});
    observer.observe(target.current);
    return ()=>observer.disconnect();
  },[ready]);
  return <div ref={target} className={ready?undefined:'min-h-32'}>{ready?children:null}</div>;
}
