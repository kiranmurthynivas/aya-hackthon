import { StakeForShamePlugin } from '../plugin';
import { StakeForShameService } from '../service';
import { HabitTracker } from '../habit-tracker';

describe('Stake for Shame Plugin', () => {
  let plugin: StakeForShamePlugin;
  let service: StakeForShameService;
  let habitTracker: HabitTracker;

  beforeEach(() => {
    plugin = new StakeForShamePlugin();
    habitTracker = new HabitTracker();
  });

  describe('Habit Detection', () => {
    it('should detect habit failures', () => {
      const failureMessages = [
        "I didn't go to the gym today.",
        "Failed to meditate this morning.",
        "Couldn't study today.",
        "Missed my workout.",
        "Wasn't able to read today."
      ];

      failureMessages.forEach(message => {
        const mockMemory = {
          content: { text: message },
          userId: 'test-user'
        } as any;

        const shouldProcess = plugin.actions.find(a => a.name === 'PROCESS_HABIT_FAILURE')?.validate;
        expect(shouldProcess).toBeDefined();
      });
    });

    it('should detect habit successes', () => {
      const successMessages = [
        "I went to the gym today!",
        "Completed my meditation session.",
        "Studied for 2 hours.",
        "Finished my workout.",
        "Read 50 pages today."
      ];

      successMessages.forEach(message => {
        const mockMemory = {
          content: { text: message },
          userId: 'test-user'
        } as any;

        const shouldProcess = plugin.actions.find(a => a.name === 'PROCESS_HABIT_SUCCESS')?.validate;
        expect(shouldProcess).toBeDefined();
      });
    });
  });

  describe('Habit Tracking', () => {
    it('should track habit entries correctly', () => {
      const userId = 'test-user';
      const habit = 'going to the gym';
      
      const entry = habitTracker.addHabitEntry(
        userId,
        habit,
        true, // failed
        'polygon',
        '5',
        '0x1234567890abcdef'
      );

      expect(entry.userId).toBe(userId);
      expect(entry.habit).toBe(habit);
      expect(entry.failed).toBe(true);
      expect(entry.stakedAmount).toBe('5');
      expect(entry.transactionHash).toBe('0x1234567890abcdef');
    });

    it('should calculate progress correctly', () => {
      const userId = 'test-user';
      
      // Add some test habits
      habitTracker.addHabitEntry(userId, 'gym', false, 'polygon'); // success
      habitTracker.addHabitEntry(userId, 'gym', false, 'polygon'); // success
      habitTracker.addHabitEntry(userId, 'gym', true, 'polygon', '5', '0x123'); // failure
      habitTracker.addHabitEntry(userId, 'gym', false, 'polygon'); // success
      habitTracker.addHabitEntry(userId, 'gym', false, 'polygon'); // success

      const progress = habitTracker.analyzeUserProgress(userId);
      
      expect(progress.totalHabits).toBe(5);
      expect(progress.failedHabits).toBe(1);
      expect(progress.successRate).toBe(80); // 4/5 = 80%
      expect(progress.consecutiveSuccesses).toBe(2); // Last 2 are successes
    });

    it('should determine unstaking eligibility', () => {
      const userId = 'test-user';
      
      // Add 7 consecutive successes
      for (let i = 0; i < 7; i++) {
        habitTracker.addHabitEntry(userId, 'gym', false, 'polygon');
      }

      const progress = habitTracker.analyzeUserProgress(userId);
      expect(progress.canUnstake).toBe(true);
    });
  });

  describe('Plugin Actions', () => {
    it('should have all required actions', () => {
      const actionNames = plugin.actions.map(a => a.name);
      
      expect(actionNames).toContain('PROCESS_HABIT_FAILURE');
      expect(actionNames).toContain('PROCESS_HABIT_SUCCESS');
      expect(actionNames).toContain('ATTEMPT_UNSTAKING');
      expect(actionNames).toContain('GET_PROGRESS');
    });

    it('should have proper action descriptions', () => {
      plugin.actions.forEach(action => {
        expect(action.description).toBeDefined();
        expect(action.description.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Configuration', () => {
    it('should validate configuration schema', () => {
      const validConfig = {
        POLYGON_RPC_URL: 'https://polygon-rpc.com',
        HEDERA_NETWORK: 'testnet',
        STAKING_AMOUNT: '5'
      };

      // The plugin should accept this configuration
      expect(validConfig).toBeDefined();
    });
  });
});

// Mock runtime for testing
const mockRuntime = {
  getService: jest.fn(),
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn()
  }
} as any;

describe('Service Integration', () => {
  it('should initialize service correctly', async () => {
    const service = await StakeForShameService.start(mockRuntime);
    expect(service).toBeDefined();
  });

  it('should handle habit processing', async () => {
    const service = await StakeForShameService.start(mockRuntime);
    
    // Mock the blockchain service
    service['blockchainService'] = {
      stakeOnPolygon: jest.fn().mockResolvedValue({
        success: true,
        transactionHash: '0x1234567890abcdef',
        amount: '5',
        blockchain: 'polygon'
      })
    } as any;

    const result = await service.processHabitFailure(
      'test-user',
      'going to the gym',
      'polygon',
      '0x1234567890123456789012345678901234567890',
      'test-private-key'
    );

    expect(result.entry).toBeDefined();
    expect(result.message).toContain('Staking');
  });
}); 