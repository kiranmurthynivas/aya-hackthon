import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3
  },
  walletAddress: {
    type: String,
    default: null
  },
  walletType: {
    type: String,
    enum: ['metamask', 'walletconnect', null],
    default: null
  },
  blockchain: {
    type: String,
    enum: ['polygon', 'hedera'],
    default: 'polygon'
  },
  totalStaked: {
    type: Number,
    default: 0
  },
  totalRewarded: {
    type: Number,
    default: 0
  },
  currentStreak: {
    type: Number,
    default: 0
  },
  longestStreak: {
    type: Number,
    default: 0
  },
  totalHabits: {
    type: Number,
    default: 0
  },
  successfulHabits: {
    type: Number,
    default: 0
  },
  failedHabits: {
    type: Number,
    default: 0
  },
  lastHabitDate: {
    type: Date,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  preferences: {
    theme: {
      type: String,
      enum: ['dark', 'light'],
      default: 'dark'
    },
    notifications: {
      type: Boolean,
      default: true
    },
    stakingAmount: {
      type: Number,
      default: 0.001
    }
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

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Calculate success rate
userSchema.methods.getSuccessRate = function() {
  if (this.totalHabits === 0) return 0;
  return Math.round((this.successfulHabits / this.totalHabits) * 100);
};

// Update streak
userSchema.methods.updateStreak = function(success) {
  if (success) {
    this.currentStreak += 1;
    if (this.currentStreak > this.longestStreak) {
      this.longestStreak = this.currentStreak;
    }
  } else {
    this.currentStreak = 0;
  }
  return this.save();
};

// Check if eligible for rewards (7-day streak)
userSchema.methods.isEligibleForRewards = function() {
  return this.currentStreak >= 7;
};

// Get user stats
userSchema.methods.getStats = function() {
  return {
    totalHabits: this.totalHabits,
    successfulHabits: this.successfulHabits,
    failedHabits: this.failedHabits,
    successRate: this.getSuccessRate(),
    currentStreak: this.currentStreak,
    longestStreak: this.longestStreak,
    totalStaked: this.totalStaked,
    totalRewarded: this.totalRewarded
  };
};

const User = mongoose.model('User', userSchema);

export default User; 