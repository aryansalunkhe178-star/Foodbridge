# FoodBridge — local hackathon demo

A dependency-free HTML/CSS/JavaScript prototype. Not the final React/Vite/Tailwind/Supabase implementation. All users and records are fictional. Do not use for real donations or personal data.

## Run on Windows, macOS or Linux
1. Unzip the project. Open a terminal in the `foodbridge` directory.
2. Install Node.js if it is not already available. Run `npm start` (no npm install is necessary).
3. Open `http://localhost:5173` in a current Chrome or Edge browser. Use the same browser profile, not incognito or another phone. Open three separate tabs at this address.
4. Select Demo accounts, then Hostel A Kitchen (donor), Community Kitchen (NGO), and Demo Administrator in separate tabs. Use the navigation to access each dashboard. Demo login is not real authentication.
5. Donor: New donation → Veg pulao, 30 servings, future pickup/deadline, address and meeting point, handling details and allergens → Publish.
6. Collector: Find donations → View details → Accept pickup → confirm. Donor should see the collector without refresh. Record collection as 28 servings and mark distributed. The receipt remains accessible from each dashboard.
7. Report a concern in donation details, and review in the admin tab. The initial seed includes 32 already collected servings, so total impact rises from 32 to 60; this particular donation counts 28. Reset Demo Data restores seeds and relative times.

## Verification
`npm test` runs pure lifecycle tests for positive/chronological validation, rejection of unverified collector, duplicate claim, release, idempotent collection, distribution impact and expired listing. `npm run build` produces `public/`. Browser acceptance test was attempted but navigation was blocked by the hosted environment; it remains to be performed on your laptop. The demo uses browser Web Locks to serialize mutations, localStorage to share records, and sessionStorage for identity. Not a secure backend; users can modify local data. Separate devices are not synchronized.

## Deploy / backend status
Vercel static preview configuration is included but no deployment has been verified. Import this folder into a NEW authorized GitHub repository, then import into a Vercel project and deploy preview. The demo mode works without credentials. No production backend is implemented. `.env.example` reserves variable names only. Do not use privileged keys in frontend code. Supabase project was inactive; no database migrations, authentication, storage policies or production admin provisioning were applied. The GitHub connection returned no repositories. Additional Vercel team authorization is needed.

## Known gaps
Real authentication, database-backed RLS and atomic RPC, two-device sessions, real map/nearest sorting, campus photography, complete admin moderation/audit trails, signup, and comprehensive accessibility/UI acceptance testing remain incomplete. The local board uses a clearly labeled schematic and real address links; expiry is evaluated with the client clock. The local admin is a fictional demo role. No real-world food-safety certification is implied.
