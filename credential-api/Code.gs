// Paste into a standalone Google Apps Script project. Do not publish the spreadsheet.
// Configure REGISTRY_ID in Script Properties. Production never reads Test Records.
const HEADERS=['Certificate ID','Recipient Name','Credential Type','Designation / Programme','Department','Start Date','End Date','Issue Date','Expiry Date','Credential Status','Issued By'];
const ID_PATTERN=/^(?:CM\/INT\/2026\/156793|CM\/(?:INT|EXP|TRN|WKS|ACH|REC)\/[0-9]{4}\/[A-Z0-9]{8})$/;
const CATEGORY_CODES={'Internship Completion Certificate':'INT','Employment Experience Certificate':'EXP','Training Completion Certificate':'TRN','Workshop Participation Certificate':'WKS','Professional Achievement Certificate':'ACH','Employee Recognition Certificate':'REC'};
function json_(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);}
function registry_(){const id=PropertiesService.getScriptProperties().getProperty('REGISTRY_ID');if(!id)throw Error('Missing configuration');return SpreadsheetApp.openById(id);}
function dateKey_(value,tz){if(!(value instanceof Date)||isNaN(value.getTime()))throw Error('Invalid date');return Utilities.formatDate(value,tz,'yyyy-MM-dd');}
function lookup_(book,tab,id,now){
 const sh=book.getSheetByName(tab);if(!sh)throw Error('Missing registry');
 const headers=sh.getRange(1,1,1,11).getDisplayValues()[0];if(HEADERS.some((h,i)=>headers[i]!==h))throw Error('Schema mismatch');
 if(sh.getLastRow()<2)return {status:'not_found'};
 const matches=sh.getRange(2,1,sh.getLastRow()-1,1).createTextFinder(id).matchEntireCell(true).matchCase(false).findAll();
 if(matches.length===0)return {status:'not_found'};
 if(matches.length!==1)return {status:'unavailable'};
 const range=sh.getRange(matches[0].getRow(),1,1,11),raw=range.getValues()[0],v=range.getDisplayValues()[0];
 const status=v[9].trim().toLowerCase(),tz=book.getSpreadsheetTimeZone(),today=dateKey_(now,tz);
 if(status==='pending'||!status||String(v[1]).startsWith('[TEST RECORD]')&&tab==='Credential Registry')return {status:'not_found'};
 if(status==='revoked')return {status:'revoked'};
 if(status==='expired')return {status:'expired'};
 if(status!=='active')return {status:'unavailable'};
 if(!v[1].trim()||!v[2].trim()||v[10].trim()!=='Corceptive Media'||!raw[7])return {status:'unavailable'};
 if(CATEGORY_CODES[v[2]]!==id.split('/')[1]||dateKey_(raw[7],tz).slice(0,4)!==id.split('/')[2])return {status:'unavailable'};
 if(dateKey_(raw[7],tz)>today)return {status:'not_found'};
 if(raw[8]!==''&&dateKey_(raw[8],tz)<today)return {status:'expired'};
 return {status:'active',credential:{certificateId:id,recipientName:v[1],credentialType:v[2],programme:v[3],department:v[4],startDate:v[5],endDate:v[6],issueDate:v[7],expiryDate:v[8],issuer:v[10]}};
}
function doGet(e){try{const id=String(e&&e.parameter&&e.parameter.id||'').trim().toUpperCase();if(!ID_PATTERN.test(id))return json_({status:'invalid'});
 // Coarse global quota guard; not a substitute for an edge/IP rate limiter.
 const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return json_({status:'unavailable'});
 try{const cache=CacheService.getScriptCache(),key='minute:'+Math.floor(Date.now()/60000),count=Number(cache.get(key)||0);if(count>=120)return json_({status:'unavailable'});cache.put(key,String(count+1),90);}finally{lock.releaseLock();}
 return json_(lookup_(registry_(),'Credential Registry',id,new Date()));
 }catch(err){console.error('Credential lookup failed');return json_({status:'unavailable'});}}
function testRegistry(){const book=registry_(),now=new Date();const cases=[['CM/INT/2026/X7K9P2Q8','active'],['CM/TRN/2026/M4N8R5T1','expired'],['CM/WKS/2026/W9B3H6L2','revoked'],['CM/INT/2026/00000000','not_found']];for(const [id,status] of cases){const r=lookup_(book,'Test Records',id,now);if(r.status!==status)throw Error('QA mismatch: '+id);if(lookup_(book,'Credential Registry',id,now).status!=='not_found')throw Error('Test record exists in production');}console.log('QA passed');}
// Set the row number below, then run issueCredentialId from the editor.
function issueCredentialId(){const row=3;console.log(assignCertificateId(row));}
function assignCertificateId(row){
 if(!Number.isInteger(row)||row<2)throw Error('Specify a valid row');
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
 const book=registry_(),sh=book.getSheetByName('Credential Registry'),cell=sh.getRange(row,1);
 if(cell.getValue())throw Error('Existing ID cannot be replaced');
 const v=sh.getRange(row,1,1,10).getValues()[0],category=CATEGORY_CODES[String(v[2]).trim()];
 if(!String(v[1]).trim()||!category||!v[7])throw Error('Recipient, credential type and issue date required');
 const year=dateKey_(v[7],book.getSpreadsheetTimeZone()).slice(0,4);
 let id;
 do{
 // Take 48 random UUID bits, reject values outside a multiple of 36^8.
 const limit=36**8;let n;
 do{n=parseInt(Utilities.getUuid().replace(/-/g,'').slice(0,12),16);}while(n>=Math.floor(2**48/limit)*limit);
 id='CM/'+category+'/'+year+'/'+(n%limit).toString(36).toUpperCase().padStart(8,'0');
 }while(['Credential Registry','Test Records'].some(tab=>{const s=book.getSheetByName(tab);return s&&s.getRange(1,1,Math.max(2,s.getLastRow()),1).createTextFinder(id).matchEntireCell(true).matchCase(false).findNext();}));
 cell.setValue(id);sh.getRange(row,16).setValue(new Date());SpreadsheetApp.flush();return id;
 }finally{lock.releaseLock();}
}
