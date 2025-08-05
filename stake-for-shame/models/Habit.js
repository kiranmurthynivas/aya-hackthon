import mongoose from 'mongoose';

const habitSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  habit: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  failed: {
    type: Boolean,
    required: true
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  stakedAmount: {
    type: Number,
    default: 0
  },
  transactionHash: {
    type: String,
    default: null
  },
  blockchain: {
    type: String,
    enum: ['polygon', 'hedera'],
    required: true
  },
  unstaked: {
    type: Boolean,
    default: false
  },
  unstakeTransactionHash: {
    type: String,
    default: null
  },
  unstakeDate: {
    type: Date,
    default: null
  },
  rewardAmount: {
    type: Number,
    default: 0
  },
  rewardTransactionHash: {
    type: String,
    default: null
  },
  rewardDate: {
    type: Date,
    default: null
  },
  charityDonation: {
    type: Boolean,
    default: false
  },
  charityTransactionHash: {
    type: String,
    default: null
  },
  charityAmount: {
    type: Number,
    default: 0
  },
  notes: {
    type: String,
    trim: true
  },
  tags: [{
    type: String,
    trim: true
  }],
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

// Index for efficient queries
habitSchema.index({ userId: 1, date: -1 });
habitSchema.index({ userId: 1, failed: 1 });
habitSchema.index({ transactionHash: 1 }, { unique: true, sparse: true });

// Virtual for streak calculation
habitSchema.virtual('isStreakBreaker').get(function() {
  return this.failed;
});

// Method to get habit summary
habitSchema.methods.getSummary = function() {
  return {
    id: this._id,
    habit: this.habit,
    failed: this.failed,
    date: this.date,
    stakedAmount: this.stakedAmount,
    transactionHash: this.transactionHash,
    blockchain: this.blockchain,
    unstaked: this.unstaked,
    rewardAmount: this.rewardAmount,
    charityDonation: this.charityDonation
  };
};

// Static method to get user habits with pagination
habitSchema.statics.getUserHabits = async function(userId, page = 1, limit = 20) {
  const skip = (page - 1) * limit;
  
  const habits = await this.find({ userId })
    .sort({ date: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
    
  const total = await this.countDocuments({ userId });
  
  return {
    habits,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  };
};

// Static method to get user stats
habitSchema.statics.getUserStats = async function(userId, days = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  const stats = await this.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId), date: { $gte: startDate } } },
    {
      $group: {
        _id: null,
        totalHabits: { $sum: 1 },
        failedHabits: { $sum: { $cond: ['$failed', 1, 0] } },
        successfulHabits: { $sum: { $cond: ['$failed', 0, 1] } },
        totalStaked: { $sum: '$stakedAmount' },
        totalRewarded: { $sum: '$rewardAmount' },
        totalCharity: { $sum: '$charityAmount' }
      }
    }
  ]);
  
  if (stats.length === 0) {
    return {
      totalHabits: 0,
      failedHabits: 0,
      successfulHabits: 0,
      successRate: 0,
      totalStaked: 0,
      totalRewarded: 0,
      totalCharity: 0
    };
  }
  
  const stat = stats[0];
  return {
    totalHabits: stat.totalHabits,
    failedHabits: stat.failedHabits,
    successfulHabits: stat.successfulHabits,
    successRate: stat.totalHabits > 0 ? Math.round((stat.successfulHabits / stat.totalHabits) * 100) : 0,
    totalStaked: stat.totalStaked,
    totalRewarded: stat.totalRewarded,
    totalCharity: stat.totalCharity
  };
};

const Habit = mongoose.model('Habit', habitSchema);

export default Habit; 