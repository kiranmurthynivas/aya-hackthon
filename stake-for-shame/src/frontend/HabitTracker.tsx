import React, { useState, useEffect } from 'react';
import { clsx } from 'clsx';

interface HabitEntry {
  id: string;
  userId: string;
  habit: string;
  failed: boolean;
  date: string;
  stakedAmount?: string;
  transactionHash?: string;
  blockchain: 'polygon' | 'hedera';
  unstaked?: boolean;
}

interface HabitAnalysis {
  totalHabits: number;
  failedHabits: number;
  successRate: number;
  consecutiveSuccesses: number;
  totalStaked: string;
  canUnstake: boolean;
  lastFailureDate?: string;
}

interface HabitTrackerProps {
  userId?: string;
  onHabitSubmit?: (habit: string, failed: boolean) => void;
  onUnstake?: () => void;
  className?: string;
}

export function HabitTracker({
  userId = 'default-user',
  onHabitSubmit,
  onUnstake,
  className
}: HabitTrackerProps) {
  const [habits, setHabits] = useState<HabitEntry[]>([]);
  const [analysis, setAnalysis] = useState<HabitAnalysis | null>(null);
  const [newHabit, setNewHabit] = useState('');
  const [isFailure, setIsFailure] = useState(false);
  const [loading, setLoading] = useState(false);

  // Mock data for demo
  useEffect(() => {
    const mockHabits: HabitEntry[] = [
      {
        id: '1',
        userId,
        habit: 'going to the gym',
        failed: true,
        date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        stakedAmount: '5',
        transactionHash: '0x1234567890abcdef',
        blockchain: 'polygon'
      },
      {
        id: '2',
        userId,
        habit: 'going to the gym',
        failed: false,
        date: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
        blockchain: 'polygon'
      },
      {
        id: '3',
        userId,
        habit: 'meditation',
        failed: true,
        date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        stakedAmount: '5',
        transactionHash: '0xabcdef1234567890',
        blockchain: 'polygon'
      },
      {
        id: '4',
        userId,
        habit: 'meditation',
        failed: false,
        date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
        blockchain: 'polygon'
      },
      {
        id: '5',
        userId,
        habit: 'going to the gym',
        failed: false,
        date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        blockchain: 'polygon'
      },
      {
        id: '6',
        userId,
        habit: 'going to the gym',
        failed: false,
        date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        blockchain: 'polygon'
      },
      {
        id: '7',
        userId,
        habit: 'going to the gym',
        failed: false,
        date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        blockchain: 'polygon'
      }
    ];

    setHabits(mockHabits);
    calculateAnalysis(mockHabits);
  }, [userId]);

  const calculateAnalysis = (habitList: HabitEntry[]) => {
    const totalHabits = habitList.length;
    const failedHabits = habitList.filter(h => h.failed).length;
    const successRate = totalHabits > 0 ? ((totalHabits - failedHabits) / totalHabits) * 100 : 0;
    
    // Calculate consecutive successes
    let consecutiveSuccesses = 0;
    const sortedHabits = habitList.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    for (const habit of sortedHabits) {
      if (!habit.failed) {
        consecutiveSuccesses++;
      } else {
        break;
      }
    }

    const totalStaked = habitList
      .filter(habit => habit.failed && habit.stakedAmount && !habit.unstaked)
      .reduce((sum, habit) => sum + parseFloat(habit.stakedAmount || '0'), 0)
      .toString();

    const canUnstake = consecutiveSuccesses >= 7;

    setAnalysis({
      totalHabits,
      failedHabits,
      successRate,
      consecutiveSuccesses,
      totalStaked,
      canUnstake
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabit.trim()) return;

    setLoading(true);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const newEntry: HabitEntry = {
      id: Date.now().toString(),
      userId,
      habit: newHabit,
      failed: isFailure,
      date: new Date().toISOString(),
      blockchain: 'polygon',
      ...(isFailure && {
        stakedAmount: '5',
        transactionHash: '0x' + Math.random().toString(16).substr(2, 40)
      })
    };

    setHabits(prev => [newEntry, ...prev]);
    calculateAnalysis([newEntry, ...habits]);
    
    onHabitSubmit?.(newHabit, isFailure);
    
    setNewHabit('');
    setIsFailure(false);
    setLoading(false);
  };

  const handleUnstake = async () => {
    if (!analysis?.canUnstake) return;
    
    setLoading(true);
    
    // Simulate unstaking
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Mark failed habits as unstaked
    setHabits(prev => prev.map(habit => 
      habit.failed && !habit.unstaked 
        ? { ...habit, unstaked: true, unstakeTransactionHash: '0x' + Math.random().toString(16).substr(2, 40) }
        : habit
    ));
    
    onUnstake?.();
    setLoading(false);
  };

  return (
    <div className={clsx('p-6 bg-white rounded-lg shadow-lg', className)}>
      <h2 className="text-2xl font-bold mb-6 text-gray-800">🤝💰 Stake for Shame</h2>
      
      {/* Progress Overview */}
      {analysis && (
        <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg">
          <h3 className="text-lg font-semibold mb-3 text-gray-700">📊 Your Progress</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{analysis.consecutiveSuccesses}</div>
              <div className="text-sm text-gray-600">Day Streak</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{analysis.successRate.toFixed(1)}%</div>
              <div className="text-sm text-gray-600">Success Rate</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-red-600">{analysis.totalStaked}</div>
              <div className="text-sm text-gray-600">MATIC Staked</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{analysis.totalHabits}</div>
              <div className="text-sm text-gray-600">Total Habits</div>
            </div>
          </div>
          
          {analysis.canUnstake && (
            <div className="mt-4 p-3 bg-green-100 border border-green-300 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-green-800 font-medium">🎉 You can unstake your tokens!</span>
                <button
                  onClick={handleUnstake}
                  disabled={loading}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  {loading ? 'Unstaking...' : 'Unstake Tokens'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add New Habit */}
      <form onSubmit={handleSubmit} className="mb-6">
        <div className="flex flex-col space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              What habit did you work on today?
            </label>
            <input
              type="text"
              value={newHabit}
              onChange={(e) => setNewHabit(e.target.value)}
              placeholder="e.g., going to the gym, meditation, reading..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={loading}
            />
          </div>
          
          <div className="flex space-x-4">
            <label className="flex items-center">
              <input
                type="radio"
                checked={!isFailure}
                onChange={() => setIsFailure(false)}
                className="mr-2"
                disabled={loading}
              />
              <span className="text-green-600 font-medium">✅ Completed</span>
            </label>
            <label className="flex items-center">
              <input
                type="radio"
                checked={isFailure}
                onChange={() => setIsFailure(true)}
                className="mr-2"
                disabled={loading}
              />
              <span className="text-red-600 font-medium">❌ Failed</span>
            </label>
          </div>
          
          <button
            type="submit"
            disabled={!newHabit.trim() || loading}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Processing...' : 'Submit Habit'}
          </button>
        </div>
      </form>

      {/* Recent Habits */}
      <div>
        <h3 className="text-lg font-semibold mb-3 text-gray-700">📝 Recent Habits</h3>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {habits.slice(0, 10).map((habit) => (
            <div
              key={habit.id}
              className={clsx(
                'p-3 rounded-lg border',
                habit.failed
                  ? 'bg-red-50 border-red-200'
                  : 'bg-green-50 border-green-200'
              )}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-medium text-gray-800">{habit.habit}</span>
                  <div className="text-sm text-gray-600">
                    {new Date(habit.date).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  {habit.failed ? (
                    <span className="text-red-600">❌ Failed</span>
                  ) : (
                    <span className="text-green-600">✅ Completed</span>
                  )}
                  {habit.stakedAmount && (
                    <span className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded">
                      {habit.unstaked ? 'Unstaked' : `Staked ${habit.stakedAmount} MATIC`}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
} 