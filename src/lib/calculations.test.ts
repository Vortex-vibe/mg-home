import {describe,expect,it} from 'vitest';
import type {Item} from '../types';
import {amountInWords,calcLine,calcTotals,isDuplicateNumber,nextDocNumber,sqft,taxSummary,today,toInches} from './calculations';

const item=(area:number,rate:number):Item=>({id:'x',name:'Panel',size:'',qty:1,width:0,height:0,unit:'in',area,rate,amount:0,material:''});

describe('measurement conversion',()=>{
 it('converts supported units to inches',()=>{expect(toInches(12,'in')).toBe(12);expect(toInches(1,'ft')).toBe(12);expect(toInches(2.54,'cm')).toBeCloseTo(1);expect(toInches(25.4,'mm')).toBeCloseTo(1)});
 it('calculates square feet and multiplies by quantity',()=>{expect(sqft(48,24,'in')).toBe(8);expect(sqft(4,2,'ft',2)).toBe(16);expect(sqft(121.92,60.96,'cm')).toBeCloseTo(8)});
 it('clamps negative dimensions to zero',()=>{expect(sqft(-2,24,'in')).toBe(0)});
});

describe('document calculations',()=>{
 it('calculates line amount from area and rate',()=>{expect(calcLine(item(16,250))).toBe(4000)});
 it('uses an entered manual amount without dimensions or a rate',()=>{const manual={...item(0,0),name:'Installation',amount:2500,calculationMode:'manual' as const};expect(calcLine(manual)).toBe(2500)});
 it('adds manual and automatic items in the same document',()=>{const wardrobe={...item(60,250),amount:15000,calculationMode:'automatic' as const};const install={...item(0,0),name:'Installation',amount:2500,calculationMode:'manual' as const};const transport={...item(0,0),name:'Transport',amount:1000,calculationMode:'manual' as const};expect(calcTotals([wardrobe,install,transport],0,0).total).toBe(18500)});
 it('keeps existing automatic amounts independent of manual entries',()=>{const auto=item(8,250);const manual={...item(0,0),amount:1000,calculationMode:'manual' as const};expect(calcLine(auto)).toBe(2000);expect(calcLine(manual)).toBe(1000)});
 it('applies discount before GST and rounds the grand total to paise',()=>{const t=calcTotals([item(8,250)],100,18);expect(t.subtotal).toBe(2000);expect(t.taxable).toBe(1900);expect(t.tax).toBe(342);expect(t.total).toBe(2242)});
 it('splits 18% GST into CGST 9% and SGST 9% automatically',()=>{const t=calcTotals([item(40,250)],0,18);expect(t.subtotal).toBe(10000);expect(t.cgstRate).toBe(9);expect(t.sgstRate).toBe(9);expect(t.cgst).toBe(900);expect(t.sgst).toBe(900);expect(t.tax).toBe(1800);expect(t.total).toBe(11800)});
 it('prevents a discount from creating a negative taxable amount',()=>{const t=calcTotals([item(1,20)],100,18);expect(t.taxable).toBe(0);expect(t.total).toBe(0)});
});

describe('today',()=>{
 it('uses the local calendar date, not UTC',()=>{expect(today(new Date(2026,11,29,0,30))).toBe('2026-12-29');expect(today(new Date(2026,0,5,23,59))).toBe('2026-01-05')});
});

describe('real tax invoice helpers',()=>{
 it('writes the total amount in words like the real bill',()=>{expect(amountInWords(29500)).toBe('Twenty-nine thousand five hundred only');expect(amountInWords(4500)).toBe('Four thousand five hundred only');expect(amountInWords(11800)).toBe('Eleven thousand eight hundred only');expect(amountInWords(0)).toBe('Zero only')});
 it('uses Indian lakh/crore wording and paise',()=>{expect(amountInWords(125000)).toBe('One lakh twenty-five thousand only');expect(amountInWords(100.50)).toBe('One hundred and fifty paise only')});
 it('groups the HSN/SAC tax summary and totals the tax',()=>{const a={...item(0,0),name:'Repairing work',amount:25000,calculationMode:'manual' as const,hsn:'94035090'};const rows=taxSummary([a],0,18);expect(rows).toEqual([{hsn:'94035090',taxable:25000,rate:18,tax:4500}])});
 it('shares discount across HSN groups without losing paise',()=>{const a={...item(0,0),amount:1000,calculationMode:'manual' as const,hsn:'998311'};const b={...item(0,0),amount:2000,calculationMode:'manual' as const,hsn:'94035090'};const rows=taxSummary([a,b],300,18);expect(rows.reduce((s,r)=>s+r.taxable,0)).toBe(2700);expect(rows.reduce((s,r)=>s+r.tax,0)).toBe(486)});
});

describe('invoice numbering manual/automatic',()=>{
 it('automatic numbering continues after the highest existing number',()=>{expect(nextDocNumber('INV',[])).toBe('INV-0001');expect(nextDocNumber('INV',['INV-0001','INV-0003'])).toBe('INV-0004')});
 it('manual numbers do not break or duplicate automatic numbering',()=>{expect(nextDocNumber('INV',['024','INV-0002'])).toBe('INV-0003');expect(nextDocNumber('QTN',['INV-0009'])).toBe('QTN-0001')});
 it('detects a duplicate manual number',()=>{expect(isDuplicateNumber('024',['024'])).toBe(true);expect(isDuplicateNumber(' 024 ',['024'])).toBe(true);expect(isDuplicateNumber('025',['024'])).toBe(false);expect(isDuplicateNumber('',['024'])).toBe(false)});
});
