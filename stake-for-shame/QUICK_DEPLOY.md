# 🚀 Quick Deployment Guide for Hackathon

## Deploy to Vercel (Recommended - 5 minutes)

### Step 1: Prepare Your Project
```bash
cd stake-for-shame
npm install
npm run build
```

### Step 2: Deploy to Vercel
```bash
# Install Vercel CLI
npm install -g vercel

# Deploy (follow the prompts)
vercel
```

**When prompted:**
- Link to existing project: **No**
- Project name: **stake-for-shame**
- Directory: **./** (current directory)
- Override settings: **No**

### Step 3: Set Environment Variables
1. Go to your Vercel dashboard
2. Select your project
3. Go to **Settings** → **Environment Variables**
4. Add these variables (for demo purposes):

```
POLYGON_RPC_URL=https://rpc-mumbai.maticvigil.com
STAKING_AMOUNT=0.001
HEDERA_NETWORK=testnet
NODE_ENV=production
```

### Step 4: Get Your URL
Your bot will be available at: `https://stake-for-shame.vercel.app` (or similar)

## Alternative: Deploy to Railway (3 minutes)

### Step 1: Install Railway CLI
```bash
npm install -g @railway/cli
```

### Step 2: Deploy
```bash
railway login
railway init
railway up
```

### Step 3: Set Environment Variables
```bash
railway variables set POLYGON_RPC_URL=https://rpc-mumbai.maticvigil.com
railway variables set STAKING_AMOUNT=0.001
railway variables set HEDERA_NETWORK=testnet
```

## Test Your Deployment

1. Visit your deployed URL
2. Try these example messages:
   - "I didn't go to the gym today"
   - "I failed to meditate this morning"
   - "I completed my workout today"
   - "Show me my progress"

## For Hackathon Submission

### Required Materials:
1. **Deployed URL** (e.g., `https://stake-for-shame.vercel.app`)
2. **GitHub Repository** (make it public)
3. **Demo Video** (2-3 minutes showing the features)
4. **Brief Description** of your project

### Demo Video Script:
1. **Introduction** (30 seconds): "This is Stake for Shame, a crypto-powered habit accountability bot"
2. **Show Habit Failure** (30 seconds): Demonstrate staking when failing a habit
3. **Show Progress Tracking** (30 seconds): Display the progress dashboard
4. **Show Unstaking** (30 seconds): Demonstrate the unstaking feature
5. **Technical Highlights** (30 seconds): Mention ElizaOS, MCP, Polygon/Hedera integration

### Submission Checklist:
- [ ] Bot is accessible via URL
- [ ] All features working (staking, progress, unstaking)
- [ ] Demo video recorded
- [ ] GitHub repository public
- [ ] README.md updated
- [ ] Environment variables configured

## Troubleshooting

### Common Issues:

**Build Errors:**
```bash
npm run build
# Check for TypeScript errors
```

**Environment Variables:**
- Ensure all required variables are set in Vercel/Railway dashboard
- Check for typos in variable names

**CORS Issues:**
- The server includes CORS configuration
- Should work out of the box

**Port Issues:**
- Vercel/Railway automatically handle port configuration
- No manual port setup needed

## Support

If you encounter issues:
1. Check the deployment platform's logs
2. Verify environment variables are set correctly
3. Test locally first: `npm start`
4. Check browser console for errors

## Quick Commands Reference

```bash
# Local development
npm install
npm start

# Deploy to Vercel
vercel

# Deploy to Railway
railway up

# Check logs (Vercel)
vercel logs

# Check logs (Railway)
railway logs
```

Your bot will be live and ready for the hackathon! 🎉 