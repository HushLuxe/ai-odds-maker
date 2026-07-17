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
        require(msg.sender == address(this) || isAuthorized(msg.sender), "Not authorized");
        marketMaker = _marketMaker;
        LiquidityPool(liquidityPool).setMarketMaker(_marketMaker);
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
            if (MarketContract(markets[i].market).market().state == MarketContract.MarketState.Active) {
                count++;
            }
        }

        MarketInfo[] memory active = new MarketInfo[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < markets.length; i++) {
            if (MarketContract(markets[i].market).market().state == MarketContract.MarketState.Active) {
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
