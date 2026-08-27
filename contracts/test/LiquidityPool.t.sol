// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import "../src/LiquidityPool.sol";
import "../src/MockUSDT.sol";

/// @title LiquidityPool test suite
/// @notice Deposits, withdrawals, marketMaker authorization, available liquidity math.
contract LiquidityPoolTest is Test {
    MockUSDT usdt;
    LiquidityPool liquidityPool;

    address marketMaker = makeAddr("marketMaker");
    address alice = makeAddr("alice");
    address unauthorized = makeAddr("unauthorized");

    uint256 constant THOUSAND = 1000 * 10 ** 18;

    function setUp() public {
        usdt = new MockUSDT();
        // LP constructed by this test contract → test contract is the LP's `factory`
        liquidityPool = new LiquidityPool(address(usdt));

        // Fund test accounts
        usdt.transfer(alice, 10_000 * 10 ** 18);
        usdt.transfer(marketMaker, 100_000 * 10 ** 18);

        // Set the marketMaker role (factory = test contract, allowed)
        liquidityPool.setMarketMaker(marketMaker);
    }

    // ── constructor state ─────────────────────────────────────────────────────

    function testConstructor_setsCollateral() public view {
        assertEq(address(liquidityPool.collateral()), address(usdt));
    }

    function testConstructor_setsFactoryToDeployer() public view {
        assertEq(liquidityPool.factory(), address(this));
    }

    function testConstructor_marketMakerStartsZero() public {
        // Deploy a fresh LP (don't use setUp's, which already had setMarketMaker called)
        LiquidityPool freshLP = new LiquidityPool(address(usdt));
        assertEq(freshLP.marketMaker(), address(0));
    }

    // ── setMarketMaker ─────────────────────────────────────────────────────────

    function testSetMarketMaker_setsValue() public {
        // setUp already set marketMaker; verify via direct read
        assertEq(liquidityPool.marketMaker(), marketMaker);
    }

    function testSetMarketMaker_revertsForNonFactory() public {
        vm.prank(unauthorized);
        vm.expectRevert("Only factory");
        liquidityPool.setMarketMaker(makeAddr("another"));
    }

    // ── deposit ────────────────────────────────────────────────────────────────

    function testDeposit_increasesFullBalance() public {
        usdt.approve(address(liquidityPool), THOUSAND);
        liquidityPool.deposit(THOUSAND);
        assertEq(liquidityPool.deposits(address(this)), THOUSAND);
        assertEq(liquidityPool.totalDeposits(), THOUSAND);
    }

    function testDeposit_revertsOnZeroAmount() public {
        usdt.approve(address(liquidityPool), type(uint256).max);
        vm.expectRevert("Zero amount");
        liquidityPool.deposit(0);
    }

    function testDeposit_transfersCollateralFromDepositor() public {
        uint256 balBefore = usdt.balanceOf(address(this));
        usdt.approve(address(liquidityPool), THOUSAND);
        liquidityPool.deposit(THOUSAND);
        assertEq(usdt.balanceOf(address(this)), balBefore - THOUSAND);
        assertEq(usdt.balanceOf(address(liquidityPool)), THOUSAND);
    }

    // ── withdraw ───────────────────────────────────────────────────────────────

    function testWithdraw_decreasesDeposit() public {
        usdt.approve(address(liquidityPool), THOUSAND);
        liquidityPool.deposit(THOUSAND);
        liquidityPool.withdraw(THOUSAND / 2);
        assertEq(liquidityPool.deposits(address(this)), THOUSAND / 2);
        assertEq(liquidityPool.totalDeposits(), THOUSAND / 2);
    }

    function testWithdraw_revertsOnInsufficientDeposit() public {
        usdt.approve(address(liquidityPool), THOUSAND);
        liquidityPool.deposit(THOUSAND);
        vm.expectRevert("Insufficient deposit");
        liquidityPool.withdraw(THOUSAND + 1);
    }

    function testWithdraw_returnsCollateralToDepositor() public {
        usdt.approve(address(liquidityPool), THOUSAND);
        liquidityPool.deposit(THOUSAND);
        uint256 balBefore = usdt.balanceOf(address(this));
        liquidityPool.withdraw(THOUSAND);
        assertEq(usdt.balanceOf(address(this)), balBefore + THOUSAND);
    }

    // ── getAvailableLiquidity ──────────────────────────────────────────────────

    function testGetAvailableLiquidity_zeroBeforeAnyDeposit() public view {
        assertEq(liquidityPool.getAvailableLiquidity(), 0);
    }

    function testGetAvailableLiquidity_equalsTotalDepositsAfterDeposit() public {
        usdt.approve(address(liquidityPool), THOUSAND);
        liquidityPool.deposit(THOUSAND);
        assertEq(liquidityPool.getAvailableLiquidity(), THOUSAND);
    }

    function testGetAvailableLiquidity_decreasesAfterWithdraw() public {
        usdt.approve(address(liquidityPool), THOUSAND);
        liquidityPool.deposit(THOUSAND);
        liquidityPool.withdraw(THOUSAND / 4);
        assertEq(liquidityPool.getAvailableLiquidity(), THOUSAND - THOUSAND / 4);
    }
}
