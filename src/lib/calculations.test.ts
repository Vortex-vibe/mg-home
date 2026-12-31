import {describe,expect,it} from 'vitest';
import type {Item} from '../types';
import {calcLine,calcTotals,sqft,today,toInches} from './calculations';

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
