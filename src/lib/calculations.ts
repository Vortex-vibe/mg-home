import type {Item} from '../types';
export const toInches=(v:number,u:Item['unit'])=>u==='ft'?v*12:u==='cm'?v/2.54:u==='mm'?v/25.4:v;
export const sqft=(w:number,h:number,u:Item['unit'],qty=1)=>Math.max(0,toInches(w,u)*toInches(h,u)*qty/144);
export const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(Number.isFinite(n)?n:0);
export const calcLine=(i:Item)=>i.calculationMode==='manual'?Math.round((Number.isFinite(i.amount)?i.amount:0)*100)/100:Math.round(i.area*i.rate*100)/100;
export const calcTotals=(items:Item[],discount:number,gst:number)=>{const subtotal=items.reduce((s,i)=>s+calcLine(i),0);const taxable=Math.max(0,subtotal-discount);const tax=Math.round(taxable*gst)/100;const cgst=Math.round(taxable*gst/2)/100;const sgst=Math.round((tax-cgst)*100)/100;return{subtotal,discount,taxable,tax,cgst,sgst,cgstRate:gst/2,sgstRate:gst/2,total:Math.round((taxable+tax)*100)/100};};
export const uid=()=>crypto.randomUUID(); export const today=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

const ONES=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const TENS=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
const twoDigits=(n:number):string=>n<20?ONES[n]:TENS[Math.floor(n/10)]+(n%10?'-'+ONES[n%10].toLowerCase():'');
const threeDigits=(n:number):string=>(n>=100?ONES[Math.floor(n/100)].toLowerCase()+' hundred'+(n%100?' ':''):'')+(n%100?twoDigits(n%100).toLowerCase():'');
// Indian numbering (thousand / lakh / crore), as written on a real tax invoice.
export const amountInWords=(value:number):string=>{const amount=Math.round(Math.abs(Number.isFinite(value)?value:0)*100)/100;const rupees=Math.floor(amount);const paise=Math.round((amount-rupees)*100);if(rupees===0&&paise===0)return 'Zero only';const parts:string[]=[];const crore=Math.floor(rupees/10000000);const lakh=Math.floor(rupees%10000000/100000);const thousand=Math.floor(rupees%100000/1000);const rest=rupees%1000;if(crore)parts.push(threeDigits(crore)+' crore');if(lakh)parts.push(twoDigits(lakh).toLowerCase()+' lakh');if(thousand)parts.push(twoDigits(thousand).toLowerCase()+' thousand');if(rest)parts.push(threeDigits(rest));let words=parts.join(' ').trim();if(paise)words+=(words?' and ':'')+twoDigits(paise).toLowerCase()+' paise';return words.charAt(0).toUpperCase()+words.slice(1)+' only';};
export type TaxSummaryRow={hsn:string;taxable:number;rate:number;tax:number};
// HSN/SAC tax summary like the real bill: items grouped by HSN/SAC, discount
// shared in proportion to each group's value, tax at the document GST rate.
export const taxSummary=(items:Item[],discount:number,gst:number):TaxSummaryRow[]=>{const totals=calcTotals(items,discount,gst);const groups=new Map<string,number>();items.forEach(i=>{const hsn=(i.hsn||'').trim()||'—';groups.set(hsn,(groups.get(hsn)||0)+calcLine(i));});const rows=[...groups.entries()].map(([hsn,value])=>{const taxable=totals.subtotal>0?Math.round(totals.taxable*value/totals.subtotal*100)/100:0;return{hsn,taxable,rate:gst,tax:Math.round(taxable*gst)/100};});if(rows.length){const last=rows[rows.length-1];last.taxable=Math.round((last.taxable+totals.taxable-rows.reduce((s,r)=>s+r.taxable,0))*100)/100;last.tax=Math.round((last.tax+totals.tax-rows.reduce((s,r)=>s+r.tax,0))*100)/100;}return rows;};

// Next automatic document number: highest existing prefix-N plus one, so
// manual numbers (e.g. 024) and deletions never cause a duplicate.
export const nextDocNumber=(prefix:string,existing:string[]):string=>{const esc=prefix.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const re=new RegExp('^'+esc+'-(\\d+)$','i');let max=0;existing.forEach(n=>{const m=n.trim().match(re);if(m)max=Math.max(max,parseInt(m[1],10))});return prefix+'-'+String(max+1).padStart(4,'0')};
export const isDuplicateNumber=(number:string,existing:string[]):boolean=>{const n=number.trim().toLowerCase();return n!==''&&existing.some(x=>x.trim().toLowerCase()===n)};
