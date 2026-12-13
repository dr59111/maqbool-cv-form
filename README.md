# UK CV Builder

A dependency-free HTML/JavaScript CV workflow for GitHub Pages, with a Google Apps Script endpoint that records consented submissions in a private Google Sheet and sends an email notification.

## Project files

- `index.html` — public client-facing form and live CV preview.
- `apps-script/Code.gs` — server-side Google Apps Script web app. Copy this into the Apps Script editor attached to your private Sheet.

No build command, package manager, API key or private credential is needed in the GitHub repository.

## Features retained

- Six guided steps, progress indicator and live UK-style CV preview.
- Add, edit, remove and reorder employment, qualifications and skills.
- Browser-local autosave and migration from the previous form where possible.
- Plain-text download, browser print / Save as PDF, optional copy tools.
- Explicit consent plus a second confirmation before sending.
- Submission lock, request ID for duplicate retry handling, error message and retry without clearing local answers.
- No analytics, tracking pixels, external fonts or unrelated data collection.

## 1. Create your private Google Sheet

1. Sign in to the Google account that should own the submissions.
2. Visit https://sheets.google.com and create a **Blank spreadsheet**.
3. Give it a clear name, for example **Maqbool CV Form Submissions**.
4. Keep it private. Do not use **Share → Anyone with the link**. Only your own account and trusted people you deliberately add should have access.
5. Copy the spreadsheet ID from its URL. It is the long part between `/d/` and `/edit`:
   `https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit`
6. You do not need to create columns manually. The Apps Script creates the `CV Submissions` tab and its headings on the first valid submission.

## 2. Add the Apps Script code

1. In the Sheet, open **Extensions → Apps Script**.
2. The Apps Script editor opens in a new tab. Select the default `Code.gs` file.
3. Delete the starter function and paste the complete contents of this repository file: [apps-script/Code.gs](https://github.com/dr59111/maqbool-cv-form/blob/main/apps-script/Code.gs).
4. Click **Save** and name the Apps Script project, for example **Maqbool CV Form Receiver**.

### Add private configuration (not in GitHub)

1. In Apps Script, open **Project Settings** (gear icon).
2. Find **Script Properties**, then click **Add script property**.
3. Add these properties:

| Property | Value |
|---|---|
| `SPREADSHEET_ID` | The ID copied from your private Google Sheet |
| `NOTIFICATION_EMAIL` | Your real email address for notifications |
| `SHEET_TAB_NAME` | `CV Submissions` (optional; this is the default) |

4. Save the properties. Do not paste these values into `index.html`, GitHub, a public issue, or a chat.

The email in the original request was a placeholder (`[YOUR EMAIL ADDRESS]`), so it has not been inserted. Enter your actual notification email only in Script Properties.

## 3. Deploy the Apps Script web app

1. In Apps Script, click **Deploy → New deployment**.
2. Click the gear beside **Select type** and choose **Web app**.
3. Set **Execute as** to **Me** (your account).
4. Set **Who has access** to **Anyone**. This is required because applicants are not signed in to your Google account. Google may show a warning or require authorisation.
5. Click **Deploy**.
6. Review and approve the requested Google permissions. The script needs access to the selected spreadsheet and permission to send email on your behalf.
7. Copy the Web app URL ending in `/exec`. It should look like:
   `https://script.google.com/macros/s/DEPLOYMENT_ID/exec`

Do not use the test deployment URL ending in `/dev` for the public website.

### Important public-endpoint warning

Anyone who obtains the `/exec` URL can attempt to send data to the script. The endpoint is public and is **not a password or secret**. The script includes basic field checks, a hidden honeypot, a maximum payload size, a per-contact rate limit (email when supplied, otherwise phone) and duplicate-request handling. These measures reduce casual abuse; they do not eliminate spam, automated attacks, quota exhaustion or deliberate misuse. Monitor your Sheet and Apps Script execution log. If abuse occurs, disable the deployment and investigate before re-enabling it.

The script runs as you, so accepted requests use your Google authorisation and can consume your Apps Script, Sheets and Gmail/MailApp quotas. Keep the Sheet private, secure your Google account with two-step verification, and only grant Sheet access to people who need it.

## 4. Connect the website to the web app

1. Open [index.html in GitHub](https://github.com/dr59111/maqbool-cv-form/blob/main/index.html).
2. Click the pencil icon to edit.
3. Find the `CONFIG` object near the beginning of the script:
   ```js
   const CONFIG = {
     appsScriptEndpoint: '',
     formOwnerLabel: 'the CV form owner'
   };
   ```
4. Paste your deployed `/exec` URL between the empty quotes. Example:
   ```js
   appsScriptEndpoint: 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec',
   ```
5. Commit the change to the `main` branch.
6. Wait for GitHub Pages to deploy the updated site.

The URL is necessarily visible in the public page source. Do not put your Sheet ID, notification email, password, verification code or other private configuration in the website.

## 5. How cross-origin submission works

A normal JavaScript `fetch()` call to Apps Script often cannot read the response because of browser cross-origin (CORS) restrictions and Google's redirects. This website therefore submits a standard HTML form to a hidden iframe, rather than relying on a cross-origin JSON `fetch()`. The Apps Script returns a small HTML response that posts a request-specific result message back to the parent page using `postMessage`.

The browser displays success only after it receives a matching confirmation message from the Apps Script response. A 75-second timeout or server-reported failure is shown as unconfirmed/failed, and the client's local answers remain saved for retry.

This pattern avoids the usual CORS preflight problem, but it is still dependent on Google's web-app redirect/iframe behaviour, browser privacy settings, extensions and network conditions. It has **not been integration-tested against your deployed Google account**. If no confirmation arrives, the Sheet may or may not already contain the row. The Apps Script uses the request ID to avoid adding a second row when the same form request is retried. Check the Sheet before asking an applicant to submit again.

A successful Apps Script response means the row was recorded and Google accepted the MailApp send operation. It cannot prove that the notification reached the recipient's Inbox rather than Spam, Promotions or a mail-delivery rejection.

## 6. Test before sharing the form

Use your own non-sensitive test details (for example, name `Test Applicant`, email address you control, and fictional work history).

1. Open the published form and complete the steps.
2. Review the preview, tick consent and confirm submission.
3. Wait for the on-page confirmation.
4. Open the private Sheet. A `CV Submissions` tab should appear with a new row, timestamp, request ID, candidate details, CV text, JSON form data, consent and notification status.
5. Check the notification email's Inbox, Spam and Promotions folders.
6. In Apps Script, open **Executions** to inspect errors if no row or email appears.
7. Test a failed/offline attempt by disconnecting before submission. The form should not show success, and the entered answers should remain available after reconnecting.
8. Do not share the form publicly until you have verified both the Sheet row and the email notification yourself.

I cannot access your Google account, create the Sheet in it, approve OAuth permissions, deploy the script, or verify an email in your mailbox. Those actions must be completed by you.

## Client privacy notice

Before the applicant submits, answers are stored only in local browser storage on that device. They are not automatically backed up or sent. When the applicant reviews the CV, checks consent and confirms submission, the form sends the entered information (contact details, profile, skills, employment, education and optional job-matching information) to your Google Apps Script. The script records it in your private Google Sheet and sends an email notification to the address in Script Properties. The information is used to prepare/review the applicant's CV and, where relevant, assess job matching.

The applicant should contact the person who shared the form to request correction or deletion. The form owner must update or delete the relevant Sheet row and also consider email copies, downloaded copies and other retained records. Clearing browser-saved details only clears that device's local copy; it does not delete a submitted Sheet row or notification email.

Do not ask applicants for passport numbers, National Insurance numbers, bank details, medical records or identity-document scans through this form. Decide and document an appropriate retention period and delete submissions when no longer needed.

## Where submissions appear

- **Private Google Sheet:** the spreadsheet you created, in the `CV Submissions` tab.
- **Email notification:** the address configured in the Apps Script `NOTIFICATION_EMAIL` Script Property.
- **Apps Script diagnostics:** Apps Script editor → **Executions**.

The notification status column records whether Apps Script successfully called MailApp. It does not prove final inbox delivery.

## Update and publish

The website remains plain HTML/JavaScript and GitHub Pages compatible. No build step is needed.

1. Open https://github.com/dr59111/maqbool-cv-form.
2. Edit `index.html` or the relevant file.
3. Commit changes to `main`.
4. Check the repository's **Actions** tab for the Pages deployment result.
5. Open https://dr59111.github.io/maqbool-cv-form/ and verify the published change.

If you edit `apps-script/Code.gs`, copy those changes into the Apps Script editor too. After changing server-side Apps Script code, open **Deploy → Manage deployments → Edit**, select **New version**, and deploy the update. The website endpoint usually remains the same for an edited deployment.

## Limits and responsibilities

- No paid third-party form service has been added.
- Google quotas and terms apply to Apps Script, Sheets and MailApp. Quotas can change and vary by account type; check the current Google Apps Script quotas before production use.
- The script does not make the Sheet public.
- Public access to the web app is required for applicants and creates an abuse surface. Basic checks are not a full CAPTCHA, WAF or identity verification.
- The website's public endpoint URL is not a credential. Private Sheet ID and recipient address remain in Apps Script Script Properties.
- No real end-to-end submission or email delivery has been verified until you run the test in section 6.
