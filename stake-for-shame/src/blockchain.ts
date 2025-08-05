import { ethers } from 'ethers';
import { 
  Client, 
  AccountId, 
  PrivateKey, 
  TransferTransaction, 
  Hbar,
  TransactionReceiptQuery,
  AccountBalanceQuery
} from '@hashgraph/sdk';
import { StakingConfig, StakingResult, UnstakingResult, WalletInfo } from './types';

// Simple staking vault contract ABI (basic functions)
const STAKING_VAULT_ABI = [
  'function stake() external payable',
  'function unstake() external',
  'function getStakedAmount(address user) external view returns (uint256)',
  'function balanceOf(address user) external view returns (uint256)',
  'event Staked(address indexed user, uint256 amount)',
  'event Unstaked(address indexed user, uint256 amount)'
];

export class BlockchainService {
  private polygonProvider: ethers.JsonRpcProvider;
  private hederaClient: Client;
  private config: StakingConfig;

  constructor(config: StakingConfig) {
    this.config = config;
    this.polygonProvider = new ethers.JsonRpcProvider(config.polygonRpcUrl);
    
    // Initialize Hedera client
    if (config.hederaNetwork === 'testnet') {
      this.hederaClient = Client.forTestnet();
    } else {
      this.hederaClient = Client.forMainnet();
    }
    
    const accountId = AccountId.fromString(config.hederaAccountId);
    const privateKey = PrivateKey.fromString(config.hederaPrivateKey);
    this.hederaClient.setOperator(accountId, privateKey);
  }

  async stakeOnPolygon(walletAddress: string, privateKey: string): Promise<StakingResult> {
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
        blockchain: 'polygon'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        amount: this.config.stakingAmount,
        blockchain: 'polygon'
      };
    }
  }

  async unstakeOnPolygon(walletAddress: string, privateKey: string): Promise<UnstakingResult> {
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
        blockchain: 'polygon'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        amount: '0',
        blockchain: 'polygon'
      };
    }
  }

  async stakeOnHedera(walletAddress: string): Promise<StakingResult> {
    try {
      // For Hedera, we'll simulate staking by transferring to a designated account
      // In a real implementation, you'd use a smart contract service
      const transferTx = new TransferTransaction()
        .addHbarTransfer(AccountId.fromString(walletAddress), new Hbar(-parseFloat(this.config.stakingAmount)))
        .addHbarTransfer(AccountId.fromString(this.config.stakingContractAddress), new Hbar(parseFloat(this.config.stakingAmount)))
        .setTransactionMemo('Stake for Shame - Habit Failure')
        .freezeWith(this.hederaClient);

      const signedTx = transferTx.sign(PrivateKey.fromString(this.config.hederaPrivateKey));
      const txResponse = await signedTx.execute(this.hederaClient);
      const receipt = await txResponse.getReceipt(this.hederaClient);

      return {
        success: true,
        transactionHash: txResponse.transactionId.toString(),
        amount: this.config.stakingAmount,
        blockchain: 'hedera'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        amount: this.config.stakingAmount,
        blockchain: 'hedera'
      };
    }
  }

  async unstakeOnHedera(walletAddress: string): Promise<UnstakingResult> {
    try {
      // For Hedera, we'll simulate unstaking by transferring back from the staking account
      const transferTx = new TransferTransaction()
        .addHbarTransfer(AccountId.fromString(this.config.stakingContractAddress), new Hbar(-parseFloat(this.config.stakingAmount)))
        .addHbarTransfer(AccountId.fromString(walletAddress), new Hbar(parseFloat(this.config.stakingAmount)))
        .setTransactionMemo('Stake for Shame - Unstaking Reward')
        .freezeWith(this.hederaClient);

      const signedTx = transferTx.sign(PrivateKey.fromString(this.config.hederaPrivateKey));
      const txResponse = await signedTx.execute(this.hederaClient);
      const receipt = await txResponse.getReceipt(this.hederaClient);

      return {
        success: true,
        transactionHash: txResponse.transactionId.toString(),
        amount: this.config.stakingAmount,
        blockchain: 'hedera'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        amount: this.config.stakingAmount,
        blockchain: 'hedera'
      };
    }
  }

  async getPolygonBalance(address: string): Promise<string> {
    try {
      const balance = await this.polygonProvider.getBalance(address);
      return ethers.formatEther(balance);
    } catch (error) {
      return '0';
    }
  }

  async getHederaBalance(accountId: string): Promise<string> {
    try {
      const accountBalance = await new AccountBalanceQuery()
        .setAccountId(AccountId.fromString(accountId))
        .execute(this.hederaClient);
      
      return accountBalance.hbars.toString();
    } catch (error) {
      return '0';
    }
  }

  async getWalletInfo(address: string, blockchain: 'polygon' | 'hedera'): Promise<WalletInfo> {
    let balance = '0';
    
    if (blockchain === 'polygon') {
      balance = await this.getPolygonBalance(address);
    } else if (blockchain === 'hedera') {
      balance = await this.getHederaBalance(address);
    }

    return {
      address,
      balance,
      blockchain
    };
  }
} 