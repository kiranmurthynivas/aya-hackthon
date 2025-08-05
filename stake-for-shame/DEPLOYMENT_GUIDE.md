# Deployment Guide for Hackathon Submission

## Overview
This guide provides multiple deployment options for the "Stake for Shame" ElizaOS agent to make it accessible via URL for hackathon submission.

## Option 1: Vercel Deployment (Recommended for Hackathon)

### Prerequisites
- GitHub account
- Vercel account (free tier available)
- Node.js 18+ installed locally

### Steps

1. **Prepare the Project for Web Deployment**
   ```bash
   cd stake-for-shame
   npm install
   npm run build
   ```

2. **Create a Web Interface**
   Create a simple Express.js server to serve the ElizaOS agent:

   ```bash
   npm install express cors dotenv
   ```

3. **Create `server.js` in the root directory:**
   ```javascript
   const express = require('express');
   const cors = require('cors');
   require('dotenv').config();

   const app = express();
   const PORT = process.env.PORT || 3000;

   app.use(cors());
   app.use(express.json());
   app.use(express.static('public'));

   // Serve the React frontend
   app.get('/', (req, res) => {
     res.sendFile(__dirname + '/public/index.html');
   });

   // API endpoint for habit processing
   app.post('/api/habit', async (req, res) => {
     try {
       const { message, userId, blockchain } = req.body;
       
       // Import and use the StakeForShameService
       const { StakeForShameService } = require('./dist');
       
       // Mock runtime for demo purposes
       const mockRuntime = {
         getService: () => new StakeForShameService(mockRuntime)
       };
       
       const service = new StakeForShameService(mockRuntime);
       
       // Process the habit
       const result = await service.processHabitFailure(
         userId || 'demo-user',
         message,
         blockchain || 'polygon'
       );
       
       res.json(result);
     } catch (error) {
       res.status(500).json({ error: error.message });
     }
   });

   app.listen(PORT, () => {
     console.log(`Server running on port ${PORT}`);
   });
   ```

4. **Create `public/index.html`:**
   ```html
   <!DOCTYPE html>
   <html lang="en">
   <head>
     <meta charset="UTF-8">
     <meta name="viewport" content="width=device-width, initial-scale=1.0">
     <title>Stake for Shame - Habit Accountability Bot</title>
     <style>
       body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
       .chat-container { border: 1px solid #ccc; height: 400px; overflow-y: auto; padding: 10px; margin: 20px 0; }
       .input-container { display: flex; gap: 10px; }
       input[type="text"] { flex: 1; padding: 10px; }
       button { padding: 10px 20px; background: #007bff; color: white; border: none; cursor: pointer; }
       .message { margin: 10px 0; padding: 10px; border-radius: 5px; }
       .user { background: #e3f2fd; }
       .bot { background: #f3e5f5; }
     </style>
   </head>
   <body>
     <h1>🤖 Stake for Shame - Habit Accountability Bot</h1>
     <p>Tell me when you fail a habit, and I'll stake your tokens as punishment!</p>
     
     <div class="chat-container" id="chatContainer"></div>
     
     <div class="input-container">
       <input type="text" id="messageInput" placeholder="e.g., I didn't go to the gym today" />
       <button onclick="sendMessage()">Send</button>
     </div>
     
     <div style="margin-top: 20px;">
       <h3>Example Messages:</h3>
       <ul>
         <li>"I didn't go to the gym today"</li>
         <li>"I failed to meditate this morning"</li>
         <li>"I skipped my reading session"</li>
         <li>"Show me my progress"</li>
         <li>"Can I unstake my tokens?"</li>
       </ul>
     </div>

     <script>
       async function sendMessage() {
         const input = document.getElementById('messageInput');
         const message = input.value.trim();
         if (!message) return;
         
         // Add user message
         addMessage('You', message, 'user');
         input.value = '';
         
         try {
           const response = await fetch('/api/habit', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ message, userId: 'demo-user' })
           });
           
           const result = await response.json();
           addMessage('Bot', result.message, 'bot');
         } catch (error) {
           addMessage('Bot', 'Sorry, I encountered an error. Please try again.', 'bot');
         }
       }
       
       function addMessage(sender, text, type) {
         const container = document.getElementById('chatContainer');
         const div = document.createElement('div');
         div.className = `message ${type}`;
         div.innerHTML = `<strong>${sender}:</strong> ${text}`;
         container.appendChild(div);
         container.scrollTop = container.scrollHeight;
       }
       
       // Enter key support
       document.getElementById('messageInput').addEventListener('keypress', function(e) {
         if (e.key === 'Enter') sendMessage();
       });
     </script>
   </body>
   </html>
   ```

5. **Update `package.json` scripts:**
   ```json
   {
     "scripts": {
       "build": "tsup",
       "start": "node server.js",
       "dev": "node server.js"
     }
   }
   ```

6. **Deploy to Vercel:**
   ```bash
   # Install Vercel CLI
   npm install -g vercel
   
   # Deploy
   vercel
   ```

7. **Follow the prompts:**
   - Link to existing project: No
   - Project name: stake-for-shame
   - Directory: ./
   - Override settings: No

8. **Set Environment Variables in Vercel Dashboard:**
   - Go to your Vercel project dashboard
   - Navigate to Settings > Environment Variables
   - Add the variables from `env.example`

## Option 2: Railway Deployment

1. **Install Railway CLI:**
   ```bash
   npm install -g @railway/cli
   ```

2. **Login and Deploy:**
   ```bash
   railway login
   railway init
   railway up
   ```

3. **Set Environment Variables:**
   ```bash
   railway variables set OPENAI_API_KEY=your_key
   railway variables set POLYGON_RPC_URL=your_url
   # ... add other variables
   ```

## Option 3: Render Deployment

1. **Create `render.yaml`:**
   ```yaml
   services:
     - type: web
       name: stake-for-shame
       env: node
       buildCommand: npm install && npm run build
       startCommand: npm start
       envVars:
         - key: NODE_ENV
           value: production
   ```

2. **Deploy via Render Dashboard:**
   - Connect your GitHub repository
   - Set environment variables
   - Deploy

## Option 4: Heroku Deployment

1. **Create `Procfile`:**
   ```
   web: npm start
   ```

2. **Deploy:**
   ```bash
   heroku create stake-for-shame-bot
   git add .
   git commit -m "Deploy to Heroku"
   git push heroku main
   ```

## Smart Contract Deployment

### Deploy to Polygon Mumbai Testnet

1. **Get Testnet MATIC:**
   - Visit [Polygon Faucet](https://faucet.polygon.technology/)
   - Get testnet MATIC for your wallet

2. **Deploy Contract:**
   ```bash
   cd contracts
   npm install
   npx hardhat run scripts/deploy.js --network polygon-testnet
   ```

3. **Update Environment Variables:**
   - Copy the deployed contract address
   - Update `STAKING_CONTRACT_ADDRESS` in your deployment environment

## Demo Configuration

For hackathon demo purposes, you can use these test configurations:

```bash
# Test environment variables
POLYGON_RPC_URL=https://rpc-mumbai.maticvigil.com
STAKING_AMOUNT=0.001
HEDERA_NETWORK=testnet
```

## Final Steps for Hackathon Submission

1. **Test Your Deployment:**
   - Visit your deployed URL
   - Test all functionality
   - Ensure blockchain interactions work

2. **Create Demo Video:**
   - Record a 2-3 minute demo
   - Show habit failure → staking
   - Show progress tracking
   - Show unstaking functionality

3. **Prepare Submission Materials:**
   - Deployed URL
   - GitHub repository link
   - Demo video link
   - Brief description of features

4. **Documentation Links:**
   - README.md
   - API documentation
   - Smart contract address on Polygonscan

## Troubleshooting

### Common Issues:

1. **Build Errors:**
   ```bash
   npm run build
   # Check for TypeScript errors
   ```

2. **Environment Variables:**
   - Ensure all required variables are set
   - Check for typos in variable names

3. **Blockchain Connection:**
   - Verify RPC URLs are correct
   - Check network connectivity

4. **CORS Issues:**
   - Ensure CORS is properly configured
   - Check domain whitelisting

## Support

For deployment issues:
1. Check the deployment platform's logs
2. Verify environment variables
3. Test locally first with `npm run dev`
4. Check the browser console for errors

## Quick Deployment Checklist

- [ ] Project builds successfully (`npm run build`)
- [ ] Environment variables configured
- [ ] Smart contract deployed
- [ ] Web interface accessible
- [ ] All features working
- [ ] Demo video recorded
- [ ] Documentation updated
- [ ] Repository public and well-documented

Your deployed URL will be something like:
- Vercel: `https://stake-for-shame.vercel.app`
- Railway: `https://stake-for-shame.railway.app`
- Render: `https://stake-for-shame.onrender.com`
- Heroku: `https://stake-for-shame-bot.herokuapp.com` 