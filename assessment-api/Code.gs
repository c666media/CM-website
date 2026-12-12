// Separate standalone Apps Script. Never replace Careers or credential verification code.
const ASSESSMENT_FIELDS = ['assessment_id','slug','title','skill_area','short_description','full_description','deliverables','duration','experience_level','eligibility','assessment_mode','status','publish','featured','display_order','currency','assessment_fee','payment_url','payment_enabled','registration_email','evaluation_turnaround','certification_type'];
const PUBLIC_FIELDS = ['assessment_id','slug','title','skill_area','short_description','full_description','deliverables','duration','experience_level','eligibility','assessment_mode','status','featured','display_order','currency','assessment_fee','registration_email','evaluation_turnaround','certification_type'];
function assessmentBool_(v){return v===true||String(v).trim().toUpperCase()==='TRUE';}
function assessmentPayment_(v){const s=String(v||'').trim();return /^https:\/\/(?:www\.)?(?:paypal\.com|paypal\.me)\/[A-Za-z0-9][A-Za-z0-9._~!$&'()*+,;=:@%/?#-]*$/i.test(s)?s:'';}
function assessmentRows_(){
 const id=PropertiesService.getScriptProperties().getProperty('ASSESSMENT_CMS_ID');if(!id)throw Error('Missing ASSESSMENT_CMS_ID');
 const sheet=SpreadsheetApp.openById(id).getSheetByName('Assessments');if(!sheet)throw Error('Missing Assessments tab');
 const last=sheet.getLastRow();if(last<1)return [];
 const raw=sheet.getRange(1,1,last,ASSESSMENT_FIELDS.length).getValues();
 if(ASSESSMENT_FIELDS.some((f,i)=>String(raw[0][i]).trim()!==f))throw Error('Unexpected assessment headers');
 const rows=raw.slice(1).map(r=>Object.fromEntries(ASSESSMENT_FIELDS.map((f,i)=>[f,r[i]])));
 const ids={},slugs={};rows.forEach(r=>{const i=String(r.assessment_id).trim(),s=String(r.slug).trim();ids[i]=(ids[i]||0)+1;slugs[s]=(slugs[s]||0)+1;});
 return rows.filter(r=>assessmentBool_(r.publish)&&['Open','Upcoming'].includes(String(r.status).trim())&&/^ASM-[0-9]+$/.test(String(r.assessment_id).trim())&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(r.slug).trim())&&ids[String(r.assessment_id).trim()]===1&&slugs[String(r.slug).trim()]===1&&String(r.title).trim()&&String(r.short_description).trim()).map(r=>{
 const o={};PUBLIC_FIELDS.forEach(f=>o[f]=String(r[f]??'').trim());o.featured=assessmentBool_(r.featured);o.display_order=Number(r.display_order)||9999;
 const fee=Number(r.assessment_fee),currency=String(r.currency).trim().toUpperCase();
 o.currency=/^[A-Z]{3}$/.test(currency)&&['USD','INR','GBP','EUR','AED','CAD','AUD','SGD'].includes(currency)?currency:'';
 o.assessment_fee=String(r.assessment_fee).trim()&&Number.isFinite(fee)&&fee>0&&o.currency?fee:null;
 o.registration_email=/^[A-Za-z0-9._%+-]+@corceptivemedia\.com$/i.test(o.registration_email)?o.registration_email:'support@corceptivemedia.com';
 const url=assessmentPayment_(r.payment_url);o.payment_enabled=o.status==='Open'&&assessmentBool_(r.payment_enabled)&&o.assessment_fee!==null&&!!url;o.payment_url=o.payment_enabled?url:'';
 return o;
 }).sort((a,b)=>Number(b.featured)-Number(a.featured)||a.display_order-b.display_order||a.title.localeCompare(b.title));
}
function doGet(e){let payload;try{payload={ok:true,items:assessmentRows_()};}catch(err){console.error('Assessment feed unavailable');payload={ok:false,error:'Assessment catalogue unavailable'};}const callback=String(e&&e.parameter&&e.parameter.callback||'');const json=JSON.stringify(payload).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');if(callback==='cmAssessmentCallback')return ContentService.createTextOutput(callback+'('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);}
function testAssessmentFeed(){const items=assessmentRows_();if(items.some(x=>x.payment_enabled&&!x.payment_url))throw Error('Payment guard failed');console.log('Assessment feed OK: '+items.length+' published items.');}
