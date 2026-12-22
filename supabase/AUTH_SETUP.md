# Authentication setup

## Connect the local frontend

1. Open your Breakfast System project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Copy the **Project URL** and **publishable key** from the project's Connect dialog or API settings.
3. From the repository root, run

   ```powershell
   Copy-Item frontend/.env.example frontend/.env.local
   ```

4. Edit `frontend/.env.local` and replace the placeholders with your project's values.

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
   ```

5. Restart Vite.

   ```powershell
   cd frontend
   npm run dev
   ```

6. Open `http://localhost:5173`. If the development server uses another port, use that port in the redirect settings below.

Only use the publishable or legacy anon key in the frontend. Never put OAuth client secrets, service-role keys, or database passwords in Vite environment variables.

## Configure redirects

In Supabase, open **Authentication → URL Configuration**.

- Set the Site URL to your deployed site, such as `https://breakfast-system-red.vercel.app`.
- Add `http://localhost:5173/**` and `https://breakfast-system-red.vercel.app/**` to the redirect allowlist.

## Facebook

1. In Supabase, open **Authentication → Providers → Facebook** and copy the Callback URL.
2. Create an app in [Meta for Developers](https://developers.facebook.com/). Configure Facebook Login and add the copied URL to **Valid OAuth Redirect URIs**.
3. Enable the `email` permission along with `public_profile`. Make the app available to your intended users; development-mode apps may restrict access to app roles.
4. In Meta's app settings, copy the **App ID** and **App Secret**.
5. Paste them into Supabase's Facebook **Client ID** and **Client Secret** fields, enable Facebook, and save.

## GitHub

1. In Supabase, open **Authentication → Providers → GitHub** and copy the Callback URL.
2. Open [GitHub OAuth Apps](https://github.com/settings/developers), select **New OAuth App**, and enter your app name and homepage URL.
3. Paste the Supabase URL into **Authorization callback URL** and register the app.
4. Copy the **Client ID** and generate a **Client Secret**.
5. Paste both into the GitHub provider settings in Supabase, enable GitHub, and save.

The provider callback is normally `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`. Copy the exact URL shown by your Supabase project.

## Verify

Sign up with email or select a social provider on the login page. For email verification and password reset, enable email authentication and configure email delivery in Supabase. Open PKCE email links in the browser that started the flow.

Apply `migrations/20261222_roles_and_accounts.sql` if it has not been applied. New supported accounts become customers. To grant owner access, follow the allowlist instructions in `supabase/README.md`.

Official guides

- [Facebook](https://supabase.com/docs/guides/auth/social-login/auth-facebook)
- [GitHub](https://supabase.com/docs/guides/auth/social-login/auth-github)
- [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
