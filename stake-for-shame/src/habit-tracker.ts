import { HabitEntry, HabitAnalysis } from './types';

export class HabitTracker {
  private habits: Map<string, HabitEntry[]> = new Map();

  addHabitEntry(userId: string, habit: string, failed: boolean, blockchain: 'polygon' | 'hedera', stakedAmount?: string, transactionHash?: string): HabitEntry {
    const entry: HabitEntry = {
      id: `${userId}-${Date.now()}`,
      userId,
      habit,
      failed,
      date: new Date().toISOString(),
      stakedAmount,
      transactionHash,
      blockchain,
      unstaked: false
    };

    if (!this.habits.has(userId)) {
      this.habits.set(userId, []);
    }

    this.habits.get(userId)!.push(entry);
    return entry;
  }

  getUserHabits(userId: string): HabitEntry[] {
    return this.habits.get(userId) || [];
  }

  getHabitById(habitId: string): HabitEntry | undefined {
    for (const userHabits of this.habits.values()) {
      const habit = userHabits.find(h => h.id === habitId);
      if (habit) return habit;
    }
    return undefined;
  }

  updateHabitUnstaked(habitId: string, unstakeTransactionHash: string): boolean {
    const habit = this.getHabitById(habitId);
    if (habit) {
      habit.unstaked = true;
      habit.unstakeTransactionHash = unstakeTransactionHash;
      return true;
    }
    return false;
  }

  analyzeUserProgress(userId: string, daysToAnalyze: number = 30): HabitAnalysis {
    const userHabits = this.getUserHabits(userId);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToAnalyze);

    const recentHabits = userHabits.filter(habit => 
      new Date(habit.date) >= cutoffDate
    );

    const totalHabits = recentHabits.length;
    const failedHabits = recentHabits.filter(habit => habit.failed).length;
    const successRate = totalHabits > 0 ? ((totalHabits - failedHabits) / totalHabits) * 100 : 0;

    // Calculate consecutive successes
    let consecutiveSuccesses = 0;
    const sortedHabits = recentHabits.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    for (const habit of sortedHabits) {
      if (!habit.failed) {
        consecutiveSuccesses++;
      } else {
        break;
      }
    }

    // Calculate total staked amount
    const totalStaked = recentHabits
      .filter(habit => habit.failed && habit.stakedAmount && !habit.unstaked)
      .reduce((sum, habit) => sum + parseFloat(habit.stakedAmount || '0'), 0)
      .toString();

    // Determine if user can unstake (7 consecutive successful days)
    const canUnstake = consecutiveSuccesses >= 7;

    // Get last failure date
    const lastFailure = sortedHabits.find(habit => habit.failed);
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

  getFailedHabitsForUnstaking(userId: string): HabitEntry[] {
    const userHabits = this.getUserHabits(userId);
    return userHabits.filter(habit => 
      habit.failed && 
      habit.stakedAmount && 
      !habit.unstaked
    );
  }

  getHabitStreak(userId: string): number {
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

  getTotalStakedAmount(userId: string): string {
    const userHabits = this.getUserHabits(userId);
    return userHabits
      .filter(habit => habit.failed && habit.stakedAmount && !habit.unstaked)
      .reduce((sum, habit) => sum + parseFloat(habit.stakedAmount || '0'), 0)
      .toString();
  }

  shouldStakeForFailure(userId: string, habit: string): boolean {
    // Check if this is a repeated failure for the same habit
    const userHabits = this.getUserHabits(userId);
    const recentFailures = userHabits.filter(h => 
      h.habit === habit && 
      h.failed && 
      new Date(h.date) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last 7 days
    );

    // Stake if this is the first failure or if it's been more than 3 days since last failure
    if (recentFailures.length === 0) return true;
    
    const lastFailure = recentFailures[recentFailures.length - 1];
    const daysSinceLastFailure = (Date.now() - new Date(lastFailure.date).getTime()) / (24 * 60 * 60 * 1000);
    
    return daysSinceLastFailure >= 3;
  }

  getHabitHistory(userId: string, habit: string): HabitEntry[] {
    const userHabits = this.getUserHabits(userId);
    return userHabits
      .filter(h => h.habit === habit)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  clearUserData(userId: string): void {
    this.habits.delete(userId);
  }
} 