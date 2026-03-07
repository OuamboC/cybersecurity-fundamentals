# Supabase Setup Guide

This guide explains how to set up authentication and progress tracking for the Cybersecurity Fundamentals study platform.

## Prerequisites

- A [Supabase](https://supabase.com) account (free tier works)
- GitHub and/or Google developer accounts for OAuth

## Setup Steps

### 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign in
2. Click "New Project"
3. Choose your organization and enter:
   - **Project name**: `cybersecurity-fundamentals`
   - **Database password**: (save this somewhere safe)
   - **Region**: Choose closest to you
4. Click "Create new project" and wait for setup

### 2. Run the Database Schema

1. In your Supabase dashboard, go to **SQL Editor**
2. Click "New query"
3. Copy the contents of `supabase-setup.sql` and paste it
4. Click "Run" to execute the SQL

This creates three tables:

- `user_profiles` - Stores user stats (streak, exercises, accuracy)
- `exercise_attempts` - Tracks individual question attempts
- `exam_attempts` - Records exam scores and pass/fail status

### 3. Get Your API Keys

1. Go to **Project Settings** (gear icon) > **API**
2. Copy these values:
   - **Project URL** (looks like `https://xxxxx.supabase.co`)
   - **anon public** key (under "Project API keys")

### 4. Update Configuration

Open `js/supabase-config.js` and replace:

```javascript
const SUPABASE_URL = "YOUR_SUPABASE_URL";
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
```

With your actual values:

```javascript
const SUPABASE_URL = "https://your-project-id.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...";
```

### 5. Enable GitHub OAuth

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click "New OAuth App"
3. Fill in:
   - **Application name**: Cybersecurity Fundamentals
   - **Homepage URL**: Your site URL (or `http://localhost:3000` for local dev)
   - **Authorization callback URL**: `https://your-project-id.supabase.co/auth/v1/callback`
4. Click "Register application"
5. Copy the **Client ID**
6. Click "Generate a new client secret" and copy it

Now in Supabase:

1. Go to **Authentication** > **Providers**
2. Find **GitHub** and enable it
3. Paste your Client ID and Client Secret
4. Save

### 6. Enable Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Go to **APIs & Services** > **Credentials**
4. Click "Create Credentials" > "OAuth client ID"
5. Configure consent screen if prompted
6. Select "Web application"
7. Add authorized redirect URI: `https://your-project-id.supabase.co/auth/v1/callback`
8. Copy Client ID and Client Secret

In Supabase:

1. Go to **Authentication** > **Providers**
2. Find **Google** and enable it
3. Paste your Client ID and Client Secret
4. Save

### 7. Configure Site URL

1. In Supabase, go to **Authentication** > **URL Configuration**
2. Set **Site URL** to your production URL
3. Add any additional **Redirect URLs** (e.g., `http://localhost:3000`)

## Testing Locally

To test locally, you can:

1. Use a simple HTTP server:

   ```bash
   # Python 3
   python -m http.server 3000

   # Node.js (with http-server)
   npx http-server -p 3000
   ```

2. Open `http://localhost:3000`

3. Add `http://localhost:3000` to your Supabase redirect URLs

## Features

### Authentication

- Sign in with GitHub or Google
- Secure session management
- Persistent login across sessions

### Progress Tracking

- **Streak Count**: Consecutive days of activity
- **Exercises Completed**: Total questions answered
- **Accuracy Rate**: Percentage of correct answers

### Practice Exam

- 30 randomized questions from all topics
- 60-minute time limit
- 70% pass mark requirement
- Review answers after submission
- Track exam history and best scores

## File Structure

```
cybersecurity-fundamentals/
├── css/
│   └── quiz-styles.css      # Styles for quizzes and exams
├── js/
│   ├── supabase-config.js   # Supabase client & auth functions
│   └── quiz-engine.js       # Quiz/exam functionality
├── exam.html                # Practice certification exam
├── supabase-setup.sql       # Database schema
└── SUPABASE-SETUP.md        # This file
```

## Troubleshooting

### "Sign-in failed" error

- Check that your OAuth redirect URLs are correct
- Verify Client ID and Secret are properly set in Supabase
- Ensure the provider is enabled

### Stats not updating

- Check browser console for errors
- Verify your Supabase URL and anon key are correct
- Ensure Row Level Security policies were created

### Questions not loading

- Make sure `quiz-engine.js` is properly loaded
- Check for JavaScript errors in console

## Support

For issues:

1. Check browser console for errors
2. Verify Supabase project logs (Logs section in dashboard)
3. Ensure all SQL migrations ran successfully
