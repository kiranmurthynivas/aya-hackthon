import type {
  Action,
  ActionResult,
  Content,
  GenerateTextParams,
  HandlerCallback,
  IAgentRuntime,
  Memory,
  Plugin,
  Provider,
  ProviderResult,
  State,
} from '@elizaos/core';
import { ModelType, Service, logger } from '@elizaos/core';
import { z } from 'zod';
import { StakeForShameService } from './service';

/**
 * Configuration schema for the Stake for Shame plugin
 */
const configSchema = z.object({
  POLYGON_RPC_URL: z.string().optional(),
  HEDERA_NETWORK: z.enum(['testnet', 'mainnet']).default('testnet'),
  HEDERA_ACCOUNT_ID: z.string().optional(),
  HEDERA_PRIVATE_KEY: z.string().optional(),
  STAKING_AMOUNT: z.string().default('5'),
  STAKING_CONTRACT_ADDRESS: z.string().optional(),
});

/**
 * Action for processing habit failures and staking tokens
 */
const processHabitFailureAction: Action = {
  name: 'PROCESS_HABIT_FAILURE',
  similes: ['HABIT_FAILED', 'STAKING_PUNISHMENT', 'FAILED_HABIT'],
  description: 'Process a habit failure and stake tokens as punishment',

  validate: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined
  ): Promise<boolean> => {
    const content = message.content as Content;
    const text = content.text?.toLowerCase() || '';
    
    // Check if the message indicates a habit failure
    const failureKeywords = [
      'didn\'t', 'did not', 'failed', 'missed', 'skipped', 'forgot',
      'couldn\'t', 'could not', 'wasn\'t able', 'was not able'
    ];
    
    return failureKeywords.some(keyword => text.includes(keyword));
  },

  handler: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined,
    options: any,
    callback?: HandlerCallback,
    responses?: Memory[]
  ): Promise<ActionResult> => {
    try {
      const service = runtime.getService(StakeForShameService) as StakeForShameService;
      if (!service) {
        throw new Error('Stake for Shame service not available');
      }

      const content = message.content as Content;
      const text = content.text || '';
      
      // Extract habit from the message
      const habit = extractHabitFromMessage(text);
      const userId = message.userId || 'default-user';
      
      // Get blockchain preference from state or use default
      const blockchain = (state?.get('blockchain') as 'polygon' | 'hedera') || 'polygon';
      
      // Get wallet info from state if available
      const walletAddress = state?.get('walletAddress') as string;
      const privateKey = state?.get('privateKey') as string;

      const result = await service.processHabitFailure(
        userId,
        habit,
        blockchain,
        walletAddress,
        privateKey
      );

      if (callback) {
        await callback({
          text: result.message,
          actions: ['PROCESS_HABIT_FAILURE'],
          source: message.content.source,
        });
      }

      return {
        text: result.message,
        success: true,
        data: {
          actions: ['PROCESS_HABIT_FAILURE'],
          source: message.content.source,
          habitEntry: result.entry,
          stakingResult: result.stakingResult,
        },
      };
    } catch (error) {
      logger.error('Error in ProcessHabitFailure action:', error);
      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  },

  examples: [
    {
      input: "I didn't go to the gym today.",
      output: "Staking 5 MATIC for punishment. Transaction: 0x1234...",
    },
    {
      input: "Failed to meditate this morning.",
      output: "Staking 5 MATIC for punishment. Transaction: 0x5678...",
    },
  ],
};

/**
 * Action for processing habit successes
 */
const processHabitSuccessAction: Action = {
  name: 'PROCESS_HABIT_SUCCESS',
  similes: ['HABIT_SUCCESS', 'COMPLETED_HABIT', 'SUCCESSFUL_HABIT'],
  description: 'Process a habit success and track progress',

  validate: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined
  ): Promise<boolean> => {
    const content = message.content as Content;
    const text = content.text?.toLowerCase() || '';
    
    // Check if the message indicates a habit success
    const successKeywords = [
      'completed', 'finished', 'did', 'went', 'exercised', 'meditated',
      'studied', 'worked out', 'read', 'practiced', 'accomplished'
    ];
    
    return successKeywords.some(keyword => text.includes(keyword));
  },

  handler: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined,
    options: any,
    callback?: HandlerCallback,
    responses?: Memory[]
  ): Promise<ActionResult> => {
    try {
      const service = runtime.getService(StakeForShameService) as StakeForShameService;
      if (!service) {
        throw new Error('Stake for Shame service not available');
      }

      const content = message.content as Content;
      const text = content.text || '';
      
      const habit = extractHabitFromMessage(text);
      const userId = message.userId || 'default-user';
      const blockchain = (state?.get('blockchain') as 'polygon' | 'hedera') || 'polygon';

      const result = await service.processHabitSuccess(userId, habit, blockchain);

      if (callback) {
        await callback({
          text: result.message,
          actions: ['PROCESS_HABIT_SUCCESS'],
          source: message.content.source,
        });
      }

      return {
        text: result.message,
        success: true,
        data: {
          actions: ['PROCESS_HABIT_SUCCESS'],
          source: message.content.source,
          habitEntry: result.entry,
        },
      };
    } catch (error) {
      logger.error('Error in ProcessHabitSuccess action:', error);
      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  },

  examples: [
    {
      input: "I went to the gym today!",
      output: "Great job! Habit success recorded. Current streak: 3 days.",
    },
    {
      input: "Completed my meditation session.",
      output: "Great job! Habit success recorded. Current streak: 5 days.",
    },
  ],
};

/**
 * Action for attempting to unstake tokens based on progress
 */
const attemptUnstakingAction: Action = {
  name: 'ATTEMPT_UNSTAKING',
  similes: ['UNSTAKE_TOKENS', 'RECLAIM_STAKED', 'REWARD_PROGRESS'],
  description: 'Attempt to unstake tokens if user has shown consistent progress',

  validate: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined
  ): Promise<boolean> => {
    const content = message.content as Content;
    const text = content.text?.toLowerCase() || '';
    
    const unstakingKeywords = [
      'unstake', 'reclaim', 'reward', 'progress', 'consistent', 'streak'
    ];
    
    return unstakingKeywords.some(keyword => text.includes(keyword));
  },

  handler: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined,
    options: any,
    callback?: HandlerCallback,
    responses?: Memory[]
  ): Promise<ActionResult> => {
    try {
      const service = runtime.getService(StakeForShameService) as StakeForShameService;
      if (!service) {
        throw new Error('Stake for Shame service not available');
      }

      const userId = message.userId || 'default-user';
      const blockchain = (state?.get('blockchain') as 'polygon' | 'hedera') || 'polygon';
      const walletAddress = state?.get('walletAddress') as string;
      const privateKey = state?.get('privateKey') as string;

      const result = await service.attemptUnstaking(
        userId,
        blockchain,
        walletAddress,
        privateKey
      );

      if (callback) {
        await callback({
          text: result.message,
          actions: ['ATTEMPT_UNSTAKING'],
          source: message.content.source,
        });
      }

      return {
        text: result.message,
        success: true,
        data: {
          actions: ['ATTEMPT_UNSTAKING'],
          source: message.content.source,
          unstakingResults: result.unstakingResults,
        },
      };
    } catch (error) {
      logger.error('Error in AttemptUnstaking action:', error);
      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  },

  examples: [
    {
      input: "Can I unstake my tokens?",
      output: "Successfully unstaked 15 MATIC! Congratulations on your consistent progress!",
    },
    {
      input: "I've been consistent for a week, can I get my rewards?",
      output: "Successfully unstaked 10 MATIC! Congratulations on your consistent progress!",
    },
  ],
};

/**
 * Action for getting user progress and statistics
 */
const getProgressAction: Action = {
  name: 'GET_PROGRESS',
  similes: ['CHECK_PROGRESS', 'VIEW_STATS', 'HABIT_STATS'],
  description: 'Get user progress and habit statistics',

  validate: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined
  ): Promise<boolean> => {
    const content = message.content as Content;
    const text = content.text?.toLowerCase() || '';
    
    const progressKeywords = [
      'progress', 'stats', 'statistics', 'how am i doing', 'streak',
      'summary', 'report', 'status'
    ];
    
    return progressKeywords.some(keyword => text.includes(keyword));
  },

  handler: async (
    runtime: IAgentRuntime,
    message: Memory,
    state: State | undefined,
    options: any,
    callback?: HandlerCallback,
    responses?: Memory[]
  ): Promise<ActionResult> => {
    try {
      const service = runtime.getService(StakeForShameService) as StakeForShameService;
      if (!service) {
        throw new Error('Stake for Shame service not available');
      }

      const userId = message.userId || 'default-user';
      const progress = await service.getUserProgress(userId);
      const totalStaked = await service.getTotalStakedAmount(userId);
      const streak = await service.getHabitStreak(userId);

      const message = `📊 **Your Progress Report:**
• Current Streak: ${streak} days
• Success Rate: ${progress.successRate.toFixed(1)}%
• Total Staked: ${totalStaked} tokens
• Failed Habits: ${progress.failedHabits}
• Can Unstake: ${progress.canUnstake ? 'Yes' : 'No'}

${progress.canUnstake ? '🎉 You\'ve earned the right to unstake your penalties!' : `Keep going! You need ${7 - progress.consecutiveSuccesses} more consecutive successful days to unstake.`}`;

      if (callback) {
        await callback({
          text: message,
          actions: ['GET_PROGRESS'],
          source: message.content.source,
        });
      }

      return {
        text: message,
        success: true,
        data: {
          actions: ['GET_PROGRESS'],
          source: message.content.source,
          progress,
          totalStaked,
          streak,
        },
      };
    } catch (error) {
      logger.error('Error in GetProgress action:', error);
      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  },

  examples: [
    {
      input: "How am I doing?",
      output: "📊 Your Progress Report: Current Streak: 5 days, Success Rate: 85.7%...",
    },
    {
      input: "Show me my stats",
      output: "📊 Your Progress Report: Current Streak: 3 days, Success Rate: 75.0%...",
    },
  ],
};

/**
 * Helper function to extract habit from user message
 */
function extractHabitFromMessage(text: string): string {
  const lowerText = text.toLowerCase();
  
  // Common habit patterns
  const habitPatterns = [
    { keywords: ['gym', 'workout', 'exercise'], habit: 'going to the gym' },
    { keywords: ['meditate', 'meditation'], habit: 'meditation' },
    { keywords: ['read', 'reading'], habit: 'reading' },
    { keywords: ['study', 'studying'], habit: 'studying' },
    { keywords: ['run', 'running'], habit: 'running' },
    { keywords: ['walk', 'walking'], habit: 'walking' },
    { keywords: ['write', 'writing'], habit: 'writing' },
    { keywords: ['code', 'coding', 'programming'], habit: 'coding' },
    { keywords: ['pray', 'prayer'], habit: 'prayer' },
    { keywords: ['yoga'], habit: 'yoga' },
  ];

  for (const pattern of habitPatterns) {
    if (pattern.keywords.some(keyword => lowerText.includes(keyword))) {
      return pattern.habit;
    }
  }

  // If no specific pattern matches, try to extract from the message
  const words = text.split(' ');
  const commonVerbs = ['go', 'went', 'did', 'do', 'practice', 'complete', 'finish'];
  
  for (let i = 0; i < words.length - 1; i++) {
    if (commonVerbs.includes(words[i].toLowerCase())) {
      return words.slice(i + 1).join(' ').toLowerCase();
    }
  }

  return 'habit';
}

/**
 * Stake for Shame Plugin
 */
export class StakeForShamePlugin implements Plugin {
  name = 'stake-for-shame';
  version = '1.0.0';
  description = 'Crypto-powered habit accountability bot that stakes tokens when users fail habits';

  actions = [
    processHabitFailureAction,
    processHabitSuccessAction,
    attemptUnstakingAction,
    getProgressAction,
  ];

  async initialize(runtime: IAgentRuntime, config: Record<string, string>): Promise<void> {
    try {
      const validatedConfig = configSchema.parse(config);
      
      const service = await StakeForShameService.start(runtime);
      await service.configure(validatedConfig);
      
      logger.info('Stake for Shame plugin initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Stake for Shame plugin:', error);
      throw error;
    }
  }

  async destroy(runtime: IAgentRuntime): Promise<void> {
    await StakeForShameService.stop(runtime);
    logger.info('Stake for Shame plugin destroyed');
  }
} 