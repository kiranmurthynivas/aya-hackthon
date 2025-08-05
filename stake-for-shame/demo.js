#!/usr/bin/env node

/**
 * Demo script for Stake for Shame plugin
 * This demonstrates the core functionality without requiring full ElizaOS setup
 */

const { HabitTracker } = require('./dist/habit-tracker');
const { BlockchainService } = require('./dist/blockchain');

// Mock blockchain service for demo
class MockBlockchainService {
  async stakeOnPolygon(walletAddress, privateKey) {
    console.log(`🔒 Staking 5 MATIC from ${walletAddress}...`);
    await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate blockchain delay
    return {
      success: true,
      transactionHash: '0x' + Math.random().toString(16).substr(2, 40),
      amount: '5',
      blockchain: 'polygon'
    };
  }

  async unstakeOnPolygon(walletAddress, privateKey) {
    console.log(`💰 Unstaking tokens for ${walletAddress}...`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    return {
      success: true,
      transactionHash: '0x' + Math.random().toString(16).substr(2, 40),
      amount: '15',
      blockchain: 'polygon'
    };
  }
}

// Demo conversation flow
async function runDemo() {
  console.log('🤝💰 Welcome to Stake for Shame Demo!');
  console.log('=====================================\n');

  const habitTracker = new HabitTracker();
  const blockchainService = new MockBlockchainService();
  const userId = 'demo-user';
  const walletAddress = '0x1234567890123456789012345678901234567890';

  // Simulate user interactions
  const interactions = [
    {
      message: "I didn't go to the gym today.",
      type: 'failure',
      habit: 'going to the gym'
    },
    {
      message: "I went to the gym today!",
      type: 'success',
      habit: 'going to the gym'
    },
    {
      message: "Failed to meditate this morning.",
      type: 'failure',
      habit: 'meditation'
    },
    {
      message: "Completed my meditation session.",
      type: 'success',
      habit: 'meditation'
    },
    {
      message: "I went to the gym today!",
      type: 'success',
      habit: 'going to the gym'
    },
    {
      message: "I went to the gym today!",
      type: 'success',
      habit: 'going to the gym'
    },
    {
      message: "I went to the gym today!",
      type: 'success',
      habit: 'going to the gym'
    },
    {
      message: "I went to the gym today!",
      type: 'success',
      habit: 'going to the gym'
    },
    {
      message: "I went to the gym today!",
      type: 'success',
      habit: 'going to the gym'
    },
    {
      message: "I went to the gym today!",
      type: 'success',
      habit: 'going to the gym'
    },
    {
      message: "I went to the gym today!",
      type: 'success',
      habit: 'going to the gym'
    }
  ];

  for (let i = 0; i < interactions.length; i++) {
    const interaction = interactions[i];
    
    console.log(`\n👤 User: "${interaction.message}"`);
    
    if (interaction.type === 'failure') {
      // Check if we should stake for this failure
      const shouldStake = habitTracker.shouldStakeForFailure(userId, interaction.habit);
      
      if (shouldStake) {
        const stakingResult = await blockchainService.stakeOnPolygon(walletAddress, 'mock-private-key');
        
        if (stakingResult.success) {
          const entry = habitTracker.addHabitEntry(
            userId,
            interaction.habit,
            true,
            'polygon',
            stakingResult.amount,
            stakingResult.transactionHash
          );
          
          console.log(`🤖 Bot: Staking ${stakingResult.amount} MATIC for punishment. Transaction: ${stakingResult.transactionHash}`);
        }
      } else {
        const entry = habitTracker.addHabitEntry(userId, interaction.habit, true, 'polygon');
        console.log(`🤖 Bot: Habit failure recorded. No staking required (recent failure already penalized).`);
      }
    } else {
      const entry = habitTracker.addHabitEntry(userId, interaction.habit, false, 'polygon');
      const analysis = habitTracker.analyzeUserProgress(userId);
      
      let response = `🤖 Bot: Great job! Habit success recorded. Current streak: ${analysis.consecutiveSuccesses} days.`;
      
      if (analysis.canUnstake) {
        response += ` You've earned the right to unstake your previous penalties!`;
      }
      
      console.log(response);
    }

    // Show progress every few interactions
    if ((i + 1) % 3 === 0) {
      const progress = habitTracker.analyzeUserProgress(userId);
      console.log(`\n📊 Progress Update:`);
      console.log(`   • Current Streak: ${progress.consecutiveSuccesses} days`);
      console.log(`   • Success Rate: ${progress.successRate.toFixed(1)}%`);
      console.log(`   • Total Staked: ${progress.totalStaked} tokens`);
      console.log(`   • Can Unstake: ${progress.canUnstake ? 'Yes' : 'No'}`);
    }

    // Wait a bit between interactions
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  // Final unstaking attempt
  console.log(`\n👤 User: "Can I unstake my tokens?"`);
  
  const finalProgress = habitTracker.analyzeUserProgress(userId);
  if (finalProgress.canUnstake) {
    const failedHabits = habitTracker.getFailedHabitsForUnstaking(userId);
    let totalUnstaked = 0;
    
    for (const habit of failedHabits) {
      const unstakingResult = await blockchainService.unstakeOnPolygon(walletAddress, 'mock-private-key');
      if (unstakingResult.success) {
        habitTracker.updateHabitUnstaked(habit.id, unstakingResult.transactionHash);
        totalUnstaked += parseFloat(unstakingResult.amount);
      }
    }
    
    console.log(`🤖 Bot: Successfully unstaked ${totalUnstaked} MATIC! Congratulations on your consistent progress!`);
  } else {
    console.log(`🤖 Bot: You need ${7 - finalProgress.consecutiveSuccesses} more consecutive successful days to unstake.`);
  }

  // Final stats
  console.log(`\n📈 Final Statistics:`);
  const finalStats = habitTracker.analyzeUserProgress(userId);
  console.log(`   • Total Habits Tracked: ${finalStats.totalHabits}`);
  console.log(`   • Failed Habits: ${finalStats.failedHabits}`);
  console.log(`   • Success Rate: ${finalStats.successRate.toFixed(1)}%`);
  console.log(`   • Longest Streak: ${finalStats.consecutiveSuccesses} days`);
  console.log(`   • Total Staked: ${finalStats.totalStaked} tokens`);

  console.log(`\n🎉 Demo completed! Thanks for trying Stake for Shame!`);
}

// Run the demo
if (require.main === module) {
  runDemo().catch(console.error);
}

module.exports = { runDemo }; 