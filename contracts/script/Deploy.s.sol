// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/MockUSDT.sol";
import "../src/LiquidityPool.sol";
import "../src/OddsOracle.sol";
import "../src/OddsMakerFactory.sol";

contract DeployOddsMaker is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address oracleAddress = vm.envAddress("ORACLE_ADDRESS");
        address marketMakerAddress = vm.envAddress("MARKET_MAKER_ADDRESS");

        vm.startBroadcast(deployerPrivateKey);

        // Deploy MockUSDT (for testnet)
        MockUSDT usdt = new MockUSDT();
        console.log("USDT:", address(usdt));

        // Deploy LiquidityPool
        LiquidityPool liquidityPool = new LiquidityPool(address(usdt));
        console.log("LiquidityPool:", address(liquidityPool));

        // Deploy OddsOracle
        OddsOracle oracle = new OddsOracle();
        console.log("OddsOracle:", address(oracle));

        // Deploy Factory
        OddsMakerFactory factory = new OddsMakerFactory(
            address(usdt),
            address(liquidityPool),
            address(oracle)
        );
        console.log("OddsMakerFactory:", address(factory));

        // Setup permissions
        factory.setMarketMaker(marketMakerAddress);
        oracle.authorizeAgent(marketMakerAddress);
        oracle.authorizeAgent(oracleAddress);

        // Fund market maker
        usdt.transfer(marketMakerAddress, 10000 * 10**18);

        // Fund liquidity pool
        usdt.approve(address(liquidityPool), 50000 * 10**18);
        liquidityPool.deposit(50000 * 10**18);

        vm.stopBroadcast();

        console.log("\n=== Deployment Complete ===");
        console.log("Fund your wallets with 0G testnet tokens from https://faucet.0g.ai");
    }
}
