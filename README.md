# My Wallet
## 1. Database (free)
1. Create a project at supabase.com.
2. SQL Editor: paste all of schema.sql and Run (once).
3. Authentication > Sign In / Providers > Email: turn **Confirm email** off (the built-in mailer is very limited).
4. Copy the Project URL and anon/publishable key into config.js.
## 2. Deploy (free)
Put these files in a GitHub repository, then import it at vercel.com (framework "Other", no build command). You get a *.vercel.app address.
To test locally: `python3 -m http.server`, then open http://localhost:8000
## 3. Invite your brother
Create your account and wallet. Settings > Create invite code, and send it with the website address. He creates an account, enters the code and taps Join wallet. A code works once, for 2 days.
## 4. Install on phones
Android Chrome: menu > Add to Home screen. iPhone Safari: Share > Add to Home Screen.
## Limits
- Free Supabase projects pause after about a week of low activity; resume from the dashboard (restorable for 1 year).
- 500 MB database, 2 active projects, no automatic backups: export CSV now and then.
- Vercel's free Hobby plan is for personal, non-commercial use. Free terms can change.
- Alerts work only while the app is running. Saving needs internet.
