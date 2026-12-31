import {createClient,type SupabaseClient} from '@supabase/supabase-js'; import type {Business,Data} from '../types';
const key='mg-home-interior-data-v1';
export const supabase:SupabaseClient|null=import.meta.env.VITE_SUPABASE_URL&&import.meta.env.VITE_SUPABASE_ANON_KEY?createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY):null;
// Real company/bank details from the owner's previous tax invoice (bill 24).
// These are defaults only: every field stays editable in Settings.
export const defaultBusiness:Business={name:'MG HOME INTERIORS',owner:'Murari Sharma',phone:'8884897780',email:'murarisharma193@gmail.com',address:'135/1 JP Nagar 7th phase, kothanur Nayodhaya Nagar-8th phase, Bengaluru, Karnataka 560076',gstin:'',pan:'',gst:18,currency:'INR',qPrefix:'QTN',iPrefix:'INV',numberingMode:'automatic',bankName:'',accountHolder:'',accountNumber:'',ifsc:'',bankBranch:'',upiId:'',logo:''};
// Fill any blank saved field from the real-bill defaults so existing workspaces
// get the prefilled details too; values the owner already entered are kept.
export function withBusinessDefaults(b:Partial<Business>|undefined):Business{const merged={...defaultBusiness,...(b||{})};(Object.keys(defaultBusiness) as (keyof Business)[]).forEach(k=>{const v=merged[k];if(v===''||v===undefined||v===null||(k==='name'&&v==='My Business'))(merged as Record<string,unknown>)[k]=defaultBusiness[k];});return merged;}
export const initialData:Data={customers:[],docs:[],payments:[],work:[],business:defaultBusiness};
export function loadData():Data{try{const raw=localStorage.getItem(key);if(!raw)return initialData;const d=JSON.parse(raw);return{...initialData,...d,business:withBusinessDefaults(d.business)};}catch{return initialData;}}
export function saveData(d:Data){localStorage.setItem(key,JSON.stringify(d));} export const localMode=!supabase;
