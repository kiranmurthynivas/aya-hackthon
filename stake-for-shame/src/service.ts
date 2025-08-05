import type { IAgentRuntime, Service } from '@elizaos/core';
import { BlockchainService } from './blockchain';
import { HabitTracker } from './habit-tracker';
import { StakingConfig, HabitEntry, HabitAnalysis, StakingResult, UnstakingResult } from './types';

export class StakeForShameService extends Service {
  static serviceType = 'stake-for-shame';
  capabilityDescription = 'Crypto-powered habit accountability bot that stakes tokens when users fail habits';

  private blockchainService: BlockchainService;
  private habitTracker: HabitTracker;
  private config: StakingConfig;

  constructor(protected runtime: IAgentRuntime) {
    super(runtime);
    this.habitTracker = new HabitTracker();
  }

  static async start(runtime: IAgentRuntime) {
    const service = new StakeForShameService(runtime);
    await service.init();
    return service;
  }

  static async stop(runtime: IAgentRuntime) {
    const service = runtime.getService(StakeForShameService);
    if (service) {
      await service.stop();
    }
  }

  async stop() {
    // Cleanup if needed
  }

  async init() {
    // Initialize with default config - will be updated when plugin is configured
    this.config = {
      polygonRpcUrl: 'https://polygon-rpc.com',
      hederaNetwork: 'testnet',
      hederaAccountId: '',
      hederaPrivateKey: '',
      stakingAmount: '5',
      stakingContractAddress: ''
    };
  }

  async configure(config: Partial<StakingConfig>) {
    this.config = { ...this.config, ...config };
    this.blockchainService = new BlockchainService(this.config);
  }

  async processHabitFailure(
    userId: string,
    habit: string,
    blockchain: 'polygon' | 'hedera' = 'polygon',
    walletAddress?: string,
    privateKey?: string
  ): Promise<{ entry: HabitEntry; stakingResult?: StakingResult; message: string }> {
    // Check if we should stake for this failure
    const shouldStake = this.habitTracker.shouldStakeForFailure(userId, habit);
    
    let stakingResult: StakingResult | undefined;
    let stakedAmount: string | undefined;
    let transactionHash: string | undefined;

    if (shouldStake && walletAddress) {
      try {
        if (blockchain === 'polygon' && privateKey) {
          stakingResult = await this.blockchainService.stakeOnPolygon(walletAddress, privateKey);
        } else if (blockchain === 'hedera') {
          stakingResult = await this.blockchainService.stakeOnHedera(walletAddress);
        }

        if (stakingResult?.success) {
          stakedAmount = stakingResult.amount;
          transactionHash = stakingResult.transactionHash;
        }
      } catch (error) {
        console.error('Staking failed:', error);
      }
    }

    // Record the habit entry
    const entry = this.habitTracker.addHabitEntry(
      userId,
      habit,
      true, // failed
      blockchain,
      stakedAmount,
      transactionHash
    );

    let message: string;
    if (shouldStake && stakingResult?.success) {
      message = `Staking ${stakingResult.amount} ${blockchain === 'polygon' ? 'MATIC' : 'HTM'} for punishment. Transaction: ${transactionHash}`;
    } else if (shouldStake && !stakingResult?.success) {
      message = `Failed to stake tokens due to blockchain error: ${stakingResult?.error || 'Unknown error'}`;
    } else {
      message = `Habit failure recorded. No staking required (recent failure already penalized).`;
    }

    return { entry, stakingResult, message };
  }

  async processHabitSuccess(
    userId: string,
    habit: string,
    blockchain: 'polygon' | 'hedera' = 'polygon'
  ): Promise<{ entry: HabitEntry; message: string }> {
    const entry = this.habitTracker.addHabitEntry(
      userId,
      habit,
      false, // success
      blockchain
    );

    const analysis = this.habitTracker.analyzeUserProgress(userId);
    let message = `Great job! Habit success recorded. Current streak: ${analysis.consecutiveSuccesses} days.`;

    if (analysis.canUnstake) {
      message += ` You've earned the right to unstake your previous penalties!`;
    }

    return { entry, message };
  }

  async attemptUnstaking(
    userId: string,
    blockchain: 'polygon' | 'hedera' = 'polygon',
    walletAddress?: string,
    privateKey?: string
  ): Promise<{ success: boolean; message: string; unstakingResults?: UnstakingResult[] }> {
    const analysis = this.habitTracker.analyzeUserProgress(userId);
    
    if (!analysis.canUnstake) {
      return {
        success: false,
        message: `You need ${7 - analysis.consecutiveSuccesses} more consecutive successful days to unstake your penalties.`
      };
    }

    if (!walletAddress) {
      return {
        success: false,
        message: 'Wallet address required for unstaking.'
      };
    }

    const failedHabits = this.habitTracker.getFailedHabitsForUnstaking(userId);
    const unstakingResults: UnstakingResult[] = [];

    for (const habit of failedHabits) {
      try {
        let unstakingResult: UnstakingResult;

        if (blockchain === 'polygon' && privateKey) {
          unstakingResult = await this.blockchainService.unstakeOnPolygon(walletAddress, privateKey);
        } else if (blockchain === 'hedera') {
          unstakingResult = await this.blockchainService.unstakeOnHedera(walletAddress);
        } else {
          continue;
        }

        if (unstakingResult.success) {
          this.habitTracker.updateHabitUnstaked(habit.id, unstakingResult.transactionHash!);
          unstakingResults.push(unstakingResult);
        }
      } catch (error) {
        console.error('Unstaking failed for habit:', habit.id, error);
      }
    }

    if (unstakingResults.length > 0) {
      const totalUnstaked = unstakingResults.reduce((sum, result) => sum + parseFloat(result.amount), 0);
      return {
        success: true,
        message: `Successfully unstaked ${totalUnstaked} ${blockchain === 'polygon' ? 'MATIC' : 'HTM'}! Congratulations on your consistent progress!`,
        unstakingResults
      };
    } else {
      return {
        success: false,
        message: 'Failed to unstake any tokens. Please try again later.'
      };
    }
  }

  async getUserProgress(userId: string): Promise<HabitAnalysis> {
    return this.habitTracker.analyzeUserProgress(userId);
  }

  async getUserHabits(userId: string): Promise<HabitEntry[]> {
    return this.habitTracker.getUserHabits(userId);
  }

  async getHabitHistory(userId: string, habit: string): Promise<HabitEntry[]> {
    return this.habitTracker.getHabitHistory(userId, habit);
  }

  async getTotalStakedAmount(userId: string): Promise<string> {
    return this.habitTracker.getTotalStakedAmount(userId);
  }

  async getHabitStreak(userId: string): Promise<number> {
    return this.habitTracker.getHabitStreak(userId);
  }

  async getWalletInfo(address: string, blockchain: 'polygon' | 'hedera'): Promise<any> {
    return this.blockchainService.getWalletInfo(address, blockchain);
  }

  async clearUserData(userId: string): Promise<void> {
    this.habitTracker.clearUserData(userId);
  }
} 