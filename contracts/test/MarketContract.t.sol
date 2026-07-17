// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/MarketContract.sol";
import "../src/LiquidityPool.sol";
import "../src/OddsOracle.sol";
import "../src/OddsMakerFactory.sol";
import "../src/MockUSDT.sol";

contract MarketContractTest is Test {
    MockUSDT usdt;
    LiquidityPool liquidityPool;
    OddsOracle oracle;
    OddsMakerFactory factory;

    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address marketMaker = makeAddr("marketMaker");

    function setUp() public {
        usdt = new MockUSDT();
        oracle = new OddsOracle();
        liquidityPool = new LiquidityPool(address(usdt));
        factory = new OddsMakerFactory(address(usdt), address(liquidityPool), address(oracle));

        // Setup permissions
        factory.setMarketMaker(marketMaker);
        oracle.authorizeAgent(marketMaker);

        // Fund test accounts
        usdt.transfer(alice, 10000 * 10**18);
        usdt.transfer(bob, 10000 * 10**18);
        usdt.transfer(marketMaker, 100000 * 10**18);

        // Fund liquidity pool
        usdt.approve(address(liquidityPool), type(uint256).max);
        liquidityPool.deposit(50000 * 10**18);
    }

    function testCreateMarket() public {
        string memory question = "Will ETH reach $5000 by end of 2026?";
        uint256 deadline = block.timestamp + 1 days;

        address marketAddr = factory.createMarket(question, deadline);
        assertTrue(marketAddr != address(0));
        assertTrue(factory.isMarket(marketAddr));
    }

    function testSeedLiquidity() public {
        address marketAddr = factory.createMarket("Test question?", block.timestamp + 1 days);

        usdt.approve(address(liquidityPool), type(uint256).max);
        liquidityPool.allocateToMarket(marketAddr, 1000 * 10**18);

        MarketContract market = MarketContract(marketAddr);
        (uint256 yesReserve, uint256 noReserve,,,,) = market.getAmmState(alice);

        assertEq(yesReserve, 1000 * 10**18);
        assertEq(noReserve, 1000 * 10**18);
    }

    function testBuyShares() public {
        address marketAddr = factory.createMarket("Test question?", block.timestamp + 1 days);

        // Seed liquidity
        usdt.approve(address(liquidityPool), type(uint256).max);
        liquidityPool.allocateToMarket(marketAddr, 1000 * 10**18);

        // Buy YES shares
        MarketContract market = MarketContract(marketAddr);
        usdt.approve(marketAddr, type(uint256).max);
        market.buyShares(true, 100 * 10**18, 0);

        (,, uint256 userYes,,,) = market.getAmmState(alice);
        assertGt(userYes, 0);
    }

    function testSellShares() public {
        address marketAddr = factory.createMarket("Test question?", block.timestamp + 1 days);

        // Seed liquidity
        usdt.approve(address(liquidityPool), type(uint256).max);
        liquidityPool.allocateToMarket(marketAddr, 1000 * 10**18);

        // Buy shares
        MarketContract market = MarketContract(marketAddr);
        usdt.approve(marketAddr, type(uint256).max);
        market.buyShares(true, 100 * 10**18, 0);

        (,, uint256 userYes,,,) = market.getAmmState(alice);

        // Sell shares
        market.sellShares(true, userYes / 2, 0);

        (,, uint256 newYes,,,) = market.getAmmState(alice);
        assertLt(newYes, userYes);
    }

    function testResolveMarket() public {
        address marketAddr = factory.createMarket("Test question?", block.timestamp + 1 days);

        // Seed liquidity
        usdt.approve(address(liquidityPool), type(uint256).max);
        liquidityPool.allocateToMarket(marketAddr, 1000 * 10**18);

        // Advance time past deadline
        vm.warp(block.timestamp + 1 days + 1);

        // Resolve market
        MarketContract market = MarketContract(marketAddr);
        oracle.resolveMarket(marketAddr, true, "Test evidence");

        (,,,, MarketContract.MarketState state,) = market.market();
        assertEq(uint256(state), uint256(MarketContract.MarketState.Resolved));
    }

    function testOddsUpdate() public {
        address marketAddr = factory.createMarket("Test question?", block.timestamp + 1 days);

        oracle.submitOdds(marketAddr, 7000, 8500, "AI analysis suggests 70% probability");

        MarketContract market = MarketContract(marketAddr);
        (uint256 odds, uint256 confidence,,) = market.lastOdds();

        assertEq(odds, 7000);
        assertEq(confidence, 8500);
    }

    function testGetBuyAmount() public {
        address marketAddr = factory.createMarket("Test question?", block.timestamp + 1 days);

        // Seed liquidity
        usdt.approve(address(liquidityPool), type(uint256).max);
        liquidityPool.allocateToMarket(marketAddr, 1000 * 10**18);

        MarketContract market = MarketContract(marketAddr);
        uint256 sharesOut = market.getBuyAmount(true, 100 * 10**18);

        assertGt(sharesOut, 0);
    }

    function testGetSellAmount() public {
        address marketAddr = factory.createMarket("Test question?", block.timestamp + 1 days);

        // Seed liquidity
        usdt.approve(address(liquidityPool), type(uint256).max);
        liquidityPool.allocateToMarket(marketAddr, 1000 * 10**18);

        // Buy shares first
        MarketContract market = MarketContract(marketAddr);
        usdt.approve(marketAddr, type(uint256).max);
        market.buyShares(true, 100 * 10**18, 0);

        (,, uint256 userYes,,,) = market.getAmmState(alice);

        uint256 collateralOut = market.getSellAmount(true, userYes / 2);
        assertGt(collateralOut, 0);
    }
}
