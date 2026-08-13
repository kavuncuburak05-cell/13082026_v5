# ⚠️ Savatar Videos Migration Required

## Problem
The `savatar_videos` table doesn't exist in your Supabase database, causing 404 errors when trying to create videos.

## Solution
You need to apply the migration file to create the table.

## Migration File Location
```
supabase/migrations/20251127000000_create_savatar_videos_table.sql
```

## How to Apply Migration

### Option 1: Using Supabase Dashboard (Easiest)

1. Go to your Supabase Dashboard
2. Navigate to **SQL Editor**
3. Click **New Query**
4. Copy the entire content from:
   ```
   supabase/migrations/20251127000000_create_savatar_videos_table.sql
   ```
5. Paste it into the SQL Editor
6. Click **Run** (or press Ctrl+Enter)
7. You should see: "Success. No rows returned"

### Option 2: Using Supabase CLI

If you have Supabase CLI installed:

```bash
# Install Supabase CLI (if not installed)
npm install -g supabase

# Login to Supabase
supabase login

# Link your project
supabase link --project-ref YOUR_PROJECT_REF

# Apply migration
supabase db push
```

## What This Migration Creates

### Table: `savatar_videos`

**Columns:**
- `id` - Unique video ID (UUID)
- `tenant_id` - Tenant reference
- `user_id` - User who created the video
- `video_title` - Video title
- `avatar_id` - HeyGen avatar identifier
- `avatar_name` - Avatar display name
- `language` - Video language
- `script` - Video script content
- `quality` - Video quality/aspect ratio
- `background` - Background style
- `video_url` - Generated video URL (nullable)
- `thumbnail_url` - Video thumbnail (nullable)
- `status` - Status: draft, processing, completed, failed
- `duration` - Video duration in seconds
- `file_size` - File size in bytes (nullable)
- `error_message` - Error details if failed (nullable)
- `created_at` - Creation timestamp
- `updated_at` - Last update timestamp

**Security:**
- ✅ Row Level Security (RLS) enabled
- ✅ Users can manage their own videos
- ✅ Admins can view all tenant videos
- ✅ Automatic timestamp updates

**Indexes:**
- `idx_savatar_videos_tenant_id` - For tenant filtering
- `idx_savatar_videos_user_id` - For user filtering
- `idx_savatar_videos_status` - For status filtering
- `idx_savatar_videos_created_at` - For sorting by date

## After Migration

Once the migration is applied:

1. ✅ Refresh your browser
2. ✅ Go to Savatar → Create Video
3. ✅ Select avatar, voice, write script
4. ✅ Click "Video Oluştur"
5. ✅ Video will be saved to database
6. ✅ View it in Videos page

## Current Status

- ✅ Migration file created
- ✅ Frontend code updated
- ✅ Fallback avatars working
- ⚠️ Migration needs to be applied to database
- ⏳ Waiting for manual migration

## Verification

After applying migration, verify with:

```sql
-- Check if table exists
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'savatar_videos'
);

-- Check table structure
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'savatar_videos'
ORDER BY ordinal_position;

-- Check RLS policies
SELECT policyname, cmd, qual
FROM pg_policies
WHERE tablename = 'savatar_videos';
```

All queries should return results showing the table exists with proper structure and policies.

## Need Help?

If you encounter issues:

1. Check Supabase Dashboard → Database → Tables
2. Look for `savatar_videos` table
3. If not found, migration wasn't applied
4. Try Option 1 (Dashboard SQL Editor) - it's the easiest!

---

**Status:** ⚠️ Migration Pending
**Impact:** Cannot create videos until migration is applied
**Priority:** High
