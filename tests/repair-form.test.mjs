import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {repairReference,repairDraft,samsungRequest,repairOutcome} from '../enquiry.mjs';
test('form timeout, retry, acknowledgement and confirmed save use one reference',async()=>{
 const src=readFileSync(new URL('../script.js',import.meta.url),'utf8');
 const selector='document.querySelectorAll("[data-repair-form]")';
 const handler=src.slice(src.indexOf(selector),src.indexOf('whatsappForms.forEach(',src.indexOf(selector)));
 let send,reset=0,leads=0,status,links;
 const calls=[];
 const noop=()=>{};
 const form={dataset:{},reportValidity:()=>true,reset:()=>reset++,addEventListener:(_,fn)=>send=fn};
 const values={brand:'Samsung',model:'Galaxy S24 Ultra',model_code:'SM-S928B',request_type:'Part only',
    issue:'Screen replacement enquiry',frame_option:'With frame',screen_type:'OLED',network_variant:'5G',
    visit:'2027-02-01',name:'Private',phone:'07700900000',message:'Secret info'};
 vm.runInNewContext(handler,{
  document:{querySelectorAll:()=>[form]},FormData:class {constructor(){return new Map(Object.entries(values))}},
  repairReference,repairDraft,samsungRequest,repairOutcome,URLSearchParams,
  enquiryGuardMessage:noop,validateEnquiryDetails:noop,WHATSAPP_NUMBER:'0',enquiryMailto:noop,
  setFormBusy:noop,showEnquiryStatus:(_,ref,msg,state)=>status=state,hideEnquiryFallback:noop,
  showEnquiryFallback:(_,x)=>links=x,escapeHtml:x=>x,REPAIR_LEAD_ENDPOINT:'mock',armEnquiryForm:noop,
  startEnquiryCooldown:noop,trackGenerateLead:()=>leads++,mhTrack:noop,
  fetchWithTimeout:async(_,options)=>{
   const p=Object.fromEntries(options.body);calls.push(p);
   if(calls.length===1)throw Error('timeout');
   return Response.json(calls.length===2?{message:'started'}:{reference:p.reference,saved:true});
  }
 });
 for(const expected of ['error','warning','success']){
  await send({preventDefault:noop});assert.equal(status,expected);
  assert.doesNotMatch(decodeURIComponent(links.whatsappUrl),/07700900000|Secret info|Private/);
  assert.equal(reset,expected==='success'?1:0);
 }
 assert.equal(new Set(calls.map(x=>x.reference)).size,1);
 assert.equal(leads,1);
 assert.equal(calls[0].preferred_date,values.visit);
 assert.equal(calls[0].request_type,'Part only');
});
test('manual workflow JSON uses the checked generator and contains no sending nodes',()=>{
 const read=name=>readFileSync(new URL('../automation/'+name,import.meta.url),'utf8').trim();
 const flow=JSON.parse(read('repair-drafts-demo.json'));
 assert.equal(flow.active,false);
 assert.deepEqual(flow.nodes.map(n=>n.type),['n8n-nodes-base.manualTrigger','n8n-nodes-base.code','n8n-nodes-base.code']);
 assert.equal(flow.nodes[2].parameters.jsCode.trim(),read('repair-replies.js'));
 const rows=new Function(flow.nodes[1].parameters.jsCode)();
 const result=new Function('$input',flow.nodes[2].parameters.jsCode)({all:()=>rows});
 assert.equal(result[0].json.approval_required,true);
});