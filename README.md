# UK CV Builder

A single-file, dependency-free CV information workflow for GitHub Pages.

## What is included

- Six guided steps: personal details, profile and skills, employment, education, additional details, and review/consent.
- Live UK-style, ATS-friendly CV preview. Empty sections are omitted.
- Add, edit, remove and reorder jobs, qualifications and skills.
- Browser-local autosave and migration of answers from the previous `maqbool_cv_form_v1` form where possible.
- Plain-text CV download, browser print / Save as PDF, optional copy-to-clipboard, and a separate copy-only candidate summary that can be pasted into WhatsApp if desired.
- Explicit consent and a second confirmation before any submission request.
- Submission lock, service error feedback and retry without clearing local answers.
- No analytics, tracking pixels, external fonts, CSS frameworks or client-side secrets.

## Private submission setup (required before Submit can work)

This repository is public and GitHub Pages is static hosting. The site cannot safely store submissions itself. The form uses **Formspree** as a hosted form endpoint. Formspree receives the submitted data and makes it available in the private dashboard for the account that owns the form. It can also send a notification to an email address configured and verified in that account.

1. Create/sign in to a Formspree account at https://formspree.io/.
2. Verify the account email address.
3. In the Formspree dashboard, create a **New Form**.
4. Set the notification recipient to your private email address inside the Formspree dashboard and complete any email verification it requests. Do not put that email address in this public repository.
5. Open the new form's **Integration** details and copy its endpoint. It looks like `https://formspree.io/f/xxxxxxxx`.
6. In this repository, open `index.html` and find the `CONFIG` object near the beginning of the script:
   ```js
   const CONFIG = {
     formspreeEndpoint: '',
     formOwnerLabel: 'the CV form owner'
   };
   ```
7. Paste only the endpoint URL between the quotes for `formspreeEndpoint`, commit the change, and wait for GitHub Pages to deploy.
8. Submit one clearly labelled test application using your own test details. Confirm that it appears in the Formspree dashboard and that the configured recipient receives the notification. Delete the test record from the dashboard if appropriate.

**Until these steps are complete, online submission is deliberately disabled.** The form will still let people preview and export a CV, but it will not pretend a submission was received.

### Cost and limits

Formspree currently lists a Free plan with 50 submissions per month. Its help documentation says the Free plan dashboard shows the most recent 30 days of submissions, with older submissions retained but not visible unless the account is upgraded. The service may change its limits or prices; check the live plan page before relying on it for ongoing recruitment:
- https://formspree.io/plans
- https://help.formspree.io/articles/account-management/account-limits/

No paid plan is required to begin testing. If you exceed the free monthly allowance, Formspree may hold over-limit submissions without sending the usual notification until they can be reprocessed. Monitor the dashboard and email alerts.

## Privacy and handling

- Before submission, form answers are stored in the browser's `localStorage` on that device. They are not backed up and are not transmitted automatically.
- After the user checks the consent box and confirms, the browser sends the form data over HTTPS to the configured Formspree endpoint. Formspree processes and stores it under its own service terms and account controls.
- The form owner must restrict access to the Formspree account, use a strong unique password and enable multi-factor authentication where available.
- Do not ask applicants to enter National Insurance numbers, passport numbers, bank details, medical details or identity-document scans.
- Applicants can request correction or deletion by contacting the person who shared the form. The form owner must locate and action the request in the Formspree dashboard and any notification inboxes or downloaded copies.
- Clearing saved details removes the local browser copy only. It does not delete submissions already received by Formspree or copies in email.

This implementation does not independently configure Formspree, verify the recipient's email, define a retention schedule, or guarantee that the provider will accept every submission. Test the complete delivery route before sharing the form with applicants.

## Edit and publish

The project intentionally remains plain HTML and JavaScript. No build command or package installation is required.

1. Open https://github.com/dr59111/maqbool-cv-form.
2. Select `index.html`, then choose the pencil (Edit) button.
3. Make the change, choose **Commit changes**, and commit to `main`.
4. GitHub Pages should publish the updated root `index.html` if Pages remains configured for the `main` branch and `/(root)`.
5. Check the Actions / Pages deployment status and open https://dr59111.github.io/maqbool-cv-form/.

The public repository contains no private recipient address, Formspree password, API key or account token. The Formspree endpoint is a public form identifier, not an account credential.

## Technical notes

- Main application: `index.html`.
- Static hosting: GitHub Pages, root of `main`.
- No build step, package manager or server-side runtime.
- The form uses a Formspree AJAX-style POST with an `Accept: application/json` header and a honeypot field.
- A success message appears only after the endpoint returns a successful HTTP response. Network errors and non-success responses keep the local form data and offer a retry.
- Browser-side validation is for usability, not a substitute for provider-side spam controls or secure account administration.
