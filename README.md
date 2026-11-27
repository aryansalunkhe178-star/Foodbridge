# FoodBridge
A responsive surplus-food pickup app for Jammu. React, Vite, Tailwind, Lucide and Supabase. The attached reference supplied the kitchen photograph, logo and food thumbnail.

## Run locally
Use Node 22+. Run `npm ci`, then `npm run dev`. Open the printed localhost URL. Use `npm test` for lifecycle checks and `npm run build` for production assets.

## Hackathon demonstration
Open the preview in two tabs of the same browser profile. In each tab choose **Try local demo** when the live workspace is selected. Use **Sign in** to enter Hostel A Kitchen on one tab and Community Kitchen on the other. Publish 30 servings of veg pulao with a future deadline and a pickup start of now. From Find pickups, claim it. Record 28 collected and mark distributed. The donor sees updates and both roles can reopen the receipt from My handoffs. The administrator reviews safety reports. Reset Demo Data restores fictional records only. Demo identities are isolated per tab; records are shared only within one browser origin.

## Live Supabase setup
Create a Supabase project and run the dated SQL files under supabase/migrations in order, or link the Supabase CLI project and run `supabase db push`. Migrations create RLS-protected tables, restricted RPCs, organization verification, a private food-photos bucket with one-megabyte upload limit, and aggregate public statistics. Each organization has one member in this MVP. Pickup locations and receipts require an authorized session. Food handling and distribution are donor/NGO-reported.

Copy .env.example to .env.local. Assign VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY from the project, and optionally VITE_CONTACT_EMAIL. Restart Vite. Set the same browser-safe variables in Vercel Preview and rebuild. Set allowed redirect URLs in Supabase Auth for your local URL and intended preview. Email/password registration requires email confirmation when enabled.

To use two phones, open the live workspace on both. Register a donor and a collector with separate emails. A trusted project owner provisions the first administrator after they register by executing the following in the Supabase SQL editor with their actual Auth user UUID:
```sql
update public.fb_profiles set role='admin' where id='<trusted-admin-auth-uuid>'::uuid;
```
Sign in as that administrator to approve the NGO. The collector can now claim a donor listing. Permissions are checked in the database. Use demo accounts only in the local demo. Keep service keys out of Vite.

## Deployment
Import this repository into Vercel using the Vite preset, npm run build and dist. Use preview deployments for judging. Automatic GitHub deployments require Vercel's GitHub login connection and repository installation.
