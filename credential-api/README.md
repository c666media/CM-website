# Credential registry deployment
Do not merge until the API is deployed and browser-tested. Keep the spreadsheet Restricted; never expose its ID in frontend code. The Apps Script source is a template, not an active deployment.

1. In script.google.com create a standalone project; paste Code.gs from this directory.
2. Under Project Settings > Script Properties set REGISTRY_ID to the private spreadsheet ID. Set the spreadsheet and script timezone to Asia/Kolkata if that is the intended issuance timezone.
3. Run testRegistry in the editor and authorize spreadsheet access. It checks all three fictional records and confirms they are excluded from production. The active test requires a valid issue date stored as a date.
4. Deploy > New deployment > Web app, execute as yourself, access Anyone (if your Workspace permits). The spreadsheet remains private.
5. Put the resulting HTTPS /exec URL in verify/verify.js API constant. Test fetch from the actual site origin, including Google redirects and CORS; if blocked, use a trusted server-side proxy rather than disabling security.
6. Verify active/expired/revoked/not-found/invalid/error states, mobile layout, direct QR links, private field exclusion, duplicate rejection, and test isolation. Use a separate staging deployment for test records; never expose Test Records in production.
7. After approval, merge and add a Credential Verification footer link to the production website. The page is noindex; do not add credential URLs to sitemap.
8. Print QR codes encoding https://corceptivemedia.com/verify/?id= followed by each issued ID. No third-party QR service should receive real IDs without approval.

## Operational limits
The coarse global Apps Script quota guard is best effort and does not provide per-IP abuse prevention. For higher volume use an edge proxy with rate limiting. Public verification reveals approved active credential fields to anyone who has the ID; obtain recipient consent and avoid listing IDs publicly. Revoked/expired records return status only. Pending records are treated as not found. New IDs use CM/CATEGORY/YYYY/XXXXXXXX with eight UUID-derived base36 characters. Only CM/INT/2026/156793 is accepted as a six-digit exception. Assigning IDs is manual via issueCredentialId (edit its row number first), not a live installed trigger. Redeploy the existing web app as a new version to retain its URL. Sheet owners can still edit IDs; protect issued rows operationally. No personal records are included in this repository.
