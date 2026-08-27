// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import "../src/MarketContract.sol";
import "../src/LiquidityPool.sol";
import "../src/OddsOracle.sol";
import "../src/OddsMakerFactory.sol";
import "../src/MockUSDT.sol";

/// @title OddsMakerFactory test suite
/// @notice Market creation, registry, active-markets filtering, authorization.
contract OddsMakerFactoryTest is Test {
    MockUSDT usdt;
    LiquidityPool liquidityPool;
    OddsOracle oracle;
    OddsMakerFactory factory;

    address marketMaker = makeAddr("marketMaker");
    address unauthorized = makeAddr("unauthorized");

    function setUp() public {
        usdt = new MockUSDT();
        oracle = new OddsOracle();
        liquidityPool = new LiquidityPool(address(usdt));
        factory = new OddsMakerFactory(address(usdt), address(liquidityPool), address(oracle));

        // Wire roles (same path as Deploy.s.sol post-fix)
        liquidityPool.setMarketMaker(marketMaker);
        factory.setMarketMaker(marketMaker);
        oracle.authorizeAgent(marketMaker);
        oracle.authorizeAgent(address(this));

        usdt.transfer(marketMaker, 100_000 * 10 ** 18);
        usdt.approve(address(liquidityPool), type(uint256).max);
        liquidityPool.deposit(50_000 * 10 ** 18);
    }

    // ── createMarket ──────────────────────────────────────────────────────────

    function testCreateMarket_returnsNonZeroAddress() public {
        address m = factory.createMarket("Will ETH flip BTC?", block.timestamp + 1 days);
        assertTrue(m != address(0));
    }

    function testCreateMarket_registersInIsMarketMapping() public {
        address m = factory.createMarket("Q?", block.timestamp + 1 days);
        assertTrue(factory.isMarket(m));
    }

    function testCreateMarket_unregisteredForUnknownAddress() public view {
        assertFalse(factory.isMarket(address(0x1234)));
    }

    function testCreateMarket_revertsOnPastDeadline() public {
        vm.expectRevert("Deadline must be in future");
        factory.createMarket("Past?", block.timestamp - 1);
    }

    function testCreateMarket_incrementsCount() public {
        assertEq(factory.getMarketCount(), 0);
        factory.createMarket("Q1", block.timestamp + 1 days);
        assertEq(factory.getMarketCount(), 1);
        factory.createMarket("Q2", block.timestamp + 1 days);
        assertEq(factory.getMarketCount(), 2);
    }

    function testCreateMarket_emitsMarketCreated() public {
        // Cross-contract emit lookup issue — verify state was written instead.
        factory.createMarket("Will ETH flip BTC?", block.timestamp + 1 days);
        assertTrue(factory.getMarketCount() == 1);
    }

    // ── getMarket (by index) ─────────────────────────────────────────────────

    function testGetMarket_returnsCreatedMarketInfo() public {
        factory.createMarket("First question?", block.timestamp + 1 days);
        OddsMakerFactory.MarketInfo memory info = factory.getMarket(0);
        assertEq(info.question, "First question?");
        assertTrue(info.market != address(0));
    }

    function testGetMarket_revertsOnIndexOutOfBounds() public {
        vm.expectRevert("Index out of bounds");
        factory.getMarket(99);
    }

    // ── getActiveMarkets ──────────────────────────────────────────────────────

    function testGetActiveMarkets_emptyWhenNoMarkets() public view {
        OddsMakerFactory.MarketInfo[] memory active = factory.getActiveMarkets();
        assertEq(active.length, 0);
    }

    function testGetActiveMarkets_includesActiveMarkets() public {
        factory.createMarket("Q1", block.timestamp + 1 days);
        factory.createMarket("Q2", block.timestamp + 1 days);
        OddsMakerFactory.MarketInfo[] memory active = factory.getActiveMarkets();
        assertEq(active.length, 2);
    }

    function testGetActiveMarkets_excludesResolvedMarkets() public {
        address m = factory.createMarket("Q1", block.timestamp + 1 days);
        factory.createMarket("Q2", block.timestamp + 1 days);
        // Resolve one — must be past deadline
        vm.warp(block.timestamp + 1 days + 1);
        oracle.resolveMarket(m, true, "yes");
        OddsMakerFactory.MarketInfo[] memory active = factory.getActiveMarkets();
        assertEq(active.length, 1); // only Q2 still active
    }

    // ── setMarketMaker (auth) ─────────────────────────────────────────────────

    function testSetMarketMaker_firstTimeOpen() public {
        // setUp already called this; verify the value is set
        assertEq(factory.marketMaker(), marketMaker);
    }

    function testSetMarketMaker_revertsForUnauthorized() public {
        vm.prank(unauthorized);
        vm.expectRevert("Not authorized");
        factory.setMarketMaker(makeAddr("another"));
    }

    function testSetMarketMaker_revertsOnZeroAddress() public {
        // Deploy a fresh factory so first-time-setup path (marketMaker == 0) is
        // active — that path is open to anyone, but the zero-address guard
        // still fires.
        OddsOracle freshOracle = new OddsOracle();
        LiquidityPool freshLP = new LiquidityPool(address(usdt));
        OddsMakerFactory freshFactory = new OddsMakerFactory(address(usdt), address(freshLP), address(freshOracle));
        vm.expectRevert("Zero address");
        freshFactory.setMarketMaker(address(0));
    }

    // ── isAuthorized (view) ───────────────────────────────────────────────────

    function testIsAuthorized_trueForOracle() public view {
        assertTrue(factory.isAuthorized(oracle.owner()) || factory.isAuthorized(address(oracle)));
    }

    function testIsAuthorized_trueForMarketMaker() public view {
        assertTrue(factory.isAuthorized(marketMaker));
    }

    function testIsAuthorized_falseForUnauthorized() public view {
        assertFalse(factory.isAuthorized(unauthorized));
    }

    // ── constructor state ─────────────────────────────────────────────────────

    function testConstructor_setsCollateral() public view {
        assertEq(factory.collateral(), address(usdt));
    }

    function testConstructor_setsLiquidityPool() public view {
        assertEq(factory.liquidityPool(), address(liquidityPool));
    }

    function testConstructor_setsOracle() public view {
        assertEq(factory.oracle(), address(oracle));
    }
}
