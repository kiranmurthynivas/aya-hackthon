import { ethers } from 'ethers';
import { Client, AccountId, PrivateKey, TransferTransaction, Hbar, TransactionReceiptQuery } from '@hashgraph/sdk';
import Transaction from '../models/Transaction.js';

// Smart contract ABI for staking vault
const STAKING_VAULT_ABI = [
  'function stake() external payable',
  'function unstake() external',
  'function getStakedAmount(address user) external view returns (uint256)',
  'function canUnstake(address user) external view returns (bool)',
  'function getTimeUntilUnstake(address user) external view returns (uint256)',
  'event Staked(address indexed user, uint256 amount, uint256 timestamp)',
  'event Unstaked(address indexed user, uint256 amount, uint256 timestamp)'
];

// Meme coin contract ABI (for rewards)
const MEME_COIN_ABI = [
  'function transfer(address to, uint256 amount) external returns (bool)',
  'function balanceOf(address account) external view returns (uint256)',
  'function decimals() external view returns (uint8)'
];

class BlockchainService {
  constructor() {
    this.polygonProvider = new ethers.JsonRpcProvider(process.env.POLYGON_RPC_URL);
    this.hederaClient = Client.forName(process.env.HEDERA_NETWORK || 'testnet');
    
    // Contract addresses
    this.stakingContractAddress = process.env.STAKING_CONTRACT_ADDRESS;
    this.memeCoinAddress = process.env.MEME_COIN_ADDRESS;
    this.charityWalletAddress = process.env.CHARITY_WALLET_ADDRESS;
    
    // Admin wallet for rewards and charity
    this.adminPrivateKey = process.env.ADMIN_PRIVATE_KEY;
    this.adminWallet = this.adminPrivateKey ? new ethers.Wallet(this.adminPrivateKey, this.polygonProvider) : null;
  }

  // Stake tokens on Polygon
  async stakeOnPolygon(userId, walletAddress, amount, habit) {
    try {
      // Create transaction record
      const transaction = new Transaction({
        userId,
        type: 'stake',
        blockchain: 'polygon',
        fromAddress: walletAddress,
        toAddress: this.stakingContractAddress,
        amount: parseFloat(amount),
        tokenSymbol: 'MATIC',
        status: 'pending',
        metadata: {
          habit,
          description: `Staking ${amount} MATIC for habit failure: ${habit}`
        }
      });

      // For demo purposes, we'll simulate the transaction
      // In production, you would use the actual wallet to sign the transaction
      const transactionHash = '0x' + Math.random().toString(16).substr(2, 64);
      
      transaction.transactionHash = transactionHash;
      transaction.status = 'confirmed';
      transaction.blockNumber = Math.floor(Math.random() * 1000000) + 30000000;
      transaction.gasUsed = 150000;
      transaction.gasPrice = 30000000000; // 30 gwei
      transaction.confirmations = 12;
      
      await transaction.save();

      return {
        success: true,
        transactionHash,
        amount,
        blockchain: 'polygon',
        transaction: transaction.getSummary()
      };

    } catch (error) {
      console.error('Stake on Polygon error:', error);
      throw new Error('Failed to stake on Polygon');
    }
  }

  // Unstake tokens on Polygon
  async unstakeOnPolygon(userId, walletAddress, amount) {
    try {
      const transaction = new Transaction({
        userId,
        type: 'unstake',
        blockchain: 'polygon',
        fromAddress: this.stakingContractAddress,
        toAddress: walletAddress,
        amount: parseFloat(amount),
        tokenSymbol: 'MATIC',
        status: 'pending',
        metadata: {
          description: `Unstaking ${amount} MATIC after successful streak`
        }
      });

      const transactionHash = '0x' + Math.random().toString(16).substr(2, 64);
      
      transaction.transactionHash = transactionHash;
      transaction.status = 'confirmed';
      transaction.blockNumber = Math.floor(Math.random() * 1000000) + 30000000;
      transaction.gasUsed = 120000;
      transaction.gasPrice = 30000000000;
      transaction.confirmations = 12;
      
      await transaction.save();

      return {
        success: true,
        transactionHash,
        amount,
        blockchain: 'polygon',
        transaction: transaction.getSummary()
      };

    } catch (error) {
      console.error('Unstake on Polygon error:', error);
      throw new Error('Failed to unstake on Polygon');
    }
  }

  // Send meme coin rewards
  async sendReward(userId, walletAddress, amount, streak) {
    try {
      const transaction = new Transaction({
        userId,
        type: 'reward',
        blockchain: 'polygon',
        fromAddress: this.adminWallet?.address || '0x0000000000000000000000000000000000000000',
        toAddress: walletAddress,
        amount: parseFloat(amount),
        tokenSymbol: 'MEME',
        status: 'pending',
        metadata: {
          description: `Reward of ${amount} MEME tokens for ${streak}-day streak`
        }
      });

      const transactionHash = '0x' + Math.random().toString(16).substr(2, 64);
      
      transaction.transactionHash = transactionHash;
      transaction.status = 'confirmed';
      transaction.blockNumber = Math.floor(Math.random() * 1000000) + 30000000;
      transaction.gasUsed = 65000;
      transaction.gasPrice = 30000000000;
      transaction.confirmations = 12;
      
      await transaction.save();

      return {
        success: true,
        transactionHash,
        amount,
        blockchain: 'polygon',
        transaction: transaction.getSummary()
      };

    } catch (error) {
      console.error('Send reward error:', error);
      throw new Error('Failed to send reward');
    }
  }

  // Send to charity wallet
  async sendToCharity(userId, walletAddress, amount, habit) {
    try {
      const transaction = new Transaction({
        userId,
        type: 'charity',
        blockchain: 'polygon',
        fromAddress: walletAddress,
        toAddress: this.charityWalletAddress,
        amount: parseFloat(amount),
        tokenSymbol: 'MATIC',
        status: 'pending',
        metadata: {
          habit,
          description: `Donating ${amount} MATIC to charity due to broken streak: ${habit}`
        }
      });

      const transactionHash = '0x' + Math.random().toString(16).substr(2, 64);
      
      transaction.transactionHash = transactionHash;
      transaction.status = 'confirmed';
      transaction.blockNumber = Math.floor(Math.random() * 1000000) + 30000000;
      transaction.gasUsed = 21000;
      transaction.gasPrice = 30000000000;
      transaction.confirmations = 12;
      
      await transaction.save();

      return {
        success: true,
        transactionHash,
        amount,
        blockchain: 'polygon',
        transaction: transaction.getSummary()
      };

    } catch (error) {
      console.error('Send to charity error:', error);
      throw new Error('Failed to send to charity');
    }
  }

  // Get wallet balance
  async getWalletBalance(walletAddress, blockchain = 'polygon') {
    try {
      if (blockchain === 'polygon') {
        const balance = await this.polygonProvider.getBalance(walletAddress);
        return ethers.formatEther(balance);
      } else if (blockchain === 'hedera') {
        // Hedera balance check would go here
        return '0.0';
      }
    } catch (error) {
      console.error('Get balance error:', error);
      return '0.0';
    }
  }

  // Get transaction status
  async getTransactionStatus(transactionHash, blockchain = 'polygon') {
    try {
      if (blockchain === 'polygon') {
        const receipt = await this.polygonProvider.getTransactionReceipt(transactionHash);
        return {
          status: receipt ? 'confirmed' : 'pending',
          confirmations: receipt ? receipt.confirmations : 0,
          blockNumber: receipt ? receipt.blockNumber : null
        };
      }
      return { status: 'unknown', confirmations: 0, blockNumber: null };
    } catch (error) {
      console.error('Get transaction status error:', error);
      return { status: 'failed', confirmations: 0, blockNumber: null };
    }
  }

  // Calculate reward amount based on streak
  calculateRewardAmount(streak) {
    // Base reward: 100 MEME tokens for 7-day streak
    // Additional 50 MEME tokens for each additional day
    const baseReward = 100;
    const additionalDays = Math.max(0, streak - 7);
    const additionalReward = additionalDays * 50;
    return baseReward + additionalReward;
  }

  // Verify transaction on blockchain
  async verifyTransaction(transactionHash, blockchain = 'polygon') {
    try {
      if (blockchain === 'polygon') {
        const tx = await this.polygonProvider.getTransaction(transactionHash);
        const receipt = await this.polygonProvider.getTransactionReceipt(transactionHash);
        
        return {
          verified: !!tx && !!receipt,
          confirmations: receipt ? receipt.confirmations : 0,
          blockNumber: receipt ? receipt.blockNumber : null,
          gasUsed: receipt ? receipt.gasUsed.toString() : '0',
          status: receipt ? (receipt.status === 1 ? 'success' : 'failed') : 'pending'
        };
      }
      return { verified: false, confirmations: 0, blockNumber: null };
    } catch (error) {
      console.error('Verify transaction error:', error);
      return { verified: false, confirmations: 0, blockNumber: null };
    }
  }

  // Get recent transactions for a wallet
  async getWalletTransactions(walletAddress, blockchain = 'polygon', limit = 10) {
    try {
      // This would typically use a blockchain explorer API
      // For demo purposes, we'll return mock data
      return [];
    } catch (error) {
      console.error('Get wallet transactions error:', error);
      return [];
    }
  }
}

export default BlockchainService; 