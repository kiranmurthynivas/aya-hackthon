import express from 'express';
import { body, validationResult } from 'express-validator';
import User from '../models/User.js';
import Habit from '../models/Habit.js';
import Transaction from '../models/Transaction.js';
import BlockchainService from '../services/blockchain.js';
import { authenticateToken, verifyWalletOwnership } from '../middleware/auth.js';

const router = express.Router();
const blockchainService = new BlockchainService();

// Validation rules
const habitValidation = [
  body('message')
    .notEmpty()
    .withMessage('Message is required')
    .isLength({ min: 5, max: 500 })
    .withMessage('Message must be between 5 and 500 characters'),
  body('walletAddress')
    .optional()
    .isEthereumAddress()
    .withMessage('Invalid wallet address')
];

// @route   POST /api/habits/process
// @desc    Process a habit message and trigger staking/rewards
// @access  Private
router.post('/process', authenticateToken, habitValidation, async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { message, walletAddress } = req.body;
    const user = req.user;

    // Check if wallet is connected
    if (!user.walletAddress) {
      return res.status(400).json({
        success: false,
        message: 'Please connect your wallet first'
      });
    }

    // Verify wallet ownership if provided
    if (walletAddress && walletAddress !== user.walletAddress) {
      return res.status(403).json({
        success: false,
        message: 'Wallet address does not match connected wallet'
      });
    }

    // Analyze message to determine if it's a success or failure
    const analysis = analyzeHabitMessage(message);
    
    // Create habit entry
    const habit = new Habit({
      userId: user._id,
      habit: analysis.habit,
      description: message,
      failed: analysis.failed,
      date: new Date(),
      blockchain: user.blockchain
    });

    let transactionResult = null;
    let rewardResult = null;
    let charityResult = null;

    if (analysis.failed) {
      // Process habit failure - stake tokens
      const stakingAmount = user.preferences.stakingAmount || 0.001;
      
      transactionResult = await blockchainService.stakeOnPolygon(
        user._id,
        user.walletAddress,
        stakingAmount,
        analysis.habit
      );

      habit.stakedAmount = stakingAmount;
      habit.transactionHash = transactionResult.transactionHash;

      // Update user stats
      user.totalHabits += 1;
      user.failedHabits += 1;
      user.totalStaked += stakingAmount;
      user.lastHabitDate = new Date();
      
      // Reset streak
      await user.updateStreak(false);

    } else {
      // Process habit success
      user.totalHabits += 1;
      user.successfulHabits += 1;
      user.lastHabitDate = new Date();
      
      // Update streak
      await user.updateStreak(true);

      // Check if eligible for rewards (7-day streak)
      if (user.isEligibleForRewards()) {
        const rewardAmount = blockchainService.calculateRewardAmount(user.currentStreak);
        
        rewardResult = await blockchainService.sendReward(
          user._id,
          user.walletAddress,
          rewardAmount,
          user.currentStreak
        );

        habit.rewardAmount = rewardAmount;
        habit.rewardTransactionHash = rewardResult.transactionHash;
        habit.rewardDate = new Date();

        user.totalRewarded += rewardAmount;
      }

      // Check if streak was broken and send to charity
      if (user.currentStreak === 0 && user.totalStaked > 0) {
        charityResult = await blockchainService.sendToCharity(
          user._id,
          user.walletAddress,
          user.totalStaked,
          analysis.habit
        );

        habit.charityDonation = true;
        habit.charityTransactionHash = charityResult.transactionHash;
        habit.charityAmount = user.totalStaked;
        habit.charityDate = new Date();

        user.totalStaked = 0;
      }
    }

    await habit.save();
    await user.save();

    // Get updated user stats
    const stats = user.getStats();

    res.json({
      success: true,
      message: analysis.failed 
        ? `Staking ${habit.stakedAmount} ${user.blockchain === 'polygon' ? 'MATIC' : 'HTM'} for punishment. Transaction: ${transactionResult.transactionHash}`
        : `Great job! Habit success recorded: ${analysis.habit}`,
      habit: habit.getSummary(),
      transaction: transactionResult,
      reward: rewardResult,
      charity: charityResult,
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

// @route   POST /api/habits/unstake
// @desc    Attempt to unstake tokens after successful streak
// @access  Private
router.post('/unstake', authenticateToken, async (req, res) => {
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
    if (!user.isEligibleForRewards()) {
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
    const unstakeResult = await blockchainService.unstakeOnPolygon(
      user._id,
      user.walletAddress,
      user.totalStaked
    );

    // Update user stats
    user.totalStaked = 0;
    await user.save();

    // Update habit records
    await Habit.updateMany(
      { 
        userId: user._id, 
        failed: true, 
        unstaked: false,
        stakedAmount: { $gt: 0 }
      },
      { 
        unstaked: true,
        unstakeTransactionHash: unstakeResult.transactionHash,
        unstakeDate: new Date()
      }
    );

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

// @route   GET /api/habits/progress
// @desc    Get user progress and statistics
// @access  Private
router.get('/progress', authenticateToken, async (req, res) => {
  try {
    const user = req.user;
    const stats = user.getStats();

    // Get recent habits
    const recentHabits = await Habit.find({ userId: user._id })
      .sort({ date: -1 })
      .limit(10)
      .lean();

    // Get recent transactions
    const recentTransactions = await Transaction.getRecentTransactions(user._id, 10);

    res.json({
      success: true,
      stats,
      recentHabits,
      recentTransactions,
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

// @route   GET /api/habits/history
// @desc    Get user habit history with pagination
// @access  Private
router.get('/history', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const userId = req.user._id;

    const result = await Habit.getUserHabits(userId, parseInt(page), parseInt(limit));

    res.json({
      success: true,
      habits: result.habits,
      pagination: result.pagination
    });

  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get habit history'
    });
  }
});

// @route   GET /api/habits/transactions
// @desc    Get user transaction history
// @access  Private
router.get('/transactions', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 20, type } = req.query;
    const userId = req.user._id;

    let query = { userId };
    if (type) {
      query.type = type;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const transactions = await Transaction.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('habitId', 'habit failed date')
      .lean();
      
    const total = await Transaction.countDocuments(query);

    res.json({
      success: true,
      transactions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transaction history'
    });
  }
});

// @route   GET /api/habits/stats
// @desc    Get detailed user statistics
// @access  Private
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const userId = req.user._id;

    const habitStats = await Habit.getUserStats(userId, parseInt(days));
    const transactionStats = await Transaction.getTransactionStats(userId, parseInt(days));

    res.json({
      success: true,
      habitStats,
      transactionStats,
      user: req.user.getStats()
    });

  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get statistics'
    });
  }
});

// Helper function to analyze habit messages
function analyzeHabitMessage(message) {
  const text = message.toLowerCase();
  
  // Keywords that indicate failure
  const failureKeywords = [
    'didn\'t', 'did not', 'failed', 'missed', 'skipped', 'forgot', 
    'couldn\'t', 'could not', 'wasn\'t able', 'was not able', 'didn\'t go',
    'didn\'t do', 'didn\'t complete', 'didn\'t finish', 'didn\'t make it',
    'failed to', 'unable to', 'couldn\'t make it', 'missed out on'
  ];

  // Keywords that indicate success
  const successKeywords = [
    'completed', 'went', 'did', 'finished', 'accomplished', 'succeeded',
    'made it', 'got it done', 'finished', 'completed', 'went to',
    'did my', 'finished my', 'accomplished my', 'succeeded in'
  ];

  // Check for failure keywords
  const isFailure = failureKeywords.some(keyword => text.includes(keyword));
  
  // Check for success keywords
  const isSuccess = successKeywords.some(keyword => text.includes(keyword));

  // Extract habit name
  let habit = 'Unknown habit';
  
  // Try to extract habit from common patterns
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

export default router; 