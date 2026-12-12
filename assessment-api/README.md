# Assessment API deployment (separate from existing Careers and credential APIs)
1. Create a NEW standalone project at https://script.google.com/home/projects/create . Do not replace any existing Apps Script.
2. Paste assessment-api/Code.gs into Code.gs.
3. In Project Settings > Script Properties add ASSESSMENT_CMS_ID with the existing Careers CMS spreadsheet ID. Keep the sheet Restricted.
4. Run testAssessmentFeed and authorize spreadsheet read access. Expect "Assessment feed OK: 15 published items." if current catalogue data is unchanged.
5. Deploy > New deployment > Web app > Execute as Me > Who has access Anyone. Copy the /exec URL.
6. Set window.CM_ASSESSMENT_API in assessment/config.js to the deployed URL. Test /exec and the catalogue/detail in browser before merging the staged branch.
7. Assessment payments are arranged privately by email only. The public API always returns payment_enabled=false and an empty payment_url, regardless of the legacy sheet columns. Keep these columns blank/false. No payment verification or auto-issuance is implemented.
8. The API reads only Assessments, returns whitelisted public fields, hides Draft and Closed and excludes duplicate IDs/slugs. Do not put private candidate data or confidential assessment material in this CMS. Edit displayed fees in the Assessments tab only. Never store private payment links in the public CMS.
9. Register interest email precedes payment; the website does not verify email registration or payment. Confirm both manually before sending briefs.
