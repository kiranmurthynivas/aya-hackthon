import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  habitId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Habit',
    default: null
  },
  type: {
    type: String,
    enum: ['stake', 'unstake', 'reward', 'charity', 'wallet_connect'],
    required: true
  },
  blockchain: {
    type: String,
    enum: ['polygon', 'hedera'],
    required: true
  },
  transactionHash: {
    type: String,
    required: true,
    unique: true
  },
  fromAddress: {
    type: String,
    required: true
  },
  toAddress: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  tokenSymbol: {
    type: String,
    default: 'MATIC'
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'failed'],
    default: 'pending'
  },
  gasUsed: {
    type: Number,
    default: 0
  },
  gasPrice: {
    type: Number,
    default: 0
  },
  blockNumber: {
    type: Number,
    default: null
  },
  confirmations: {
    type: Number,
    default: 0
  },
  error: {
    type: String,
    default: null
  },
  metadata: {
    habit: String,
    description: String,
    notes: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Indexes for efficient queries
transactionSchema.index({ userId: 1, createdAt: -1 });
transactionSchema.index({ transactionHash: 1 }, { unique: true });
transactionSchema.index({ type: 1, status: 1 });
transactionSchema.index({ blockchain: 1, status: 1 });

// Method to get transaction summary
transactionSchema.methods.getSummary = function() {
  return {
    id: this._id,
    type: this.type,
    blockchain: this.blockchain,
    transactionHash: this.transactionHash,
    amount: this.amount,
    tokenSymbol: this.tokenSymbol,
    status: this.status,
    fromAddress: this.fromAddress,
    toAddress: this.toAddress,
    createdAt: this.createdAt,
    metadata: this.metadata
  };
};

// Static method to get user transactions with pagination
transactionSchema.statics.getUserTransactions = async function(userId, page = 1, limit = 20) {
  const skip = (page - 1) * limit;
  
  const transactions = await this.find({ userId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('habitId', 'habit failed date')
    .lean();
    
  const total = await this.countDocuments({ userId });
  
  return {
    transactions,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  };
};

// Static method to get transaction stats
transactionSchema.statics.getTransactionStats = async function(userId, days = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  const stats = await this.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId), createdAt: { $gte: startDate } } },
    {
      $group: {
        _id: '$type',
        count: { $sum: 1 },
        totalAmount: { $sum: '$amount' },
        confirmedCount: { $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] } },
        failedCount: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } }
      }
    }
  ]);
  
  const result = {
    totalTransactions: 0,
    totalAmount: 0,
    confirmedTransactions: 0,
    failedTransactions: 0,
    byType: {}
  };
  
  stats.forEach(stat => {
    result.totalTransactions += stat.count;
    result.totalAmount += stat.totalAmount;
    result.confirmedTransactions += stat.confirmedCount;
    result.failedTransactions += stat.failedCount;
    result.byType[stat._id] = {
      count: stat.count,
      totalAmount: stat.totalAmount,
      confirmedCount: stat.confirmedCount,
      failedCount: stat.failedCount
    };
  });
  
  return result;
};

// Static method to get recent transactions for dashboard
transactionSchema.statics.getRecentTransactions = async function(userId, limit = 10) {
  return this.find({ userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('habitId', 'habit failed date')
    .lean();
};

// Static method to get pending transactions
transactionSchema.statics.getPendingTransactions = async function(userId) {
  return this.find({ userId, status: 'pending' })
    .sort({ createdAt: -1 })
    .lean();
};

// Static method to update transaction status
transactionSchema.statics.updateTransactionStatus = async function(transactionHash, status, additionalData = {}) {
  return this.findOneAndUpdate(
    { transactionHash },
    { 
      status,
      ...additionalData,
      updatedAt: new Date()
    },
    { new: true }
  );
};

const Transaction = mongoose.model('Transaction', transactionSchema);

export default Transaction; 