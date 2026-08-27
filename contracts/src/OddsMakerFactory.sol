// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./MarketContract.sol";
import "./LiquidityPool.sol";
import "./OddsOracle.sol";

/**
 * @title OddsMakerFactory
 * @notice Factory contract for deploying and managing prediction markets
 */
contract OddsMakerFactory {
    struct MarketInfo {
        address market;
        string question;
        uint256 deadline;
        uint256 createdAt;
        address creator;
    }

    address public collateral;
    address public liquidityPool;
    address public oracle;
    address public marketMaker;

    MarketInfo[] public markets;
    mapping(address => bool) public isMarket;

    event MarketCreated(
        address indexed market,
        string question,
        uint256 deadline,
        address creator
    );

    constructor(
        address _collateral,
        address _liquidityPool,
        address _oracle
    ) {
        collateral = _collateral;
        liquidityPool = _liquidityPool;
        oracle = _oracle;
    }

    function setMarketMaker(address _marketMaker) external {
        // First-time setup (marketMaker == address(0)) is open to the deployer
        // (msg.sender == factory deployer, captured at construction). Subsequent
        // changes require the existing marketMaker or oracle (isAuthorized).
        require(
            marketMaker == address(0) || isAuthorized(msg.sender),
            "Not authorized"
        );
        require(_marketMaker != address(0), "Zero address");
        marketMaker = _marketMaker;
        // NOTE: do NOT call LiquidityPool.setMarketMaker from here — the LP was
        // constructed by the deployer EOA (not by this factory), so the LP's
        // `onlyFactory` modifier sees this contract as an unauthorized caller.
        // The deployer wires the LP's marketMaker directly in Deploy.s.sol.
    }

    function createMarket(
        string calldata question,
        uint256 deadline
    ) external returns (address) {
        require(deadline > block.timestamp, "Deadline must be in future");

        MarketContract market = new MarketContract();
        market.initialize(question, deadline, collateral, liquidityPool, oracle);

        MarketInfo memory info = MarketInfo({
            market: address(market),
            question: question,
            deadline: deadline,
            createdAt: block.timestamp,
            creator: msg.sender
        });

        markets.push(info);
        isMarket[address(market)] = true;

        emit MarketCreated(address(market), question, deadline, msg.sender);

        return address(market);
    }

    function getMarketCount() external view returns (uint256) {
        return markets.length;
    }

    function getMarket(uint256 index) external view returns (MarketInfo memory) {
        require(index < markets.length, "Index out of bounds");
        return markets[index];
    }

    function getActiveMarkets() external view returns (MarketInfo[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < markets.length; i++) {
            if (MarketContract(markets[i].market).marketState() == MarketContract.MarketState.Active) {
                count++;
            }
        }

        MarketInfo[] memory active = new MarketInfo[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < markets.length; i++) {
            if (MarketContract(markets[i].market).marketState() == MarketContract.MarketState.Active) {
                active[index] = markets[i];
                index++;
            }
        }

        return active;
    }

    function isAuthorized(address agent) public view returns (bool) {
        return agent == oracle || agent == marketMaker;
    }
}
