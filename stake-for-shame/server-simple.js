import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// In-memory storage (replace with MongoDB in production)
const users = new Map();
const habits = new Map();
const transactions = new Map();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://api.polygonscan.com", "https://api.etherscan.io"]
    }
  }
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later'
  }
});

app.use(limiter);

// Middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://stake-for-shame.vercel.app', 'https://stake-for-shame.vercel.app']
    : ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true
}));
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files
app.use(express.static('public'));

// Helper functions
const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET || 'fallback-secret',
    { expiresIn: '7d' }
  );
};

const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ 
        success: false, 
        message: 'Access token required' 
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
    const user = users.get(decoded.userId);
    
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ 
      success: false, 
      message: 'Invalid token' 
    });
  }
};

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Stake for Shame API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    database: 'in-memory'
  });
});

// Authentication routes
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { email, username, password } = req.body;

    // Check if user already exists
    const existingUser = Array.from(users.values()).find(u => 
      u.email === email || u.username === username
    );

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: existingUser.email === email 
          ? 'Email already registered' 
          : 'Username already taken'
      });
    }

    // Hash password
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const userId = Date.now().toString();
    const user = {
      _id: userId,
      email,
      username,
      password: hashedPassword,
      walletAddress: null,
      walletType: null,
      blockchain: 'polygon',
      totalStaked: 0,
      totalRewarded: 0,
      currentStreak: 0,
      longestStreak: 0,
      totalHabits: 0,
      successfulHabits: 0,
      failedHabits: 0,
      lastHabitDate: null,
      isActive: true,
      preferences: {
        theme: 'dark',
        notifications: true,
        stakingAmount: 0.001
      },
      createdAt: new Date(),
      updatedAt: new Date()
    };

    users.set(userId, user);

    // Generate token
    const token = generateToken(userId);

    // Return user data (without password)
    const userData = { ...user };
    delete userData.password;

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: userData
    });

  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed'
    });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user by email
    const user = Array.from(users.values()).find(u => u.email === email);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Generate token
    const token = generateToken(user._id);

    // Return user data (without password)
    const userData = { ...user };
    delete userData.password;

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: userData
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed'
    });
  }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const userData = { ...req.user };
    delete userData.password;
    
    res.json({
      success: true,
      user: userData
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user data'
    });
  }
});

app.post('/api/auth/connect-wallet', authenticateToken, async (req, res) => {
  try {
    const { walletAddress, walletType, blockchain } = req.body;

    // Check if wallet is already connected to another account
    const existingWallet = Array.from(users.values()).find(u => 
      u.walletAddress === walletAddress && u._id !== req.user._id
    );
    
    if (existingWallet) {
      return res.status(400).json({
        success: false,
        message: 'Wallet is already connected to another account'
      });
    }

    // Update user's wallet information
    req.user.walletAddress = walletAddress;
    req.user.walletType = walletType;
    req.user.blockchain = blockchain;
    req.user.updatedAt = new Date();
    
    users.set(req.user._id, req.user);

    const userData = { ...req.user };
    delete userData.password;

    res.json({
      success: true,
      message: 'Wallet connected successfully',
      user: userData
    });

  } catch (error) {
    console.error('Connect wallet error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to connect wallet'
    });
  }
});

// Habit processing routes
app.post('/api/habits/process', authenticateToken, async (req, res) => {
  try {
    const { message, walletAddress } = req.body;
    const user = req.user;

    // Check if wallet is connected
    if (!user.walletAddress) {
      return res.status(400).json({
        success: false,
        message: 'Please connect your wallet first'
      });
    }

    // Analyze message
    const analysis = analyzeHabitMessage(message);
    
    // Create habit entry
    const habitId = Date.now().toString();
    const habit = {
      _id: habitId,
      userId: user._id,
      habit: analysis.habit,
      description: message,
      failed: analysis.failed,
      date: new Date(),
      blockchain: user.blockchain,
      stakedAmount: 0,
      transactionHash: null,
      unstaked: false,
      rewardAmount: 0,
      charityDonation: false
    };

    let transactionResult = null;
    let rewardResult = null;

    if (analysis.failed) {
      // Process habit failure - stake tokens
      const stakingAmount = user.preferences.stakingAmount || 0.001;
      
      transactionResult = await simulateStaking(user._id, user.walletAddress, stakingAmount, analysis.habit);

      habit.stakedAmount = stakingAmount;
      habit.transactionHash = transactionResult.transactionHash;

      // Update user stats
      user.totalHabits += 1;
      user.failedHabits += 1;
      user.totalStaked += stakingAmount;
      user.lastHabitDate = new Date();
      
      // Reset streak
      user.currentStreak = 0;

    } else {
      // Process habit success
      user.totalHabits += 1;
      user.successfulHabits += 1;
      user.lastHabitDate = new Date();
      
      // Update streak
      user.currentStreak += 1;
      if (user.currentStreak > user.longestStreak) {
        user.longestStreak = user.currentStreak;
      }

      // Check if eligible for rewards (7-day streak)
      if (user.currentStreak >= 7) {
        const rewardAmount = calculateRewardAmount(user.currentStreak);
        
        rewardResult = await simulateReward(user._id, user.walletAddress, rewardAmount, user.currentStreak);

        habit.rewardAmount = rewardAmount;
        habit.rewardTransactionHash = rewardResult.transactionHash;

        user.totalRewarded += rewardAmount;
      }
    }

    // Save habit and update user
    habits.set(habitId, habit);
    users.set(user._id, user);

    // Get updated stats
    const stats = {
      totalHabits: user.totalHabits,
      successfulHabits: user.successfulHabits,
      failedHabits: user.failedHabits,
      successRate: user.totalHabits > 0 ? Math.round((user.successfulHabits / user.totalHabits) * 100) : 0,
      currentStreak: user.currentStreak,
      longestStreak: user.longestStreak,
      totalStaked: user.totalStaked,
      totalRewarded: user.totalRewarded
    };

    const userData = { ...user };
    delete userData.password;

    res.json({
      success: true,
      message: analysis.failed 
        ? `Staking ${habit.stakedAmount} ${user.blockchain === 'polygon' ? 'MATIC' : 'HTM'} for punishment. Transaction: ${transactionResult.transactionHash}`
        : `Great job! Habit success recorded: ${analysis.habit}`,
      habit: habit,
      transaction: transactionResult,
      reward: rewardResult,
      stats,
      user: {
        currentStreak: user.currentStreak,
        totalStaked: user.totalStaked,
        totalRewarded: user.totalRewarded,
        walletAddress: user.walletAddress,
        blockchain: user.blockchain
      }
    });

  } catch (error) {
    console.error('Process habit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process habit'
    });
  }
});

app.post('/api/habits/unstake', authenticateToken, async (req, res) => {
  try {
    const user = req.user;

    // Check if wallet is connected
    if (!user.walletAddress) {
      return res.status(400).json({
        success: false,
        message: 'Please connect your wallet first'
      });
    }

    // Check if eligible for unstaking (7-day streak)
    if (user.currentStreak < 7) {
      return res.status(400).json({
        success: false,
        message: `You need at least 7 consecutive successful days to unstake. You currently have ${user.currentStreak} consecutive successes.`
      });
    }

    // Check if there are staked tokens to unstake
    if (user.totalStaked <= 0) {
      return res.status(400).json({
        success: false,
        message: 'No staked tokens to unstake'
      });
    }

    // Process unstaking
    const unstakeResult = await simulateUnstaking(user._id, user.walletAddress, user.totalStaked);

    // Update user stats
    user.totalStaked = 0;
    users.set(user._id, user);

    res.json({
      success: true,
      message: `Successfully unstaked ${unstakeResult.amount} ${user.blockchain === 'polygon' ? 'MATIC' : 'HTM'}. Transaction: ${unstakeResult.transactionHash}`,
      transaction: unstakeResult,
      user: {
        currentStreak: user.currentStreak,
        totalStaked: user.totalStaked,
        totalRewarded: user.totalRewarded
      }
    });

  } catch (error) {
    console.error('Unstake error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to unstake tokens'
    });
  }
});

app.get('/api/habits/progress', authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    const stats = {
      totalHabits: user.totalHabits,
      successfulHabits: user.successfulHabits,
      failedHabits: user.failedHabits,
      successRate: user.totalHabits > 0 ? Math.round((user.successfulHabits / user.totalHabits) * 100) : 0,
      currentStreak: user.currentStreak,
      longestStreak: user.longestStreak,
      totalStaked: user.totalStaked,
      totalRewarded: user.totalRewarded
    };

    // Get recent habits
    const userHabits = Array.from(habits.values())
      .filter(h => h.userId === user._id)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 10);

    // Get recent transactions
    const userTransactions = Array.from(transactions.values())
      .filter(t => t.userId === user._id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 10);

    const userData = { ...user };
    delete userData.password;

    res.json({
      success: true,
      stats,
      recentHabits: userHabits,
      recentTransactions: userTransactions,
      user: {
        username: user.username,
        walletAddress: user.walletAddress,
        blockchain: user.blockchain,
        preferences: user.preferences
      }
    });

  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get progress'
    });
  }
});

// Helper functions
function analyzeHabitMessage(message) {
  const text = message.toLowerCase();
  
  const failureKeywords = [
    'didn\'t', 'did not', 'failed', 'missed', 'skipped', 'forgot', 
    'couldn\'t', 'could not', 'wasn\'t able', 'was not able', 'didn\'t go',
    'didn\'t do', 'didn\'t complete', 'didn\'t finish', 'didn\'t make it',
    'failed to', 'unable to', 'couldn\'t make it', 'missed out on'
  ];

  const successKeywords = [
    'completed', 'went', 'did', 'finished', 'accomplished', 'succeeded',
    'made it', 'got it done', 'finished', 'completed', 'went to',
    'did my', 'finished my', 'accomplished my', 'succeeded in'
  ];

  const isFailure = failureKeywords.some(keyword => text.includes(keyword));
  const isSuccess = successKeywords.some(keyword => text.includes(keyword));

  let habit = 'Unknown habit';
  
  const patterns = [
    /(?:didn't|did not|failed to|missed|skipped|forgot to)\s+(.+?)(?:\s+today|\s+this\s+morning|\s+this\s+evening|\.|$)/i,
    /(?:went to|did|completed|finished|accomplished)\s+(.+?)(?:\s+today|\s+this\s+morning|\s+this\s+evening|\.|$)/i,
    /(.+?)(?:\s+today|\s+this\s+morning|\s+this\s+evening|\.|$)/i
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      habit = match[1].trim();
      break;
    }
  }

  return {
    habit,
    failed: isFailure,
    success: isSuccess || !isFailure
  };
}

async function simulateStaking(userId, walletAddress, amount, habit) {
  const transactionId = Date.now().toString();
  const transactionHash = '0x' + Math.random().toString(16).substr(2, 64);
  
  const transaction = {
    _id: transactionId,
    userId,
    type: 'stake',
    blockchain: 'polygon',
    fromAddress: walletAddress,
    toAddress: '0x0000000000000000000000000000000000000000',
    amount: parseFloat(amount),
    tokenSymbol: 'MATIC',
    status: 'confirmed',
    gasUsed: 150000,
    gasPrice: 30000000000,
    blockNumber: Math.floor(Math.random() * 1000000) + 30000000,
    confirmations: 12,
    metadata: {
      habit,
      description: `Staking ${amount} MATIC for habit failure: ${habit}`
    },
    createdAt: new Date(),
    updatedAt: new Date()
  };

  transactions.set(transactionId, transaction);

  return {
    success: true,
    transactionHash,
    amount,
    blockchain: 'polygon',
    transaction: transaction
  };
}

async function simulateUnstaking(userId, walletAddress, amount) {
  const transactionId = Date.now().toString();
  const transactionHash = '0x' + Math.random().toString(16).substr(2, 64);
  
  const transaction = {
    _id: transactionId,
    userId,
    type: 'unstake',
    blockchain: 'polygon',
    fromAddress: '0x0000000000000000000000000000000000000000',
    toAddress: walletAddress,
    amount: parseFloat(amount),
    tokenSymbol: 'MATIC',
    status: 'confirmed',
    gasUsed: 120000,
    gasPrice: 30000000000,
    blockNumber: Math.floor(Math.random() * 1000000) + 30000000,
    confirmations: 12,
    metadata: {
      description: `Unstaking ${amount} MATIC after successful streak`
    },
    createdAt: new Date(),
    updatedAt: new Date()
  };

  transactions.set(transactionId, transaction);

  return {
    success: true,
    transactionHash,
    amount,
    blockchain: 'polygon',
    transaction: transaction
  };
}

async function simulateReward(userId, walletAddress, amount, streak) {
  const transactionId = Date.now().toString();
  const transactionHash = '0x' + Math.random().toString(16).substr(2, 64);
  
  const transaction = {
    _id: transactionId,
    userId,
    type: 'reward',
    blockchain: 'polygon',
    fromAddress: '0x0000000000000000000000000000000000000000',
    toAddress: walletAddress,
    amount: parseFloat(amount),
    tokenSymbol: 'MEME',
    status: 'confirmed',
    gasUsed: 65000,
    gasPrice: 30000000000,
    blockNumber: Math.floor(Math.random() * 1000000) + 30000000,
    confirmations: 12,
    metadata: {
      description: `Reward of ${amount} MEME tokens for ${streak}-day streak`
    },
    createdAt: new Date(),
    updatedAt: new Date()
  };

  transactions.set(transactionId, transaction);

  return {
    success: true,
    transactionHash,
    amount,
    blockchain: 'polygon',
    transaction: transaction
  };
}

function calculateRewardAmount(streak) {
  const baseReward = 100;
  const additionalDays = Math.max(0, streak - 7);
  const additionalReward = additionalDays * 50;
  return baseReward + additionalReward;
}

// Serve the main application
app.get('/', (req, res) => {
  res.sendFile(join(__dirname, 'public', 'index.html'));
});

// Catch-all route for SPA
app.get('*', (req, res) => {
  res.sendFile(join(__dirname, 'public', 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : err.message
  });
});

// Start server
app.listen(PORT, () => {
  console.log('🤖 Stake for Shame Bot running on port', PORT);
  console.log('🌐 Visit: http://localhost:' + PORT);
  console.log('📱 API endpoints:');
  console.log('   POST /api/auth/signup - User registration');
  console.log('   POST /api/auth/login - User login');
  console.log('   POST /api/auth/connect-wallet - Connect wallet');
  console.log('   POST /api/habits/process - Process habit messages');
  console.log('   POST /api/habits/unstake - Unstake tokens');
  console.log('   GET  /api/habits/progress - Get user progress');
  console.log('🔗 Database: In-memory storage');
  console.log('🌍 Environment:', process.env.NODE_ENV || 'development');
});

export default app; 