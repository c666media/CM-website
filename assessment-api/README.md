# Assessment API deployment (separate from existing Careers and credential APIs)
1. Create a NEW standalone project at https://script.google.com/home/projects/create . Do not replace any existing Apps Script.
2. Paste assessment-api/Code.gs into Code.gs.
3. In Project Settings > Script Properties add ASSESSMENT_CMS_ID with the existing Careers CMS spreadsheet ID. Keep the sheet Restricted.
4. Run testAssessmentFeed and authorize spreadsheet read access. Expect "Assessment feed OK: 5 published items." if the seed data is unchanged.
5. Deploy > New deployment > Web app > Execute as Me > Who has access Anyone. Copy the /exec URL.
6. Set window.CM_ASSESSMENT_API in assessment/config.js to the deployed URL. Test /exec and the catalogue/detail in browser before merging the staged branch.
7. Payments remain disabled until status Open, publish TRUE, payment_enabled TRUE, positive fee, supported currency and a real HTTPS PayPal link on paypal.com/paypal.me. The example.invalid placeholder is never returned to the browser. No payment verification or auto-issuance is implemented.
8. The API reads only Assessments, returns whitelisted public fields, hides Draft and Closed and excludes duplicate IDs/slugs. Do not put private candidate data or confidential assessment material in this CMS. New assessment fields can be edited without further GitHub changes; no payment link is a secret. Only authorized staff should edit payment links.
9. Register interest email precedes payment; the website does not verify email registration or payment. Confirm both manually before sending briefs.
