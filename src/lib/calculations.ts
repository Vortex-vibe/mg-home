import type {Item} from '../types';
export const toInches=(v:number,u:Item['unit'])=>u==='ft'?v*12:u==='cm'?v/2.54:u==='mm'?v/25.4:v;
export const sqft=(w:number,h:number,u:Item['unit'],qty=1)=>Math.max(0,toInches(w,u)*toInches(h,u)*qty/144);
export const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(Number.isFinite(n)?n:0);
export const calcLine=(i:Item)=>i.calculationMode==='manual'?Math.round((Number.isFinite(i.amount)?i.amount:0)*100)/100:Math.round(i.area*i.rate*100)/100;
export const calcTotals=(items:Item[],discount:number,gst:number)=>{const subtotal=items.reduce((s,i)=>s+calcLine(i),0);const taxable=Math.max(0,subtotal-discount);const tax=Math.round(taxable*gst)/100;const cgst=Math.round(taxable*gst/2)/100;const sgst=Math.round((tax-cgst)*100)/100;return{subtotal,discount,taxable,tax,cgst,sgst,cgstRate:gst/2,sgstRate:gst/2,total:Math.round((taxable+tax)*100)/100};};
export const uid=()=>crypto.randomUUID(); export const today=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
