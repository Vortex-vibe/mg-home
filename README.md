# MG HOME INTERIOR — Business Manager

A responsive furniture business workspace for customer records, measured quotations, invoices, payments, work orders, and PDF exports.

## Current workspace structure

The repository was empty at setup. The application now uses React 19, TypeScript, Vite, Supabase JS, jsPDF, and Lucide icons. Core UI lives in `src/App.tsx`; dimension and tax calculations are in `src/lib/calculations.ts`; document PDFs are in `src/lib/pdf.ts`; the initial database and ownership policies are in `supabase/migrations`.

## Run locally

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Run `npm run dev` and open the local Vite address.
4. Run `npm run build` to create the production frontend bundle.

On Windows, double-click `Open Business Manager.bat` to start the production preview and open it in your default browser. Keep the server window open while using the app.

Without Supabase environment values, the app runs in local workspace mode. Records persist in the current browser's local storage. This mode is useful for trying the flows, but it does not provide accounts, cloud backup, or multi-device access.

## Supabase setup

1. Create a Supabase project.
2. Apply `supabase/migrations/202612040001_initial_schema.sql` in the Supabase SQL editor or through the Supabase CLI.
3. In Supabase Auth, allow new users to sign up with email and password, set the production Site URL, and add the Vercel domain to the redirect allow list. Email confirmation can be enabled for account verification.
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the project API settings in the Vercel project's environment variables. The anon key is intended for frontend use; never add a service-role key to the frontend.
5. Deploy the Vercel project. Production builds without these Supabase values now show a setup screen instead of presenting a shared-looking demo workspace.

The migration creates business-scoped tables, unique business document numbers, an auth signup trigger for a private business profile, and RLS policies on the private tables. The separate administrator portal is available at `/admin`. Its member and usage reports run through server-verified Supabase functions and expose aggregate usage and account timestamps only, not private document contents. To authorise an administrator, a project owner must add that existing auth user ID to `public.app_admins`; ordinary users cannot grant this role. With both environment variables set, the UI requires Supabase email/password sign-in and stores each account's workspace payload in `workspace_data`, protected by an owner-only RLS policy. The normalized business tables are also included for a future relational persistence migration.

## Vercel deployment

Import the GitHub repository into Vercel, keep the Vite defaults (`npm run build`, output `dist`), set the two `VITE_SUPABASE_*` values, and configure the Supabase Auth site URL and redirect allow list to include the deployed domain. `vercel.json` provides SPA routing and baseline response headers. Apply the migration before inviting users. New visitors can choose **Create account** on the sign-in screen; each account gets a separate owner-only workspace row.

## Data and calculations

Square feet are calculated from converted dimensions: width in inches × height in inches ÷ 144 × quantity. Supported dimensions are inches, centimetres, millimetres, and feet. GST is applied to the amount after the document discount. Money calculations are stored as JavaScript numbers in local mode and should be recalculated/validated server-side when the cloud write layer is added.

JSON export and restore are available in Settings. Document PDFs and payment receipt PDFs are generated in the browser.
