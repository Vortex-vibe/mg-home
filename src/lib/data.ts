import {createClient,type SupabaseClient} from '@supabase/supabase-js'; import type {Data} from '../types';
const key='mg-home-interior-data-v1';
export const supabase:SupabaseClient|null=import.meta.env.VITE_SUPABASE_URL&&import.meta.env.VITE_SUPABASE_ANON_KEY?createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY):null;
export const initialData:Data={customers:[],docs:[],payments:[],work:[],business:{name:'My Business',owner:'',phone:'',email:'',address:'',gstin:'',gst:18,currency:'INR',qPrefix:'QTN',iPrefix:'INV',bankName:'',accountHolder:'',accountNumber:'',ifsc:'',upiId:''}};
export function loadData():Data{try{const raw=localStorage.getItem(key);if(!raw)return initialData;const d=JSON.parse(raw);return{...initialData,...d,business:{...initialData.business,...d.business}};}catch{return initialData;}}
export function saveData(d:Data){localStorage.setItem(key,JSON.stringify(d));} export const localMode=!supabase;
