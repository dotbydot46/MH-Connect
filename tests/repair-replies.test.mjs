import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {repairReference,repairDraft,repairOutcome,screenIssue} from '../enquiry.mjs';
const ref='MHC-20270101-AB1234';
const data={brand:'Samsung',model:'Galaxy S24 Ultra',model_code:'SM-S928B',request_type:'Fitted repair',
 issue:screenIssue,screen_type:'OLED',frame_option:'With frame',network_variant:'5G',phone:'07700900000',
 email:'private@example.invalid',message:'SECRET-NOTE',name:'PRIVATE-NAME'};
const code=new Function('$input',readFileSync(new URL('../automation/repair-replies.js', import.meta.url),'utf8'));
const run=(over={})=>code({all:()=>[{json:{body:{...data,reference:ref,repair_issue:data.issue,device_model:'Samsung Galaxy S24 Ultra',...over}}}]})[0].json;
test('retries share a reference while distinct requests rotate it',()=>{
 const form={dataset:{}},a=repairReference(form,data);
 assert.equal(a,repairReference(form,{...data,message:'Other text'}));
 const b=repairReference(form,{...data,issue:'Battery replacement enquiry'});
 assert.notEqual(a,b);
 assert.notEqual(b,repairReference(form,{...data,request_type:'Part only'}));
});
test('WhatsApp has a reference, optional date and no personal fields',()=>{
 const msg=repairDraft({...data,visit:'2027-02-01'},ref);
 assert.ok(msg.includes(ref)&&msg.includes('2027-02-01'));
 assert.doesNotMatch(msg,/PRIVATE|SECRET|07700|@/);
 assert.doesNotMatch(repairDraft({...data,model:'other',otherModel:'07700900000'},ref),/07700/);
});
test('only the matching saved response confirms receipt',async()=>{
 const status=(obj)=>repairOutcome(Response.json(obj),ref);
 assert.equal(await status({saved:true,reference:ref}),'saved');
 assert.equal(await status({saved:true,reference:'wrong'}),'failed');
 assert.equal(await status({success:false}),'failed');
 assert.equal(await status({message:'started'}),'pending');
 assert.equal(await repairOutcome(new Response(null,{status:204}),ref),'pending');
 assert.equal(await repairOutcome(new Response(null,{status:503}),ref),'failed');
});
test('staff drafts contain no customer contact details or fault notes',()=>{
 const x=run();
 assert.match(x.supplier_draft,/SM-S928B.*OLED.*With frame/);
 assert.doesNotMatch(JSON.stringify(x),/PRIVATE|SECRET|07700|@/);
 assert.equal(x.approval_required,true);
 assert.doesNotMatch(x.supplier_draft,/AB1234/);
});
test('unknown devices, missing codes and diagnostics wait for staff',()=>{
 for(const change of [{device_model:'Other 07700900000'},{model_code:''},{repair_issue:'Diagnostic enquiry'}])
  assert.equal(run(change).supplier_draft,'');
 assert.throws(()=>run({reference:'bad'}));
});
test('battery enquiries omit screen options and free text',()=>{
 const x=run({repair_issue:'Battery replacement enquiry',network_variant:'PRIVATE-NAME'});
 assert.match(x.supplier_draft,/battery/);
 assert.doesNotMatch(x.supplier_draft,/frame|OLED|PRIVATE/);
});
