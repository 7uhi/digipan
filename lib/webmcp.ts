import { type Item, today, validateItem } from './pantry';
type Tool = {name:string;description:string;inputSchema:object;annotations:{readOnlyHint:boolean;untrustedContentHint:boolean};execute:(input:unknown)=>unknown};
type Context = {registerTool:(tool:Tool,options:{signal:AbortSignal})=>void|Promise<void>};
export function registerPantryTools(actions:{list:()=>Item[];add:(item:Item)=>boolean}) {
  const context=(document as Document & {modelContext?:Context}).modelContext;
  if (!context?.registerTool) return;
  const lifecycle=new AbortController();
  const tools:Tool[]=[
    {name:'list_pantry_items',description:'Read the pantry saved on this device, including purchase and estimated target dates.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:true},execute:()=>({items:actions.list()})},
    {name:'add_pantry_item',description:'Save a separate grocery purchase to the pantry on this device. Dates use YYYY-MM-DD; target dates are estimates.',inputSchema:{type:'object',properties:{name:{type:'string'},quantity:{type:'number',exclusiveMinimum:0},unit:{type:'string'},location:{type:'string',enum:['Fridge','Freezer','Pantry']},purchased:{type:'string'},target:{type:'string'}},required:['name','quantity','unit','location','purchased','target'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},execute:(input)=>{
      if (!input || typeof input!=='object') throw new Error('An item is required.');
      const value=input as Record<string,unknown>;
      const item={name:value.name,quantity:value.quantity,unit:value.unit,location:value.location,purchased:value.purchased,target:value.target,id:crypto.randomUUID()};
      validateItem(item);
      if(item.purchased>today()) throw new Error('Purchase date cannot be in the future.');
      if(!actions.add(item)) throw new Error('The item could not be saved.');
      return {id:item.id,status:'saved'};
    }},
  ];
  for(const tool of tools){try{void Promise.resolve(context.registerTool(tool,{signal:lifecycle.signal})).catch(()=>{});}catch{/* Unsupported draft API must not interrupt the pantry. */}}
  return ()=>lifecycle.abort();
}
