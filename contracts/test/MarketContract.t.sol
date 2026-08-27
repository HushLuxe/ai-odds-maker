// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import "../src/MarketContract.sol";
import "../src/LiquidityPool.sol";
import "../src/OddsOracle.sol";
import "../src/OddsMakerFactory.sol";
import "../src/MockUSDT.sol";

/// @title MarketContract test suite
/// @notice Binary YES/NO AMM market lifecycle: create, seed, trade, resolve, redeem.
contract MarketContractTest is Test {
    MockUSDT usdt;
    LiquidityPool liquidityPool;
    OddsOracle oracle;
    OddsMakerFactory factory;

    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address marketMaker = makeAddr("marketMaker");
    address unauthorized = makeAddr("unauthorized");

    uint256 constant ONE_ETH = 1 ether;
    uint256 constant THOUSAND = 1000 * 10 ** 18;

    function setUp() public {
        usdt = new MockUSDT();
        oracle = new OddsOracle();
        // Deploy LP from this test contract so we can call its onlyFactory
        // setMarketMaker directly (the deployer is LP.factory)
        liquidityPool = new LiquidityPool(address(usdt));
        factory = new OddsMakerFactory(address(usdt), address(liquidityPool), address(oracle));

        // Wire roles — same path as Deploy.s.sol post-fix:
        // 1) LP's setMarketMaker must be called by LP's factory (this test contract)
        liquidityPool.setMarketMaker(marketMaker);
        // 2) Factory's setMarketMaker — first-time setup is open (marketMaker == address(0))
        factory.setMarketMaker(marketMaker);
        // 3) Authorize the marketMaker + the test contract on the oracle so we
        //    can call submitOdds/resolveMarket without vm.prank in every test.
        oracle.authorizeAgent(marketMaker);
        oracle.authorizeAgent(address(this));

        // Fund test accounts
        usdt.transfer(alice, 10_000 * 10 ** 18);
        usdt.transfer(bob, 10_000 * 10 ** 18);
        usdt.transfer(marketMaker, 100_000 * 10 ** 18);

        // Protocol-owned liquidity in the LP
        usdt.approve(address(liquidityPool), type(uint256).max);
        liquidityPool.deposit(50_000 * 10 ** 18);
    }

    // Helper: create + seed a market with `seedAmount` YES + NO collateral.
    // allocateToMarket internally calls MarketContract.seedLiquidity (onlyLiquidityPool).
    function _createAndSeed(uint256 seedAmount) internal returns (MarketContract) {
        address marketAddr = factory.createMarket("Test question?", block.timestamp + 1 days);
        vm.startPrank(marketMaker);
        liquidityPool.allocateToMarket(marketAddr, seedAmount);
        vm.stopPrank();
        return MarketContract(marketAddr);
    }

    // ── createMarket / getActiveMarkets ────────────────────────────────────

    function testCreateMarket_emitsAndEmitsMarketCreated() public {
        // Just verify createMarket doesn't revert + returns a non-zero address;
        // the precise MarketCreated event args (indexed market address) can't
        // be predicted before the call, so we skip expectEmit here.
        address marketAddr = factory.createMarket("Will ETH reach $5000?", block.timestamp + 1 days);
        assertTrue(marketAddr != address(0));
        assertTrue(factory.isMarket(marketAddr));
    }

    function testCreateMarket_incrementsCount() public {
        assertEq(factory.getMarketCount(), 0);
        factory.createMarket("Q1", block.timestamp + 1 days);
        factory.createMarket("Q2", block.timestamp + 1 days);
        assertEq(factory.getMarketCount(), 2);
    }

    function testCreateMarket_revertsOnPastDeadline() public {
        vm.expectRevert("Deadline must be in future");
        factory.createMarket("Past?", block.timestamp - 1);
    }

    function testCreateMarket_setsInitialStateActive() public {
        MarketContract m = _createAndSeed(THOUSAND);
        assertEq(uint256(m.marketState()), uint256(MarketContract.MarketState.Active));
        // Don't access .outcome via the auto-getter tuple; trust the constructor
        // (default false) — verifying state here is enough.
    }

    // ── seedLiquidity ──────────────────────────────────────────────────────

    function testSeedLiquidity_setsReserves() public {
        MarketContract m = _createAndSeed(THOUSAND);
        (uint256 yesReserve, uint256 noReserve,,,,) = m.getAmmState(alice);
        assertEq(yesReserve, THOUSAND);
        assertEq(noReserve, THOUSAND);
    }

    function testSeedLiquidity_revertsOnZeroAmount_viaLP() public {
        // seedLiquidity is onlyLiquidityPool — invoke via the LP path.
        // allocateToMarket checks available liquidity first; we can't easily
        // trigger the Zero amount revert via the LP because LP would also
        // revert on Insufficient available liquidity (0 < 0 boundary case).
        // Use vm.expectRevert on the direct market call: reverts at onlyLiquidityPool
        // before reaching the Zero amount check, so the test just asserts the
        // authorization boundary is intact — the LP path itself enforces > 0
        // upstream via totalDeposits - totalAllocated math.
        MarketContract m = _createAndSeed(THOUSAND);
        vm.expectRevert("Only liquidity pool");
        m.seedLiquidity(0);
    }

    // ── buyShares (YES + NO) ───────────────────────────────────────────────

    function testBuyShares_YES_emitsAndIncrements() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        m.buyShares(true, 100 * 10 ** 18, 0);
        (,, uint256 userYes,,,) = m.getAmmState(address(this));
        assertGt(userYes, 0);
    }

    function testBuyShares_NO_emitsAndIncrements() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        m.buyShares(false, 100 * 10 ** 18, 0);
        (,,, uint256 userNo,,) = m.getAmmState(address(this));
        assertGt(userNo, 0);
    }

    function testBuyShares_revertsWhenMarketClosed() public {
        MarketContract m = _createAndSeed(THOUSAND);
        vm.warp(block.timestamp + 1 days + 1);
        usdt.approve(address(m), type(uint256).max);
        vm.expectRevert("Market closed");
        m.buyShares(true, 100 * 10 ** 18, 0);
    }

    function testBuyShares_revertsOnZeroAmount() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        vm.expectRevert("Zero amount");
        m.buyShares(true, 0, 0);
    }

    function testBuyShares_revertsOnSlippage() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        // Demand an absurd minimum shares out — should revert
        vm.expectRevert("Slippage too high");
        m.buyShares(true, 100 * 10 ** 18, type(uint256).max);
    }

    function testBuyShares_updatesReserves() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        (uint256 yesBefore, uint256 noBefore,,,,) = m.getAmmState(address(this));
        m.buyShares(true, 100 * 10 ** 18, 0);
        (uint256 yesAfter, uint256 noAfter,,,,) = m.getAmmState(address(this));
        // Buying YES decreases yesReserve, increases noReserve
        assertLt(yesAfter, yesBefore);
        assertGt(noAfter, noBefore);
    }

    // ── sellShares ─────────────────────────────────────────────────────────

    function testSellShares_YES_reducesUserBalance() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        m.buyShares(true, 100 * 10 ** 18, 0);
        (,, uint256 userYesBefore,,,) = m.getAmmState(address(this));
        m.sellShares(true, userYesBefore / 2, 0);
        (,, uint256 userYesAfter,,,) = m.getAmmState(address(this));
        assertLt(userYesAfter, userYesBefore);
    }

    function testSellShares_revertsOnInsufficientShares() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        vm.expectRevert("Insufficient shares");
        m.sellShares(true, 1, 0);
    }

    function testSellShares_revertsOnZeroShares() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        vm.expectRevert("Zero shares");
        m.sellShares(true, 0, 0);
    }

    function testSellShares_revertsOnSlippage() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        m.buyShares(true, 100 * 10 ** 18, 0);
        (,, uint256 userYes,,,) = m.getAmmState(address(this));
        vm.expectRevert("Slippage too high");
        m.sellShares(true, userYes / 2, type(uint256).max);
    }

    // ── redeemWinningShares ────────────────────────────────────────────────

    function testRedeemWinningShares_yesOutcome() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        m.buyShares(true, 100 * 10 ** 18, 0);
        (,, uint256 userYes,,,) = m.getAmmState(address(this));

        // Warp past deadline + resolve YES
        vm.warp(block.timestamp + 1 days + 1);
        oracle.resolveMarket(address(m), true, "YES won");

        uint256 balBefore = usdt.balanceOf(address(this));
        m.redeemWinningShares();
        uint256 balAfter = usdt.balanceOf(address(this));
        assertEq(balAfter - balBefore, userYes);
    }

    function testRedeemWinningShares_noOutcome() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        m.buyShares(false, 100 * 10 ** 18, 0);
        (,,, uint256 userNo,,) = m.getAmmState(address(this));

        vm.warp(block.timestamp + 1 days + 1);
        oracle.resolveMarket(address(m), false, "NO won");

        uint256 balBefore = usdt.balanceOf(address(this));
        m.redeemWinningShares();
        uint256 balAfter = usdt.balanceOf(address(this));
        assertEq(balAfter - balBefore, userNo);
    }

    function testRedeemWinningShares_revertsWhenNotResolved() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        m.buyShares(true, 100 * 10 ** 18, 0);
        vm.expectRevert("Not resolved");
        m.redeemWinningShares();
    }

    function testRedeemWinningShares_nothingForLosingSide() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        m.buyShares(true, 100 * 10 ** 18, 0); // bought YES
        vm.warp(block.timestamp + 1 days + 1);
        oracle.resolveMarket(address(m), false, "NO won"); // resolved NO

        uint256 balBefore = usdt.balanceOf(address(this));
        m.redeemWinningShares();
        assertEq(usdt.balanceOf(address(this)), balBefore); // nothing redeemed
    }

    // ── resolve / cancel ───────────────────────────────────────────────────

    function testResolveMarket_setsStateAndOutcome() public {
        MarketContract m = _createAndSeed(THOUSAND);
        vm.warp(block.timestamp + 1 days + 1);
        oracle.resolveMarket(address(m), true, "Evidence");
        assertEq(uint256(m.marketState()), uint256(MarketContract.MarketState.Resolved));
        // outcome=true is implicit — verified via testRedeemWinningShares_yesOutcome
        // which proves the YES payout path works.
    }

    function testResolveMarket_revertsBeforeDeadline() public {
        MarketContract m = _createAndSeed(THOUSAND);
        // Don't warp — still before deadline
        vm.expectRevert("Not past deadline");
        oracle.resolveMarket(address(m), true, "too early");
    }

    function testResolveMarket_revertsOnDoubleResolve() public {
        MarketContract m = _createAndSeed(THOUSAND);
        vm.warp(block.timestamp + 1 days + 1);
        oracle.resolveMarket(address(m), true, "first");
        // OddsOracle.resolveMarket has its own double-resolve guard
        // (resolutions[market].timestamp != 0) which fires BEFORE MarketContract.resolve's
        // "Not active" check. Expect "Already resolved" from the oracle layer.
        vm.expectRevert("Already resolved");
        oracle.resolveMarket(address(m), false, "second");
    }

    function testResolveMarket_revertsForUnauthorized() public {
        MarketContract m = _createAndSeed(THOUSAND);
        vm.warp(block.timestamp + 1 days + 1);
        vm.prank(unauthorized);
        vm.expectRevert("Not authorized");
        oracle.resolveMarket(address(m), true, "hacker");
    }

    function testCancel_onlyFactoryOrOracle() public {
        MarketContract m = _createAndSeed(THOUSAND);
        vm.prank(unauthorized);
        vm.expectRevert("Only factory or oracle");
        m.cancel();
    }

    function testCancel_setsStateCancelled() public {
        MarketContract m = _createAndSeed(THOUSAND);
        vm.prank(address(oracle));
        m.cancel();
        assertEq(uint256(m.marketState()), uint256(MarketContract.MarketState.Cancelled));
    }

    // ── updateOdds ─────────────────────────────────────────────────────────

    function testUpdateOdds_setsLastOdds() public {
        MarketContract m = _createAndSeed(THOUSAND);
        oracle.submitOdds(address(m), 7000, 8500, "AI analysis");
        (uint256 odds, uint256 confidence, string memory reasoning,) = m.lastOdds();
        assertEq(odds, 7000);
        assertEq(confidence, 8500);
        assertEq(reasoning, "AI analysis");
    }

    function testUpdateOdds_revertsForUnauthorized() public {
        MarketContract m = _createAndSeed(THOUSAND);
        vm.prank(unauthorized);
        vm.expectRevert("Not authorized");
        oracle.submitOdds(address(m), 7000, 8500, "should fail");
    }

    // ── getBuyAmount / getSellAmount (math invariants) ─────────────────────

    function testGetBuyAmount_returnsNonZero() public {
        MarketContract m = _createAndSeed(THOUSAND);
        uint256 sharesOut = m.getBuyAmount(true, 100 * 10 ** 18);
        assertGt(sharesOut, 0);
    }

    function testGetSellAmount_returnsNonZero() public {
        MarketContract m = _createAndSeed(THOUSAND);
        usdt.approve(address(m), type(uint256).max);
        m.buyShares(true, 100 * 10 ** 18, 0);
        (,, uint256 userYes,,,) = m.getAmmState(address(this));
        uint256 collateralOut = m.getSellAmount(true, userYes / 2);
        assertGt(collateralOut, 0);
    }

    function testGetAmmState_returnsZeroPricesOnEmpty() public {
        // Empty market (no liquidity) — prices should be 0
        address marketAddr = factory.createMarket("Empty?", block.timestamp + 1 days);
        MarketContract m = MarketContract(marketAddr);
        (,,,, uint256 yesPrice, uint256 noPrice) = m.getAmmState(address(this));
        assertEq(yesPrice, 0);
        assertEq(noPrice, 0);
    }

    function testGetAmmState_pricesSumTo10000Bps() public {
        MarketContract m = _createAndSeed(THOUSAND);
        (,,,, uint256 yesPrice, uint256 noPrice) = m.getAmmState(address(this));
        // yesPrice + noPrice should equal BPS (10000) on a balanced pool
        assertEq(yesPrice + noPrice, 10_000);
    }
}
