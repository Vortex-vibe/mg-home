import {describe,expect,it} from 'vitest';
import type {Item} from '../types';
import {calcLine,calcTotals,sqft,toInches} from './calculations';

const item=(area:number,rate:number):Item=>({id:'x',name:'Panel',size:'',qty:1,width:0,height:0,unit:'in',area,rate,amount:0,material:''});

describe('measurement conversion',()=>{
 it('converts supported units to inches',()=>{expect(toInches(12,'in')).toBe(12);expect(toInches(1,'ft')).toBe(12);expect(toInches(2.54,'cm')).toBeCloseTo(1);expect(toInches(25.4,'mm')).toBeCloseTo(1)});
 it('calculates square feet and multiplies by quantity',()=>{expect(sqft(48,24,'in')).toBe(8);expect(sqft(4,2,'ft',2)).toBe(16);expect(sqft(121.92,60.96,'cm')).toBeCloseTo(8)});
 it('clamps negative dimensions to zero',()=>{expect(sqft(-2,24,'in')).toBe(0)});
});

describe('document calculations',()=>{
 it('calculates line amount from area and rate',()=>{expect(calcLine(item(16,250))).toBe(4000)});
 it('applies discount before GST and rounds the grand total to paise',()=>{const t=calcTotals([item(8,250)],100,18);expect(t.subtotal).toBe(2000);expect(t.taxable).toBe(1900);expect(t.tax).toBe(342);expect(t.total).toBe(2242)});
 it('prevents a discount from creating a negative taxable amount',()=>{const t=calcTotals([item(1,20)],100,18);expect(t.taxable).toBe(0);expect(t.total).toBe(0)});
});
