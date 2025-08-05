import { logger } from '@elizaos/core';
import { z } from 'zod';
import { ethers } from 'ethers';
import { Client, AccountId, PrivateKey, TransferTransaction, Hbar, AccountBalanceQuery } from '@hashgraph/sdk';

// src/plugin.ts
var STAKING_VAULT_ABI = [
  "function stake() external payable",
  "function unstake() external",
  "function getStakedAmount(address user) external view returns (uint256)",
  "function balanceOf(address user) external view returns (uint256)",
  "event Staked(address indexed user, uint256 amount)",
  "event Unstaked(address indexed user, uint256 amount)"
];
var BlockchainService = class {
  polygonProvider;
  hederaClient;
  config;
  constructor(config) {
    this.config = config;
    this.polygonProvider = new ethers.JsonRpcProvider(config.polygonRpcUrl);
    if (config.hederaNetwork === "testnet") {
      this.hederaClient = Client.forTestnet();
    } else {
      this.hederaClient = Client.forMainnet();
    }
    const accountId = AccountId.fromString(config.hederaAccountId);
    const privateKey = PrivateKey.fromString(config.hederaPrivateKey);
    this.hederaClient.setOperator(accountId, privateKey);
  }
  async stakeOnPolygon(walletAddress, privateKey) {
    try {
      const wallet = new ethers.Wallet(privateKey, this.polygonProvider);
      const stakingContract = new ethers.Contract(
        this.config.stakingContractAddress,
        STAKING_VAULT_ABI,
        wallet
      );
      const amount = ethers.parseEther(this.config.stakingAmount);
      const tx = await stakingContract.stake({ value: amount });
      const receipt = await tx.wait();
      return {
        success: true,
        transactionHash: receipt.hash,
        amount: this.config.stakingAmount,
        blockchain: "polygon"
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        amount: this.config.stakingAmount,
        blockchain: "polygon"
      };
    }
  }
  async unstakeOnPolygon(walletAddress, privateKey) {
    try {
      const wallet = new ethers.Wallet(privateKey, this.polygonProvider);
      const stakingContract = new ethers.Contract(
        this.config.stakingContractAddress,
        STAKING_VAULT_ABI,
        wallet
      );
      const stakedAmount = await stakingContract.getStakedAmount(walletAddress);
      const tx = await stakingContract.unstake();
      const receipt = await tx.wait();
      return {
        success: true,
        transactionHash: receipt.hash,
        amount: ethers.formatEther(stakedAmount),
        blockchain: "polygon"
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        amount: "0",
        blockchain: "polygon"
      };
    }
  }
  async stakeOnHedera(walletAddress) {
    try {
      const transferTx = new TransferTransaction().addHbarTransfer(AccountId.fromString(walletAddress), new Hbar(-parseFloat(this.config.stakingAmount))).addHbarTransfer(AccountId.fromString(this.config.stakingContractAddress), new Hbar(parseFloat(this.config.stakingAmount))).setTransactionMemo("Stake for Shame - Habit Failure").freezeWith(this.hederaClient);
      const signedTx = transferTx.sign(PrivateKey.fromString(this.config.hederaPrivateKey));
      const txResponse = await signedTx.execute(this.hederaClient);
      const receipt = await txResponse.getReceipt(this.hederaClient);
      return {
        success: true,
        transactionHash: txResponse.transactionId.toString(),
        amount: this.config.stakingAmount,
        blockchain: "hedera"
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        amount: this.config.stakingAmount,
        blockchain: "hedera"
      };
    }
  }
  async unstakeOnHedera(walletAddress) {
    try {
      const transferTx = new TransferTransaction().addHbarTransfer(AccountId.fromString(this.config.stakingContractAddress), new Hbar(-parseFloat(this.config.stakingAmount))).addHbarTransfer(AccountId.fromString(walletAddress), new Hbar(parseFloat(this.config.stakingAmount))).setTransactionMemo("Stake for Shame - Unstaking Reward").freezeWith(this.hederaClient);
      const signedTx = transferTx.sign(PrivateKey.fromString(this.config.hederaPrivateKey));
      const txResponse = await signedTx.execute(this.hederaClient);
      const receipt = await txResponse.getReceipt(this.hederaClient);
      return {
        success: true,
        transactionHash: txResponse.transactionId.toString(),
        amount: this.config.stakingAmount,
        blockchain: "hedera"
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        amount: this.config.stakingAmount,
        blockchain: "hedera"
      };
    }
  }
  async getPolygonBalance(address) {
    try {
      const balance = await this.polygonProvider.getBalance(address);
      return ethers.formatEther(balance);
    } catch (error) {
      return "0";
    }
  }
  async getHederaBalance(accountId) {
    try {
      const accountBalance = await new AccountBalanceQuery().setAccountId(AccountId.fromString(accountId)).execute(this.hederaClient);
      return accountBalance.hbars.toString();
    } catch (error) {
      return "0";
    }
  }
  async getWalletInfo(address, blockchain) {
    let balance = "0";
    if (blockchain === "polygon") {
      balance = await this.getPolygonBalance(address);
    } else if (blockchain === "hedera") {
      balance = await this.getHederaBalance(address);
    }
    return {
      address,
      balance,
      blockchain
    };
  }
};

// src/habit-tracker.ts
var HabitTracker = class {
  habits = /* @__PURE__ */ new Map();
  addHabitEntry(userId, habit, failed, blockchain, stakedAmount, transactionHash) {
    const entry = {
      id: `${userId}-${Date.now()}`,
      userId,
      habit,
      failed,
      date: (/* @__PURE__ */ new Date()).toISOString(),
      stakedAmount,
      transactionHash,
      blockchain,
      unstaked: false
    };
    if (!this.habits.has(userId)) {
      this.habits.set(userId, []);
    }
    this.habits.get(userId).push(entry);
    return entry;
  }
  getUserHabits(userId) {
    return this.habits.get(userId) || [];
  }
  getHabitById(habitId) {
    for (const userHabits of this.habits.values()) {
      const habit = userHabits.find((h) => h.id === habitId);
      if (habit) return habit;
    }
    return void 0;
  }
  updateHabitUnstaked(habitId, unstakeTransactionHash) {
    const habit = this.getHabitById(habitId);
    if (habit) {
      habit.unstaked = true;
      habit.unstakeTransactionHash = unstakeTransactionHash;
      return true;
    }
    return false;
  }
  analyzeUserProgress(userId, daysToAnalyze = 30) {
    const userHabits = this.getUserHabits(userId);
    const cutoffDate = /* @__PURE__ */ new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToAnalyze);
    const recentHabits = userHabits.filter(
      (habit) => new Date(habit.date) >= cutoffDate
    );
    const totalHabits = recentHabits.length;
    const failedHabits = recentHabits.filter((habit) => habit.failed).length;
    const successRate = totalHabits > 0 ? (totalHabits - failedHabits) / totalHabits * 100 : 0;
    let consecutiveSuccesses = 0;
    const sortedHabits = recentHabits.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    for (const habit of sortedHabits) {
      if (!habit.failed) {
        consecutiveSuccesses++;
      } else {
        break;
      }
    }
    const totalStaked = recentHabits.filter((habit) => habit.failed && habit.stakedAmount && !habit.unstaked).reduce((sum, habit) => sum + parseFloat(habit.stakedAmount || "0"), 0).toString();
    const canUnstake = consecutiveSuccesses >= 7;
    const lastFailure = sortedHabits.find((habit) => habit.failed);
    const lastFailureDate = lastFailure?.date;
    return {
      totalHabits,
      failedHabits,
      successRate,
      consecutiveSuccesses,
      totalStaked,
      canUnstake,
      lastFailureDate
    };
  }
  getFailedHabitsForUnstaking(userId) {
    const userHabits = this.getUserHabits(userId);
    return userHabits.filter(
      (habit) => habit.failed && habit.stakedAmount && !habit.unstaked
    );
  }
  getHabitStreak(userId) {
    const userHabits = this.getUserHabits(userId);
    const sortedHabits = userHabits.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    let streak = 0;
    for (const habit of sortedHabits) {
      if (!habit.failed) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  }
  getTotalStakedAmount(userId) {
    const userHabits = this.getUserHabits(userId);
    return userHabits.filter((habit) => habit.failed && habit.stakedAmount && !habit.unstaked).reduce((sum, habit) => sum + parseFloat(habit.stakedAmount || "0"), 0).toString();
  }
  shouldStakeForFailure(userId, habit) {
    const userHabits = this.getUserHabits(userId);
    const recentFailures = userHabits.filter(
      (h) => h.habit === habit && h.failed && new Date(h.date) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1e3)
      // Last 7 days
    );
    if (recentFailures.length === 0) return true;
    const lastFailure = recentFailures[recentFailures.length - 1];
    const daysSinceLastFailure = (Date.now() - new Date(lastFailure.date).getTime()) / (24 * 60 * 60 * 1e3);
    return daysSinceLastFailure >= 3;
  }
  getHabitHistory(userId, habit) {
    const userHabits = this.getUserHabits(userId);
    return userHabits.filter((h) => h.habit === habit).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }
  clearUserData(userId) {
    this.habits.delete(userId);
  }
};

// src/service.ts
var StakeForShameService = class _StakeForShameService extends Service {
  constructor(runtime) {
    super(runtime);
    this.runtime = runtime;
    this.habitTracker = new HabitTracker();
  }
  static serviceType = "stake-for-shame";
  capabilityDescription = "Crypto-powered habit accountability bot that stakes tokens when users fail habits";
  blockchainService;
  habitTracker;
  config;
  static async start(runtime) {
    const service = new _StakeForShameService(runtime);
    await service.init();
    return service;
  }
  static async stop(runtime) {
    const service = runtime.getService(_StakeForShameService);
    if (service) {
      await service.stop();
    }
  }
  async stop() {
  }
  async init() {
    this.config = {
      polygonRpcUrl: "https://polygon-rpc.com",
      hederaNetwork: "testnet",
      hederaAccountId: "",
      hederaPrivateKey: "",
      stakingAmount: "5",
      stakingContractAddress: ""
    };
  }
  async configure(config) {
    this.config = { ...this.config, ...config };
    this.blockchainService = new BlockchainService(this.config);
  }
  async processHabitFailure(userId, habit, blockchain = "polygon", walletAddress, privateKey) {
    const shouldStake = this.habitTracker.shouldStakeForFailure(userId, habit);
    let stakingResult;
    let stakedAmount;
    let transactionHash;
    if (shouldStake && walletAddress) {
      try {
        if (blockchain === "polygon" && privateKey) {
          stakingResult = await this.blockchainService.stakeOnPolygon(walletAddress, privateKey);
        } else if (blockchain === "hedera") {
          stakingResult = await this.blockchainService.stakeOnHedera(walletAddress);
        }
        if (stakingResult?.success) {
          stakedAmount = stakingResult.amount;
          transactionHash = stakingResult.transactionHash;
        }
      } catch (error) {
        console.error("Staking failed:", error);
      }
    }
    const entry = this.habitTracker.addHabitEntry(
      userId,
      habit,
      true,
      // failed
      blockchain,
      stakedAmount,
      transactionHash
    );
    let message;
    if (shouldStake && stakingResult?.success) {
      message = `Staking ${stakingResult.amount} ${blockchain === "polygon" ? "MATIC" : "HTM"} for punishment. Transaction: ${transactionHash}`;
    } else if (shouldStake && !stakingResult?.success) {
      message = `Failed to stake tokens due to blockchain error: ${stakingResult?.error || "Unknown error"}`;
    } else {
      message = `Habit failure recorded. No staking required (recent failure already penalized).`;
    }
    return { entry, stakingResult, message };
  }
  async processHabitSuccess(userId, habit, blockchain = "polygon") {
    const entry = this.habitTracker.addHabitEntry(
      userId,
      habit,
      false,
      // success
      blockchain
    );
    const analysis = this.habitTracker.analyzeUserProgress(userId);
    let message = `Great job! Habit success recorded. Current streak: ${analysis.consecutiveSuccesses} days.`;
    if (analysis.canUnstake) {
      message += ` You've earned the right to unstake your previous penalties!`;
    }
    return { entry, message };
  }
  async attemptUnstaking(userId, blockchain = "polygon", walletAddress, privateKey) {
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
        message: "Wallet address required for unstaking."
      };
    }
    const failedHabits = this.habitTracker.getFailedHabitsForUnstaking(userId);
    const unstakingResults = [];
    for (const habit of failedHabits) {
      try {
        let unstakingResult;
        if (blockchain === "polygon" && privateKey) {
          unstakingResult = await this.blockchainService.unstakeOnPolygon(walletAddress, privateKey);
        } else if (blockchain === "hedera") {
          unstakingResult = await this.blockchainService.unstakeOnHedera(walletAddress);
        } else {
          continue;
        }
        if (unstakingResult.success) {
          this.habitTracker.updateHabitUnstaked(habit.id, unstakingResult.transactionHash);
          unstakingResults.push(unstakingResult);
        }
      } catch (error) {
        console.error("Unstaking failed for habit:", habit.id, error);
      }
    }
    if (unstakingResults.length > 0) {
      const totalUnstaked = unstakingResults.reduce((sum, result) => sum + parseFloat(result.amount), 0);
      return {
        success: true,
        message: `Successfully unstaked ${totalUnstaked} ${blockchain === "polygon" ? "MATIC" : "HTM"}! Congratulations on your consistent progress!`,
        unstakingResults
      };
    } else {
      return {
        success: false,
        message: "Failed to unstake any tokens. Please try again later."
      };
    }
  }
  async getUserProgress(userId) {
    return this.habitTracker.analyzeUserProgress(userId);
  }
  async getUserHabits(userId) {
    return this.habitTracker.getUserHabits(userId);
  }
  async getHabitHistory(userId, habit) {
    return this.habitTracker.getHabitHistory(userId, habit);
  }
  async getTotalStakedAmount(userId) {
    return this.habitTracker.getTotalStakedAmount(userId);
  }
  async getHabitStreak(userId) {
    return this.habitTracker.getHabitStreak(userId);
  }
  async getWalletInfo(address, blockchain) {
    return this.blockchainService.getWalletInfo(address, blockchain);
  }
  async clearUserData(userId) {
    this.habitTracker.clearUserData(userId);
  }
};

// src/plugin.ts
var configSchema = z.object({
  POLYGON_RPC_URL: z.string().optional(),
  HEDERA_NETWORK: z.enum(["testnet", "mainnet"]).default("testnet"),
  HEDERA_ACCOUNT_ID: z.string().optional(),
  HEDERA_PRIVATE_KEY: z.string().optional(),
  STAKING_AMOUNT: z.string().default("5"),
  STAKING_CONTRACT_ADDRESS: z.string().optional()
});
var processHabitFailureAction = {
  name: "PROCESS_HABIT_FAILURE",
  similes: ["HABIT_FAILED", "STAKING_PUNISHMENT", "FAILED_HABIT"],
  description: "Process a habit failure and stake tokens as punishment",
  validate: async (runtime, message, state) => {
    const content = message.content;
    const text = content.text?.toLowerCase() || "";
    const failureKeywords = [
      "didn't",
      "did not",
      "failed",
      "missed",
      "skipped",
      "forgot",
      "couldn't",
      "could not",
      "wasn't able",
      "was not able"
    ];
    return failureKeywords.some((keyword) => text.includes(keyword));
  },
  handler: async (runtime, message, state, options, callback, responses) => {
    try {
      const service = runtime.getService(StakeForShameService);
      if (!service) {
        throw new Error("Stake for Shame service not available");
      }
      const content = message.content;
      const text = content.text || "";
      const habit = extractHabitFromMessage(text);
      const userId = message.userId || "default-user";
      const blockchain = state?.get("blockchain") || "polygon";
      const walletAddress = state?.get("walletAddress");
      const privateKey = state?.get("privateKey");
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
          actions: ["PROCESS_HABIT_FAILURE"],
          source: message.content.source
        });
      }
      return {
        text: result.message,
        success: true,
        data: {
          actions: ["PROCESS_HABIT_FAILURE"],
          source: message.content.source,
          habitEntry: result.entry,
          stakingResult: result.stakingResult
        }
      };
    } catch (error) {
      logger.error("Error in ProcessHabitFailure action:", error);
      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error))
      };
    }
  },
  examples: [
    {
      input: "I didn't go to the gym today.",
      output: "Staking 5 MATIC for punishment. Transaction: 0x1234..."
    },
    {
      input: "Failed to meditate this morning.",
      output: "Staking 5 MATIC for punishment. Transaction: 0x5678..."
    }
  ]
};
var processHabitSuccessAction = {
  name: "PROCESS_HABIT_SUCCESS",
  similes: ["HABIT_SUCCESS", "COMPLETED_HABIT", "SUCCESSFUL_HABIT"],
  description: "Process a habit success and track progress",
  validate: async (runtime, message, state) => {
    const content = message.content;
    const text = content.text?.toLowerCase() || "";
    const successKeywords = [
      "completed",
      "finished",
      "did",
      "went",
      "exercised",
      "meditated",
      "studied",
      "worked out",
      "read",
      "practiced",
      "accomplished"
    ];
    return successKeywords.some((keyword) => text.includes(keyword));
  },
  handler: async (runtime, message, state, options, callback, responses) => {
    try {
      const service = runtime.getService(StakeForShameService);
      if (!service) {
        throw new Error("Stake for Shame service not available");
      }
      const content = message.content;
      const text = content.text || "";
      const habit = extractHabitFromMessage(text);
      const userId = message.userId || "default-user";
      const blockchain = state?.get("blockchain") || "polygon";
      const result = await service.processHabitSuccess(userId, habit, blockchain);
      if (callback) {
        await callback({
          text: result.message,
          actions: ["PROCESS_HABIT_SUCCESS"],
          source: message.content.source
        });
      }
      return {
        text: result.message,
        success: true,
        data: {
          actions: ["PROCESS_HABIT_SUCCESS"],
          source: message.content.source,
          habitEntry: result.entry
        }
      };
    } catch (error) {
      logger.error("Error in ProcessHabitSuccess action:", error);
      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error))
      };
    }
  },
  examples: [
    {
      input: "I went to the gym today!",
      output: "Great job! Habit success recorded. Current streak: 3 days."
    },
    {
      input: "Completed my meditation session.",
      output: "Great job! Habit success recorded. Current streak: 5 days."
    }
  ]
};
var attemptUnstakingAction = {
  name: "ATTEMPT_UNSTAKING",
  similes: ["UNSTAKE_TOKENS", "RECLAIM_STAKED", "REWARD_PROGRESS"],
  description: "Attempt to unstake tokens if user has shown consistent progress",
  validate: async (runtime, message, state) => {
    const content = message.content;
    const text = content.text?.toLowerCase() || "";
    const unstakingKeywords = [
      "unstake",
      "reclaim",
      "reward",
      "progress",
      "consistent",
      "streak"
    ];
    return unstakingKeywords.some((keyword) => text.includes(keyword));
  },
  handler: async (runtime, message, state, options, callback, responses) => {
    try {
      const service = runtime.getService(StakeForShameService);
      if (!service) {
        throw new Error("Stake for Shame service not available");
      }
      const userId = message.userId || "default-user";
      const blockchain = state?.get("blockchain") || "polygon";
      const walletAddress = state?.get("walletAddress");
      const privateKey = state?.get("privateKey");
      const result = await service.attemptUnstaking(
        userId,
        blockchain,
        walletAddress,
        privateKey
      );
      if (callback) {
        await callback({
          text: result.message,
          actions: ["ATTEMPT_UNSTAKING"],
          source: message.content.source
        });
      }
      return {
        text: result.message,
        success: true,
        data: {
          actions: ["ATTEMPT_UNSTAKING"],
          source: message.content.source,
          unstakingResults: result.unstakingResults
        }
      };
    } catch (error) {
      logger.error("Error in AttemptUnstaking action:", error);
      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error))
      };
    }
  },
  examples: [
    {
      input: "Can I unstake my tokens?",
      output: "Successfully unstaked 15 MATIC! Congratulations on your consistent progress!"
    },
    {
      input: "I've been consistent for a week, can I get my rewards?",
      output: "Successfully unstaked 10 MATIC! Congratulations on your consistent progress!"
    }
  ]
};
var getProgressAction = {
  name: "GET_PROGRESS",
  similes: ["CHECK_PROGRESS", "VIEW_STATS", "HABIT_STATS"],
  description: "Get user progress and habit statistics",
  validate: async (runtime, message, state) => {
    const content = message.content;
    const text = content.text?.toLowerCase() || "";
    const progressKeywords = [
      "progress",
      "stats",
      "statistics",
      "how am i doing",
      "streak",
      "summary",
      "report",
      "status"
    ];
    return progressKeywords.some((keyword) => text.includes(keyword));
  },
  handler: async (runtime, message, state, options, callback, responses) => {
    try {
      const service = runtime.getService(StakeForShameService);
      if (!service) {
        throw new Error("Stake for Shame service not available");
      }
      const userId = message2.userId || "default-user";
      const progress = await service.getUserProgress(userId);
      const totalStaked = await service.getTotalStakedAmount(userId);
      const streak = await service.getHabitStreak(userId);
      const message2 = `\u{1F4CA} **Your Progress Report:**
\u2022 Current Streak: ${streak} days
\u2022 Success Rate: ${progress.successRate.toFixed(1)}%
\u2022 Total Staked: ${totalStaked} tokens
\u2022 Failed Habits: ${progress.failedHabits}
\u2022 Can Unstake: ${progress.canUnstake ? "Yes" : "No"}

${progress.canUnstake ? "\u{1F389} You've earned the right to unstake your penalties!" : `Keep going! You need ${7 - progress.consecutiveSuccesses} more consecutive successful days to unstake.`}`;
      if (callback) {
        await callback({
          text: message2,
          actions: ["GET_PROGRESS"],
          source: message2.content.source
        });
      }
      return {
        text: message2,
        success: true,
        data: {
          actions: ["GET_PROGRESS"],
          source: message2.content.source,
          progress,
          totalStaked,
          streak
        }
      };
    } catch (error) {
      logger.error("Error in GetProgress action:", error);
      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error))
      };
    }
  },
  examples: [
    {
      input: "How am I doing?",
      output: "\u{1F4CA} Your Progress Report: Current Streak: 5 days, Success Rate: 85.7%..."
    },
    {
      input: "Show me my stats",
      output: "\u{1F4CA} Your Progress Report: Current Streak: 3 days, Success Rate: 75.0%..."
    }
  ]
};
function extractHabitFromMessage(text) {
  const lowerText = text.toLowerCase();
  const habitPatterns = [
    { keywords: ["gym", "workout", "exercise"], habit: "going to the gym" },
    { keywords: ["meditate", "meditation"], habit: "meditation" },
    { keywords: ["read", "reading"], habit: "reading" },
    { keywords: ["study", "studying"], habit: "studying" },
    { keywords: ["run", "running"], habit: "running" },
    { keywords: ["walk", "walking"], habit: "walking" },
    { keywords: ["write", "writing"], habit: "writing" },
    { keywords: ["code", "coding", "programming"], habit: "coding" },
    { keywords: ["pray", "prayer"], habit: "prayer" },
    { keywords: ["yoga"], habit: "yoga" }
  ];
  for (const pattern of habitPatterns) {
    if (pattern.keywords.some((keyword) => lowerText.includes(keyword))) {
      return pattern.habit;
    }
  }
  const words = text.split(" ");
  const commonVerbs = ["go", "went", "did", "do", "practice", "complete", "finish"];
  for (let i = 0; i < words.length - 1; i++) {
    if (commonVerbs.includes(words[i].toLowerCase())) {
      return words.slice(i + 1).join(" ").toLowerCase();
    }
  }
  return "habit";
}
var StakeForShamePlugin = class {
  name = "stake-for-shame";
  version = "1.0.0";
  description = "Crypto-powered habit accountability bot that stakes tokens when users fail habits";
  actions = [
    processHabitFailureAction,
    processHabitSuccessAction,
    attemptUnstakingAction,
    getProgressAction
  ];
  async initialize(runtime, config) {
    try {
      const validatedConfig = configSchema.parse(config);
      const service = await StakeForShameService.start(runtime);
      await service.configure(validatedConfig);
      logger.info("Stake for Shame plugin initialized successfully");
    } catch (error) {
      logger.error("Failed to initialize Stake for Shame plugin:", error);
      throw error;
    }
  }
  async destroy(runtime) {
    await StakeForShameService.stop(runtime);
    logger.info("Stake for Shame plugin destroyed");
  }
};

export { StakeForShamePlugin, StakeForShameService };
//# sourceMappingURL=index.js.map
//# sourceMappingURL=index.js.map