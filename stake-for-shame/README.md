# 🤖 Stake for Shame - Advanced Crypto Habit Accountability

> **Crypto-powered habit accountability bot with real blockchain transactions, user authentication, and advanced features**

[![Deploy on Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/your-username/stake-for-shame)
[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template/new?template=https://github.com/your-username/stake-for-shame)

## 🌟 Advanced Features

### 🔐 **User Authentication System**
- **Signup/Login**: Secure user registration and authentication
- **JWT Tokens**: Stateless authentication with secure token management
- **Password Security**: Bcrypt hashing with salt rounds
- **Session Management**: Persistent login with token refresh
- **Profile Management**: User preferences and settings

### 💾 **MongoDB Database Integration**
- **User Accounts**: Complete user profile and authentication data
- **Habit Tracking**: Detailed habit history with success/failure analysis
- **Transaction Logs**: Complete blockchain transaction history
- **Real-time Updates**: Live data synchronization
- **Data Analytics**: Advanced statistics and progress tracking

### 🔗 **Crypto Wallet Integration**
- **MetaMask Support**: Seamless Web3 wallet connection
- **Multi-Wallet Support**: Compatible with various wallet providers
- **Wallet Verification**: Secure wallet ownership validation
- **Real-time Balance**: Live wallet balance monitoring
- **Transaction Signing**: Secure transaction approval flow

### ⛓️ **Real Blockchain Transactions**
- **Polygon Network**: Fast and low-cost transactions
- **Hedera Support**: Enterprise-grade blockchain integration
- **Smart Contracts**: Automated staking and unstaking
- **Transaction Verification**: Real-time transaction status
- **Gas Optimization**: Efficient transaction processing

### 🎁 **Advanced Reward System**
- **Meme Coin Rewards**: Earn tokens for consistent habits
- **Streak Bonuses**: Increasing rewards for longer streaks
- **Charity Integration**: Automatic donations on streak breaks
- **Reward Calculation**: Dynamic reward amounts based on performance
- **Token Distribution**: Automated reward distribution

### 🎨 **Modern Dark Theme UI**
- **Responsive Design**: Works perfectly on all devices
- **Dark Mode**: Eye-friendly dark theme interface
- **Real-time Chat**: Interactive habit tracking interface
- **Progress Dashboard**: Beautiful statistics visualization
- **Transaction History**: Detailed transaction logs with real-time updates

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- MongoDB (local or Atlas)
- MetaMask or Web3 wallet
- Polygon testnet MATIC tokens

### 1. Clone and Install
```bash
git clone https://github.com/your-username/stake-for-shame.git
cd stake-for-shame
npm install
```

### 2. Environment Setup
```bash
cp env.example .env
# Edit .env with your configuration
```

### 3. Database Setup
```bash
# Local MongoDB
mongod

# Or use MongoDB Atlas (recommended for production)
# Update MONGODB_URI in .env
```

### 4. Start Development Server
```bash
npm run dev
```

Visit `http://localhost:3000` to see your app!

## 🔧 Configuration

### Required Environment Variables

```env
# Database
MONGODB_URI=mongodb://localhost:27017/stake-for-shame

# Authentication
JWT_SECRET=your-super-secret-jwt-key

# Blockchain
POLYGON_RPC_URL=https://polygon-rpc.com
STAKING_CONTRACT_ADDRESS=0x...
MEME_COIN_ADDRESS=0x...
CHARITY_WALLET_ADDRESS=0x...
ADMIN_PRIVATE_KEY=your-admin-private-key

# Features
ENABLE_REAL_TRANSACTIONS=false
USE_MOCK_TRANSACTIONS=true
```

### Optional Features

```env
# Hedera Support
HEDERA_NETWORK=testnet
HEDERA_ACCOUNT_ID=0.0.123456
HEDERA_PRIVATE_KEY=your-hedera-key

# Security
RATE_LIMIT_MAX_REQUESTS=100
AUTH_RATE_LIMIT_MAX_REQUESTS=5

# Rewards
BASE_REWARD_AMOUNT=100
ADDITIONAL_REWARD_PER_DAY=50
```

## 📱 Usage Guide

### 1. **User Registration**
- Visit the app and click "Sign Up"
- Create account with email, username, and password
- Verify email (optional)

### 2. **Wallet Connection**
- Click "Connect Wallet" button
- Approve MetaMask connection
- Wallet address will be linked to your account

### 3. **Habit Tracking**
- Type habit messages in the chat interface
- Examples:
  - `"I didn't go to the gym today"` → Triggers staking
  - `"I completed my workout"` → Records success
  - `"I failed to meditate"` → Triggers staking

### 4. **Progress Monitoring**
- View real-time statistics dashboard
- Track current streak and success rate
- Monitor staked amounts and rewards

### 5. **Rewards & Unstaking**
- Achieve 7-day streak for rewards
- Earn meme coin tokens automatically
- Unstake tokens after successful streaks
- Failed streaks trigger charity donations

## 🏗️ Architecture

### Backend Structure
```
stake-for-shame/
├── models/           # MongoDB schemas
│   ├── User.js      # User authentication & profile
│   ├── Habit.js     # Habit tracking data
│   └── Transaction.js # Blockchain transactions
├── routes/           # API endpoints
│   ├── auth.js      # Authentication routes
│   └── habits.js    # Habit processing routes
├── services/         # Business logic
│   └── blockchain.js # Blockchain interactions
├── middleware/       # Express middleware
│   └── auth.js      # JWT authentication
└── public/          # Frontend assets
    └── index.html   # Main application
```

### Database Schema

#### User Model
```javascript
{
  email: String,
  username: String,
  password: String (hashed),
  walletAddress: String,
  blockchain: String,
  totalStaked: Number,
  totalRewarded: Number,
  currentStreak: Number,
  preferences: Object
}
```

#### Habit Model
```javascript
{
  userId: ObjectId,
  habit: String,
  failed: Boolean,
  stakedAmount: Number,
  transactionHash: String,
  rewardAmount: Number,
  charityDonation: Boolean
}
```

#### Transaction Model
```javascript
{
  userId: ObjectId,
  type: String (stake|unstake|reward|charity),
  blockchain: String,
  transactionHash: String,
  amount: Number,
  status: String,
  metadata: Object
}
```

## 🔒 Security Features

### Authentication & Authorization
- **JWT Tokens**: Secure stateless authentication
- **Password Hashing**: Bcrypt with salt rounds
- **Rate Limiting**: Protection against brute force attacks
- **Input Validation**: Comprehensive request validation
- **CORS Protection**: Secure cross-origin requests

### Blockchain Security
- **Wallet Verification**: Ensures wallet ownership
- **Transaction Signing**: Secure transaction approval
- **Smart Contract Integration**: Automated security checks
- **Gas Optimization**: Prevents transaction failures

### Data Protection
- **MongoDB Security**: Database access controls
- **Environment Variables**: Secure configuration management
- **Input Sanitization**: XSS and injection protection
- **Error Handling**: Secure error responses

## 🎯 Advanced Features

### Real-time Updates
- **WebSocket Integration**: Live transaction updates
- **Progress Tracking**: Real-time statistics
- **Chat Interface**: Instant habit processing
- **Dashboard Updates**: Live data synchronization

### Analytics & Insights
- **Habit Analysis**: Success/failure patterns
- **Streak Tracking**: Consecutive day monitoring
- **Reward Analytics**: Token earning statistics
- **Performance Metrics**: User engagement tracking

### Customization Options
- **Theme Preferences**: Dark/light mode toggle
- **Staking Amounts**: Customizable stake values
- **Notification Settings**: Email/push notifications
- **Blockchain Selection**: Polygon/Hedera support

## 🚀 Deployment

### Vercel (Recommended)
```bash
npm install -g vercel
vercel
```

### Railway
```bash
# Connect GitHub repository
# Railway will auto-deploy
```

### Heroku
```bash
heroku create
git push heroku main
```

### Environment Setup for Production
1. Set up MongoDB Atlas database
2. Configure production environment variables
3. Deploy smart contracts to mainnet
4. Set up monitoring and logging
5. Configure SSL certificates

## 🧪 Testing

### Unit Tests
```bash
npm test
```

### Integration Tests
```bash
npm run test:integration
```

### Blockchain Tests
```bash
npm run test:blockchain
```

## 📊 API Documentation

### Authentication Endpoints
```
POST /api/auth/signup     # User registration
POST /api/auth/login      # User login
GET  /api/auth/me         # Get current user
POST /api/auth/connect-wallet  # Connect wallet
```

### Habit Endpoints
```
POST /api/habits/process  # Process habit message
POST /api/habits/unstake  # Attempt unstaking
GET  /api/habits/progress # Get user progress
GET  /api/habits/history  # Get habit history
GET  /api/habits/transactions # Get transaction history
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **ElizaOS**: For the original plugin framework
- **Polygon**: For fast and affordable blockchain transactions
- **Hedera**: For enterprise-grade blockchain support
- **MongoDB**: For reliable database infrastructure
- **MetaMask**: For seamless Web3 wallet integration

## 🆘 Support

- **Documentation**: [Wiki](https://github.com/your-username/stake-for-shame/wiki)
- **Issues**: [GitHub Issues](https://github.com/your-username/stake-for-shame/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-username/stake-for-shame/discussions)
- **Email**: support@stakeforshame.com

---

**Made with ❤️ for the Web3 community**

*Transform your habits with the power of blockchain technology!* 