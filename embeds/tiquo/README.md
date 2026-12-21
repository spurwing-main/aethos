# Tiquo demo embeds

Use one Webflow Code Embed per file. Paste the file contents directly, outside any Form Block. Keep the existing Aethos site head, loader, shared header and Tiquo setup. The page embeds use the branch's shared JavaScript and stylesheet.

## Install the member demo

1. Load the matching build first. For local development run `npm run dev` in the public repository and open a demo page with `?env=local`. Choose **Local** in the loader panel to retain the override for the tab. Confirm **Local connected** after following a link. The existing marked stylesheet link lets the local bundle preview local CSS. The public CDN pin only picks up these changes after a release.
2. Paste [navigation.html](navigation.html) once, before the main content on each of the ten pages below. Keep it outside the shared header and any wrapper with clipped overflow. The embed hides only the old navigation bars on that page. Remove the embed to restore them.
3. On /tiquo/login replace the entire old login section, including any native Form Block, with [login.html](login.html). Duplicate the page as /tiquo/register and replace only the login body embed with [register.html](register.html). Set the new page title to “Create a guest account”. Each file already includes the OTP and profile completion steps.
4. For the profile and menu update, replace the shared [navigation.html](navigation.html) embed once if it is a component, or on each demo page if separate. Replace only the body embed on /tiquo/profile with [profile.html](profile.html). Keep the SDK, consent bridge and marked stylesheet. The main Webflow navigation is managed separately. Its demo Member Login target is /tiquo/login.

| Page | Body embed | Purpose |
| --- | --- | --- |
| /tiquo/login | [Member login](login.html) | Email and code for members and returning guests, with a link to Register |
| /tiquo/register | [Guest registration](register.html) | Email and code, with a link back to Login |
| /tiquo/services | [Members events](services.html) | Signed-in welcome, up to three upcoming bookings and events across nine destinations. Open event details to book |
| /tiquo/experiences | [Ericeira experiences](experiences.html) | One destination with category, vibe and date filters |
| /tiquo/event | [Event](event.html) | Open via a listing to supply the flow and event category |
| /tiquo/profile | [Profile](profile.html) | Personal details, verified emails, phones, portal links and selected additional information |
| /tiquo/membership | [Membership](membership.html) | Active plans and dates, with a link to /club for non-members |
| /tiquo/bookings | [Orders and bookings](bookings.html) | Upcoming and past bookings including imported stays, plus order history |
| /tiquo/payment | [Payment](payment.html) | Tiquo’s hosted payment manager using its configured theme |
| /tiquo/policies | [Policies](policies.html) | Policy text loaded from Tiquo |

The logo and general login lead to Members events. Signing in from an event returns to that event, retaining the listing filters. Signing in from an account page returns there. The account dropdown uses the customer name or “My account”. The dropdown’s Member Events link returns to /tiquo/services. Sign out under Policies and in the dropdown returns to /tiquo/login. Revisit the /club destination before launch. The login section supports the [Tiquo passwordless form and logout attributes](https://docs.tiquo.co/en/docs/api-reference/hosted-package/customer-authentication).

Both entry pages use [Tiquo’s email verification flow](https://docs.tiquo.co/en/docs/api-reference/hosted-package/customer-authentication). When the signed-in session has no customer or no non-blank first name, the page asks for a first name and optionally a missing last name. Save and continue calls the SDK’s updateProfile method. It [creates a missing profile](https://docs.tiquo.co/en/docs/api-reference/customer-api/profile-update) or fills missing names. Existing last names are preserved. A customer with a first name proceeds immediately, including on Register. Switching entry pages carries the allowed return destination and event filters. An existing authenticated session can skip the email step.

**Test with approved accounts.** A verified email can create an account through either route. Saving writes to Tiquo. Check with a returning customer, a new inbox and a sign-in from an event. Verify the event and filters survive switching between Login and Register. The first-name check is a demo onboarding rule, not an access restriction.

A session identifies a signed-in user. Membership entitlement still needs a separate check. The main menu and Destinations are visual placeholders. The top-level Membership link goes to /club. Book now uses the site's general booking trigger and #reservenow fallback. Opening the Master Booking Modal also requires that module to be enabled for the page.

Members Events shows all destinations by default. JavaScript adds date controls to the demo embed. Choose one day or an inclusive range of up to 35 days. Dates check real availability for one person in each venue’s time zone. Untick **Use sample labels** on the clone to remove the example interests and types.

Editorial ownership of Home Club stays with Aethos. The profile hides a field named Home Club, but Tiquo must enforce staff-only editing. Confirm the field ID before connecting it. The account navigation becomes a two-column menu on phones.

Bookings use the dates supplied by Tiquo. A venue-managed response displays contact guidance. Confirm stay names, dates and the correct contact link using an imported Mews booking. Keep the demo read-only during review. Do not submit bookings or change payment methods.

## Profile editing

**Profile saves update real customer data.** Use an approved test account. Save or discard one section at a time. Discard reloads the page. The [Hosted Package](https://docs.tiquo.co/en/docs/api-reference/hosted-package/customer-data) handles personal information and photo saves. Other sections use updateProfile. Success and errors appear inline. There is no confirmation modal or warning on navigation.

Additional information shows Industry, Pronouns, Primary nationality, What should we call you?, LinkedIn URL, Instagram handle and Cities you visit where Tiquo supplies matching customer-editable fields. The SDK returns the full editable list. Only matching fields are rendered and only changes are sent by ID. Nickname is a separate built-in field. Dropdown choices come from Tiquo. Marketing preferences and account diagnostics are omitted.

Adding a [verified email](https://docs.tiquo.co/en/docs/api-reference/customer-api/profile-update) opens the Aethos portal. Select Profile there. A separate portal sign-in may be needed. The demo can change which verified contact is primary. Avoid assuming this changes the sign-in identity. Phone numbers can be added and saved in the demo.

Leave data-portal-slug empty until Tiquo confirms the Member Portal slug. The public portal enables addresses and Tax ID, but the website needs the slug to edit them. Until then use the portal link. With a confirmed slug the demo enables both editors and passes the slug on custom field saves. Address saves replace the list, so verify all saved IDs and test with disposable records.

## Other tests and recovery

- [Individual services](individual-services.html) is the original single-flow diagnostic template, with its CSS moved to the bundle. Duplicate the block for each flow and replace data-tiquo-services with a public flow ID from the grouped test.
- [Grouped services](grouped-services.html) keeps the three event flows and London tour, including the IDs for the individual comparison. Event tickets are grouped by category and the tour is an individual service.
- [Local stylesheet](stylesheet-local.html) requires the local development server. Use this only if there is no existing marked stylesheet link. See [loader and release instructions](../../README.md) for the matching CDN tags.
- [Head template](head-template.html) preserves the SDK and Usercentrics consent bridge for recovery. Replace the three placeholders with the approved website public key, Usercentrics service ID and settings ID. Check the target domain in Tiquo. Install once before Usercentrics, never alongside another Tiquo installation.
- These are reusable source files from local project materials. The native login block has been represented as portable HTML. Clone-only edits, Webflow settings, customer records and credentials are outside this archive.

## Offline check

Run `npm run verify`. The account browser test serves the built files with a simulated SDK. It covers desktop and phone layouts, keyboard dismissal, login, registration, conditional profile creation, failed saves, event and profile returns, editing, logout, account switching, the signed-in landing page, booking history, retries, policy text and the payment manager mount. Real OTP delivery, profile writes, booking and checkout require separate verification.
