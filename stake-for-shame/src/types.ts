export interface HabitEntry {
  id: string;
  userId: string;
  habit: string;
  failed: boolean;
  date: string;
  stakedAmount?: string;
  transactionHash?: string;
  blockchain: 'polygon' | 'hedera';
  unstaked?: boolean;
  unstakeTransactionHash?: string;
}

export interface StakingConfig {
  polygonRpcUrl: string;
  hederaNetwork: 'testnet' | 'mainnet';
  hederaAccountId: string;
  hederaPrivateKey: string;
  stakingAmount: string;
  stakingContractAddress: string;
}

export interface StakingResult {
  success: boolean;
  transactionHash?: string;
  error?: string;
  amount: string;
  blockchain: 'polygon' | 'hedera';
}

export interface UnstakingResult {
  success: boolean;
  transactionHash?: string;
  error?: string;
  amount: string;
  blockchain: 'polygon' | 'hedera';
}

export interface HabitAnalysis {
  totalHabits: number;
  failedHabits: number;
  successRate: number;
  consecutiveSuccesses: number;
  totalStaked: string;
  canUnstake: boolean;
  lastFailureDate?: string;
}

export interface WalletInfo {
  address: string;
  balance: string;
  blockchain: 'polygon' | 'hedera';
} 