// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title StakingVault
 * @dev A simple staking vault for habit accountability
 */
contract StakingVault is ReentrancyGuard, Ownable {
    // Mapping from user address to staked amount
    mapping(address => uint256) public stakedAmounts;
    
    // Mapping from user address to staking timestamp
    mapping(address => uint256) public stakingTimestamps;
    
    // Total staked amount
    uint256 public totalStaked;
    
    // Events
    event Staked(address indexed user, uint256 amount, uint256 timestamp);
    event Unstaked(address indexed user, uint256 amount, uint256 timestamp);
    event EmergencyWithdraw(address indexed user, uint256 amount);
    
    // Minimum staking period (7 days)
    uint256 public constant MIN_STAKING_PERIOD = 7 days;
    
    // Minimum staking amount
    uint256 public constant MIN_STAKE_AMOUNT = 0.001 ether;
    
    /**
     * @dev Stake tokens for habit accountability
     */
    function stake() external payable nonReentrant {
        require(msg.value >= MIN_STAKE_AMOUNT, "Amount too small");
        require(msg.value > 0, "Cannot stake 0");
        
        // Add to user's staked amount
        stakedAmounts[msg.sender] += msg.value;
        stakingTimestamps[msg.sender] = block.timestamp;
        totalStaked += msg.value;
        
        emit Staked(msg.sender, msg.value, block.timestamp);
    }
    
    /**
     * @dev Unstake tokens after minimum period
     */
    function unstake() external nonReentrant {
        uint256 userStaked = stakedAmounts[msg.sender];
        require(userStaked > 0, "No tokens staked");
        
        uint256 stakingTime = stakingTimestamps[msg.sender];
        require(block.timestamp >= stakingTime + MIN_STAKING_PERIOD, "Minimum staking period not met");
        
        // Reset user's staked amount
        stakedAmounts[msg.sender] = 0;
        stakingTimestamps[msg.sender] = 0;
        totalStaked -= userStaked;
        
        // Transfer tokens back to user
        (bool success, ) = payable(msg.sender).call{value: userStaked}("");
        require(success, "Transfer failed");
        
        emit Unstaked(msg.sender, userStaked, block.timestamp);
    }
    
    /**
     * @dev Get staked amount for a user
     */
    function getStakedAmount(address user) external view returns (uint256) {
        return stakedAmounts[user];
    }
    
    /**
     * @dev Get staking timestamp for a user
     */
    function getStakingTimestamp(address user) external view returns (uint256) {
        return stakingTimestamps[user];
    }
    
    /**
     * @dev Check if user can unstake
     */
    function canUnstake(address user) external view returns (bool) {
        uint256 userStaked = stakedAmounts[user];
        if (userStaked == 0) return false;
        
        uint256 stakingTime = stakingTimestamps[user];
        return block.timestamp >= stakingTime + MIN_STAKING_PERIOD;
    }
    
    /**
     * @dev Get time remaining until unstaking is allowed
     */
    function getTimeUntilUnstake(address user) external view returns (uint256) {
        uint256 userStaked = stakedAmounts[user];
        if (userStaked == 0) return 0;
        
        uint256 stakingTime = stakingTimestamps[user];
        uint256 requiredTime = stakingTime + MIN_STAKING_PERIOD;
        
        if (block.timestamp >= requiredTime) return 0;
        return requiredTime - block.timestamp;
    }
    
    /**
     * @dev Emergency withdraw function (owner only)
     */
    function emergencyWithdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No balance to withdraw");
        
        (bool success, ) = payable(owner()).call{value: balance}("");
        require(success, "Transfer failed");
        
        emit EmergencyWithdraw(owner(), balance);
    }
    
    /**
     * @dev Get contract balance
     */
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @dev Receive function to accept ETH
     */
    receive() external payable {
        // Accept ETH transfers
    }
} 