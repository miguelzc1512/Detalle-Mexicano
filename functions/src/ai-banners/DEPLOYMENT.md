# Deployment Guide: AI Banner Cloud Functions

## 🔥 Firebase Functions Setup

### 1. Configure Hugging Face Secret

Firebase Functions uses secure secret management. Run this command:

```bash
cd functions
firebase functions:secrets:set HUGGING_FACE_TOKEN
```

When prompted, paste your Hugging Face API token.

### 2. Deploy Functions

```bash
npm run deploy
# or
firebase deploy --only functions:refinePrompt,functions:generateImage
```

### 3. Test the Functions

After deployment, test them:

```bash
# Get your project ID
firebase use

# Test refinePrompt
curl -X POST https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net/refinePrompt \
  -H "Content-Type: application/json" \
  -d '{"data": {"prompt": "San Valentín", "aspectRatio": "16:9"}}'
```

## ⚙️ Frontend Configuration

Update your `.env` file:

```env
# Remove VITE_HUGGING_FACE_TOKEN (now handled by backend)
# Keep only:
VITE_HF_MODEL_URL=https://api-inference.huggingface.co/models/YOUR_USERNAME/YOUR_MODEL
```

## 📋 Function Details

### **refinePrompt**
- **Input:** `{ prompt: string, aspectRatio: string }`
- **Output:** `{ refinedPrompt: string }`
- **Timeout:** Default (60s)

### **generateImage**  
- **Input:** `{ prompt: string, modelUrl: string }`
- **Output:** `{ imageData: string (base64), contentType: string }`
- **Timeout:** 300s (5 minutes)
- **Memory:** 1GiB

## 🔒 Security Benefits

✅ **API Token Hidden:** Hugging Face token never exposed to frontend  
✅ **CORS Fixed:** No more cross-origin errors  
✅ **Rate Limiting:** Firebase handles rate limiting automatically  
✅ **Monitoring:** Cloud Functions console shows usage and errors

## 🐛 Troubleshooting

### "Secret not found"
Run: `firebase functions:secrets:set HUGGING_FACE_TOKEN`

### "Permission denied"
Check Firebase IAM permissions for Secret Manager

### Timeout errors
Increase timeout in controller.js: `timeoutSeconds: 540`

## 📊 Monitoring

View logs:
```bash
firebase functions:log
```

View specific function:
```bash
firebase functions:log --only refinePrompt
```
