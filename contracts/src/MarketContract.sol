// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title MarketContract
 * @notice Binary YES/NO prediction market with AI-generated odds
 */
contract MarketContract is ReentrancyGuard {
    enum MarketState { Active, Resolved, Cancelled }

    struct Market {
        string question;
        uint256 deadline;
        uint256 createdAt;
        address creator;
        MarketState state;
        bool outcome; // true = YES, false = NO
    }

    struct AmmState {
        uint256 yesReserve;
        uint256 noReserve;
        uint256 totalShares;
    }

    struct AiOdds {
        uint256 odds; // 0-10000 (basis points, e.g., 7000 = 70%)
        uint256 confidence; // 0-10000
        string reasoning;
        uint256 timestamp;
    }

    Market public market;
    AmmState public amm;
    AiOdds public lastOdds;

    address public factory;
    address public liquidityPool;
    address public oracle;
    address public collateral; // USDT

    mapping(address => uint256) public yesShares;
    mapping(address => uint256) public noShares;

    uint256 public tradingFee = 100; // 1%
    uint256 public constant BPS = 10000;

    event SharesPurchased(address indexed trader, bool isYes, uint256 collateralIn, uint256 sharesOut);
    event SharesSold(address indexed trader, bool isYes, uint256 sharesIn, uint256 collateralOut);
    event MarketResolved(bool outcome);
    event LiquiditySeeded(uint256 amount);
    event OddsUpdated(uint256 odds, uint256 confidence);

    modifier onlyOracle() {
        require(msg.sender == oracle, "Only oracle");
        _;
    }

    modifier onlyFactory() {
        require(msg.sender == factory, "Only factory");
        _;
    }

    modifier onlyLiquidityPool() {
        require(msg.sender == liquidityPool, "Only liquidity pool");
        _;
    }

    constructor() {
        factory = msg.sender;
    }

    function initialize(
        string memory _question,
        uint256 _deadline,
        address _collateral,
        address _liquidityPool,
        address _oracle
    ) external onlyFactory {
        require(market.createdAt == 0, "Already initialized");

        market = Market({
            question: _question,
            deadline: _deadline,
            createdAt: block.timestamp,
            creator: msg.sender,
            state: MarketState.Active,
            outcome: false
        });

        collateral = _collateral;
        liquidityPool = _liquidityPool;
        oracle = _oracle;
    }

    function seedLiquidity(uint256 amount) external onlyLiquidityPool {
        require(market.state == MarketState.Active, "Not active");
        require(amount > 0, "Zero amount");

        IERC20(collateral).transferFrom(msg.sender, address(this), amount);

        amm.yesReserve += amount;
        amm.noReserve += amount;

        emit LiquiditySeeded(amount);
    }

    function buyShares(bool isYes, uint256 collateralAmount, uint256 minSharesOut) 
        external 
        nonReentrant 
    {
        require(market.state == MarketState.Active, "Not active");
        require(block.timestamp < market.deadline, "Market closed");
        require(collateralAmount > 0, "Zero amount");

        uint256 fee = (collateralAmount * tradingFee) / BPS;
        uint256 netCollateral = collateralAmount - fee;

        // Calculate shares using constant product formula
        uint256 sharesOut;
        if (isYes) {
            sharesOut = (netCollateral * amm.yesReserve) / (amm.noReserve + netCollateral);
            amm.yesReserve -= sharesOut;
            amm.noReserve += netCollateral;
        } else {
            sharesOut = (netCollateral * amm.noReserve) / (amm.yesReserve + netCollateral);
            amm.noReserve -= sharesOut;
            amm.yesReserve += netCollateral;
        }

        require(sharesOut >= minSharesOut, "Slippage too high");

        // Update user shares
        if (isYes) {
            yesShares[msg.sender] += sharesOut;
        } else {
            noShares[msg.sender] += sharesOut;
        }

        amm.totalShares += sharesOut;

        // Transfer collateral
        IERC20(collateral).transferFrom(msg.sender, address(this), collateralAmount);

        emit SharesPurchased(msg.sender, isYes, collateralAmount, sharesOut);
    }

    function sellShares(bool isYes, uint256 sharesIn, uint256 minCollateralOut)
        external
        nonReentrant
    {
        require(market.state == MarketState.Active, "Not active");
        require(sharesIn > 0, "Zero shares");

        uint256 userShares = isYes ? yesShares[msg.sender] : noShares[msg.sender];
        require(userShares >= sharesIn, "Insufficient shares");

        // Calculate collateral out using constant product formula
        uint256 collateralOut;
        if (isYes) {
            collateralOut = (sharesIn * amm.noReserve) / (amm.yesReserve + sharesIn);
            amm.yesReserve += sharesIn;
            amm.noReserve -= collateralOut;
        } else {
            collateralOut = (sharesIn * amm.yesReserve) / (amm.noReserve + sharesIn);
            amm.noReserve += sharesIn;
            amm.yesReserve -= collateralOut;
        }

        // Deduct fee
        uint256 fee = (collateralOut * tradingFee) / BPS;
        uint256 netCollateral = collateralOut - fee;

        require(netCollateral >= minCollateralOut, "Slippage too high");

        // Update user shares
        if (isYes) {
            yesShares[msg.sender] -= sharesIn;
        } else {
            noShares[msg.sender] -= sharesIn;
        }

        amm.totalShares -= sharesIn;

        // Transfer collateral
        IERC20(collateral).transfer(msg.sender, netCollateral);

        emit SharesSold(msg.sender, isYes, sharesIn, netCollateral);
    }

    function redeemWinningShares() external nonReentrant {
        require(market.state == MarketState.Resolved, "Not resolved");

        uint256 userYes = yesShares[msg.sender];
        uint256 userNo = noShares[msg.sender];

        uint256 payout = 0;

        if (market.outcome && userYes > 0) {
            payout = userYes;
            yesShares[msg.sender] = 0;
        } else if (!market.outcome && userNo > 0) {
            payout = userNo;
            noShares[msg.sender] = 0;
        }

        if (payout > 0) {
            IERC20(collateral).transfer(msg.sender, payout);
        }
    }

    function updateOdds(uint256 _odds, uint256 _confidence, string memory _reasoning) 
        external 
        onlyOracle 
    {
        lastOdds = AiOdds({
            odds: _odds,
            confidence: _confidence,
            reasoning: _reasoning,
            timestamp: block.timestamp
        });

        emit OddsUpdated(_odds, _confidence);
    }

    function resolve(bool _outcome) external onlyOracle {
        require(market.state == MarketState.Active, "Not active");
        require(block.timestamp >= market.deadline, "Not past deadline");

        market.state = MarketState.Resolved;
        market.outcome = _outcome;

        emit MarketResolved(_outcome);
    }

    function cancel() external {
        require(
            msg.sender == factory || msg.sender == oracle,
            "Only factory or oracle"
        );
        require(market.state == MarketState.Active, "Not active");

        market.state = MarketState.Cancelled;
    }

    function getAmmState(address trader) external view returns (
        uint256 yesReserve,
        uint256 noReserve,
        uint256 userYesShares,
        uint256 userNoShares,
        uint256 yesPrice,
        uint256 noPrice
    ) {
        yesReserve = amm.yesReserve;
        noReserve = amm.noReserve;
        userYesShares = yesShares[trader];
        userNoShares = noShares[trader];

        // Prices in basis points (0-10000)
        uint256 total = amm.yesReserve + amm.noReserve;
        if (total > 0) {
            yesPrice = (amm.yesReserve * BPS) / total;
            noPrice = (amm.noReserve * BPS) / total;
        }
    }

    /// @notice Cheap view of just the market state — used by OddsMakerFactory.getActiveMarkets()
    ///         so we don't allocate a full Market struct per loop iteration.
    function marketState() external view returns (MarketState) {
        return market.state;
    }

    function getBuyAmount(bool isYes, uint256 collateralAmount) external view returns (uint256) {
        uint256 netCollateral = collateralAmount - (collateralAmount * tradingFee) / BPS;

        if (isYes) {
            return (netCollateral * amm.yesReserve) / (amm.noReserve + netCollateral);
        } else {
            return (netCollateral * amm.noReserve) / (amm.yesReserve + netCollateral);
        }
    }

    function getSellAmount(bool isYes, uint256 sharesIn) external view returns (uint256) {
        uint256 collateralOut;
        if (isYes) {
            collateralOut = (sharesIn * amm.noReserve) / (amm.yesReserve + sharesIn);
        } else {
            collateralOut = (sharesIn * amm.yesReserve) / (amm.noReserve + sharesIn);
        }

        return collateralOut - (collateralOut * tradingFee) / BPS;
    }
}
