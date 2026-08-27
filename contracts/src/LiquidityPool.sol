// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./MarketContract.sol";

/**
 * @title LiquidityPool
 * @notice Protocol-owned liquidity source for AI Odds Maker markets
 */
contract LiquidityPool is ReentrancyGuard {
    struct MarketAllocation {
        uint256 allocated;
        uint256 returned;
        uint256 feesEarned;
    }

    IERC20 public collateral;
    address public factory;
    address public marketMaker;

    uint256 public totalDeposits;
    uint256 public totalAllocated;
    uint256 public totalReturned;

    mapping(address => uint256) public deposits;
    mapping(address => MarketAllocation) public allocations;

    event LiquidityDeposited(address indexed lp, uint256 amount);
    event LiquidityWithdrawn(address indexed lp, uint256 amount);
    event LiquidityAllocated(address indexed market, uint256 amount);
    event LiquidityReturned(address indexed market, uint256 principal, uint256 fees);

    modifier onlyMarketMaker() {
        require(msg.sender == marketMaker, "Only market maker");
        _;
    }

    modifier onlyFactory() {
        require(msg.sender == factory, "Only factory");
        _;
    }

    constructor(address _collateral) {
        collateral = IERC20(_collateral);
        factory = msg.sender;
    }

    function setMarketMaker(address _marketMaker) external onlyFactory {
        marketMaker = _marketMaker;
    }

    function deposit(uint256 amount) external {
        require(amount > 0, "Zero amount");

        IERC20(collateral).transferFrom(msg.sender, address(this), amount);
        deposits[msg.sender] += amount;
        totalDeposits += amount;

        emit LiquidityDeposited(msg.sender, amount);
    }

    function withdraw(uint256 amount) external {
        require(deposits[msg.sender] >= amount, "Insufficient deposit");

        deposits[msg.sender] -= amount;
        totalDeposits -= amount;

        IERC20(collateral).transfer(msg.sender, amount);

        emit LiquidityWithdrawn(msg.sender, amount);
    }

    function allocateToMarket(address market, uint256 amount) external onlyMarketMaker {
        require(totalDeposits - totalAllocated >= amount, "Insufficient available liquidity");

        // Approve the MarketContract to pull `amount` from the LP, then call
        // seedLiquidity — MarketContract.seedLiquidity is onlyLiquidityPool,
        // so only the LP can invoke it. seedLiquidity does the transferFrom
        // (LP → market) + updates the AMM reserves atomically.
        IERC20(collateral).approve(market, amount);
        MarketContract(market).seedLiquidity(amount);

        allocations[market].allocated += amount;
        totalAllocated += amount;

        emit LiquidityAllocated(market, amount);
    }

    function returnFromMarket(address market, uint256 principal, uint256 fees) external onlyMarketMaker {
        IERC20(collateral).transferFrom(market, address(this), principal + fees);

        allocations[market].returned += principal;
        allocations[market].feesEarned += fees;
        totalReturned += principal;

        emit LiquidityReturned(market, principal, fees);
    }

    function getAvailableLiquidity() external view returns (uint256) {
        return totalDeposits - totalAllocated + totalReturned;
    }

    function getMarketAllocation(address market) external view returns (MarketAllocation memory) {
        return allocations[market];
    }
}
