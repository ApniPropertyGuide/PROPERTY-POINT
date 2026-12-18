PROPERTY POINT - self-hosted version (Firebase backend, Google sign-in)

SETUP
1. Firebase console (project property-point-c4859) > Authentication > Get started > Sign-in method > Google > Enable.
   Choose a support email and save.
2. Authentication > Settings > Authorized domains: add your website domain (and keep localhost for testing).
3. Firestore Database: create it, then paste firestore.rules into the Rules tab and Publish.
4. Storage: Get started, then paste storage.rules into the Rules tab and Publish.
   (Firebase may ask for the Blaze plan for Storage. Check current pricing first.)
5. In firebase-config.js, set OWNER_EMAIL to your Gmail. Write the same Gmail inside firestore.rules and storage.rules.
6. Upload index.html, style.css, app.js, firebase-config.js and logo.webp to your hosting (https required).

USING IT
- Customers: open yourdomain.com, tap Continue with Google, then give name and mobile number once.
  They should open the site in Chrome or Safari. Google sign-in can be blocked inside the WhatsApp or Instagram in-app browser.
- Owner: open yourdomain.com/#owner and sign in with the owner Gmail. Any other account is refused,
  and the rules enforce this on the server.
- Mobile numbers are typed in by customers and are NOT verified. Customers contact you by WhatsApp, which shows their real number.
