/**
 * Mind to Market CMS — installable edit trigger for immediate social publishing.
 * Paste into a NEW .gs file in the spreadsheet-bound Apps Script project.
 * Script Properties: CM_GITHUB_TOKEN (fine-grained PAT, CM-website only, Actions read/write).
 * Run cmInstallPublishingTriggers once as the spreadsheet owner and authorize.
 * No token belongs in this file or in a spreadsheet cell.
 */
const CM_PUBLISH_SHEET_ID = '1ZRCu4XYHqEmpOCpr1sm4U49Yr9MNXBqfCgJENZKsNYk';
const CM_PUBLISH_ENDPOINT = 'https://api.github.com/repos/c666media/CM-website/actions/workflows/share-previews.yml/dispatches';

function cmRequestSharePublish() {
  const token = PropertiesService.getScriptProperties().getProperty('CM_GITHUB_TOKEN');
  if (!token || !token.trim()) throw new Error('Set CM_GITHUB_TOKEN in Script Properties first.');
  const response = UrlFetchApp.fetch(CM_PUBLISH_ENDPOINT, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + token.trim(),
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    payload: JSON.stringify({ref: 'main'}),
    muteHttpExceptions: true
  });
  const status = response.getResponseCode();
  if (status < 200 || status >= 300) {
    throw new Error('GitHub dispatch failed (HTTP ' + status + '). Check token, repository access and Actions permission.');
  }
  console.log('GitHub preview workflow accepted (HTTP ' + status + '). Deployment is not yet confirmed.');
}

function cmOnArticleEdit(e) {
  if (!e || !e.range || !e.source || e.source.getId() !== CM_PUBLISH_SHEET_ID) return;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== 'Articles' || e.range.getLastRow() < 2) return;
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0]
    .map(v => String(v).trim().toLowerCase());
  const statusCol = headers.indexOf('status') + 1;
  if (!statusCol) throw new Error('Articles status header missing.');
  const publicFields = ['article_id','slug','title','category','excerpt','content','image_url','author','publish_date','featured','status'];
  const firstCol = e.range.getColumn(), lastCol = e.range.getLastColumn();
  if (!headers.some((h,i) => i+1 >= firstCol && i+1 <= lastCol && publicFields.includes(h))) return;
  // Status edits also cover unpublishing, clearing a status, and multi-row pastes.
  if (firstCol <= statusCol && lastCol >= statusCol) {
    cmRequestSharePublish();
    return;
  }
  const firstRow = Math.max(2,e.range.getRow());
  const statuses = sheet.getRange(firstRow,statusCol,e.range.getLastRow()-firstRow+1,1).getDisplayValues();
  if (statuses.some(row => String(row[0]).trim().toLowerCase() === 'published')) cmRequestSharePublish();
}

function cmOnArticleStructureChange(e) {
  if (!e || !e.source || e.source.getId() !== CM_PUBLISH_SHEET_ID) return;
  // Change events have no reliable edited range. Only structural deletions
  // can remove an already-published article without a status edit.
  if (['REMOVE_ROW','REMOVE_COLUMN','REMOVE_GRID'].includes(e.changeType)) cmRequestSharePublish();
}

function cmInstallPublishingTriggers() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!sheet || sheet.getId() !== CM_PUBLISH_SHEET_ID) throw new Error('Open the Mind to Market CMS bound script.');
  // Verify dispatch authorization and publish current CMS state first.
  cmRequestSharePublish();
  const handlers = ['cmOnArticleEdit','cmOnArticleStructureChange'];
  ScriptApp.getProjectTriggers().forEach(t => {
    if (handlers.includes(t.getHandlerFunction())) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('cmOnArticleEdit').forSpreadsheet(sheet).onEdit().create();
  ScriptApp.newTrigger('cmOnArticleStructureChange').forSpreadsheet(sheet).onChange().create();
  console.log('Publishing triggers installed. Existing unrelated triggers preserved.');
}
