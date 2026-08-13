# Elai.io API Reference

## Base Information
- Base URL: `https://apis.elai.io/api/v1`
- Authentication: Bearer token (API Key)
- Headers: `Authorization: Bearer YOUR_API_KEY`

## Key Endpoints

### 1. Create Video (Slide-based)
```
POST /videos/render
```

**Request Body:**
```json
{
  "slides": [
    {
      "avatar": {
        "id": "avatar_id",
        "type": "avatar"
      },
      "speech": {
        "text": "Your script here",
        "voice": {
          "id": "voice_id"
        }
      }
    }
  ],
  "name": "Video Title"
}
```

### 2. Get Video Status
```
GET /videos/{video_id}
```

### 3. List Avatars
```
GET /avatars
```

### 4. List Voices
```
GET /voices
```

## Response Format

**Create Video Response:**
```json
{
  "_id": "video_id",
  "status": "rendering",
  "name": "Video Title"
}
```

**Video Status Response:**
```json
{
  "_id": "video_id",
  "status": "completed", // or "rendering", "failed"
  "url": "https://...",
  "name": "Video Title"
}
```

## Status Values
- `rendering` - Video is being generated
- `completed` - Video is ready
- `failed` - Generation failed
