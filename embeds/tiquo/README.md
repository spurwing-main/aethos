# Tiquo demo embeds

Use one Webflow Code Embed per file. Paste the file contents directly, outside any Form Block. Keep the existing Aethos site head, loader, shared header and Tiquo setup. The page embeds use the branch's shared JavaScript and stylesheet.

## Install the member demo

1. Load the matching build first. For local development run `npm run dev` in the public repository and open a demo page with `?env=local`. The existing marked stylesheet link lets the local bundle preview local CSS. The public CDN pin only picks up these changes after a release.
2. Paste [navigation.html](navigation.html) once, before the main content on each of the nine pages below. Keep it outside the shared header and any wrapper with clipped overflow. The embed hides only the old navigation bars on that page. Remove the embed to restore them.
3. Keep the existing passwordless form or use [login.html](login.html) in its place. Replace the services and profile embeds, then create the four account pages below using the same page template. No second login form, inline page styles or separate profile script are needed.

| Page | Body embed | Purpose |
| --- | --- | --- |
| /tiquo/login | [Login](login.html) | Email, verification code, change email and link to /club |
| /tiquo/services | [Members events](services.html) | Signed-in welcome, up to three upcoming bookings and events across nine destinations. Open event details to book |
| /tiquo/experiences | [Ericeira experiences](experiences.html) | One destination with category, vibe and date filters |
| /tiquo/event | [Event](event.html) | Open via a listing to supply the flow and event category |
| /tiquo/profile | [Profile](profile.html) | Signed-in customer details, contact lists, preferences and custom fields |
| /tiquo/membership | [Membership](membership.html) | Active plans and dates, with a link to /club for non-members |
| /tiquo/bookings | [Orders and bookings](bookings.html) | Upcoming and past bookings including imported stays, plus order history |
| /tiquo/payment | [Payment](payment.html) | Tiquo’s hosted payment manager using its configured theme |
| /tiquo/policies | [Policies](policies.html) | Policy text loaded from Tiquo |

The logo and general login lead to Members events. Signing in from an event returns to that event, retaining the listing filters. Signing in from an account page returns there. The account dropdown uses the customer name or “My account”. Log out returns to /tiquo/login. The login section supports the [Tiquo passwordless form and logout attributes](https://docs.tiquo.co/en/docs/api-reference/hosted-package/customer-authentication).

A session identifies a customer. Membership entitlement still needs a separate check. The main menu and Destinations are visual placeholders. The top-level Membership link goes to /club. Book now uses the site's general booking trigger and #reservenow fallback. Opening the Master Booking Modal also requires that module to be enabled for the page.

Members Events shows all destinations by default. Filters use actual catalogue values that match the configured vocabulary. Editorial ownership of Home Club stays with Aethos. The profile hides a field named Home Club, but Tiquo must enforce staff-only editing. Confirm the field ID before connecting it. The account navigation becomes a two-column menu on phones.

Bookings use the dates supplied by Tiquo. A venue-managed response displays contact guidance. Confirm stay names, dates and the correct contact link using an imported Mews booking. Keep the demo read-only during review. Do not submit bookings or change payment methods.

**Profile saves can update real customer data.** Use an approved test account. Keep the empty data-portal-slug attribute until address and tax editing have been approved for a specific portal. Existing address and tax data stay read-only without it.

## Other tests and recovery

- [Individual services](individual-services.html) is the original single-flow diagnostic template, with its CSS moved to the bundle. Duplicate the block for each flow and replace data-tiquo-services with a public flow ID from the grouped test.
- [Grouped services](grouped-services.html) keeps the three event flows and London tour, including the IDs for the individual comparison. Event tickets are grouped by category and the tour is an individual service.
- [Local stylesheet](stylesheet-local.html) requires the local development server. Use this only if there is no existing marked stylesheet link. See [loader and release instructions](../../README.md) for the matching CDN tags.
- [Head template](head-template.html) preserves the SDK and Usercentrics consent bridge for recovery. Replace the three placeholders with the approved website public key, Usercentrics service ID and settings ID. Check the target domain in Tiquo. Install once before Usercentrics, never alongside another Tiquo installation.
- These are reusable source files from local project materials. The native login block has been represented as portable HTML. Clone-only edits, Webflow settings, customer records and credentials are outside this archive.

## Offline check

Run `npm run verify`. The account browser test serves the built files with a simulated SDK. It covers desktop and phone layouts, keyboard dismissal, login, event and profile returns, editing, logout, account switching, the signed-in landing page, booking history, retries, policy text and the payment manager mount. Real OTP delivery, profile writes, booking and checkout require separate verification.
