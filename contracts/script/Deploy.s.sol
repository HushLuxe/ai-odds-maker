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

        // Deploy LiquidityPool — constructed by the deployer EOA, so its
        // `factory` field is the deployer. We do the LP wiring from the
        // deployer directly (LP's onlyFactory modifier sees msg.sender == deployer).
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

        // Wire roles (deployer EOA does it directly — see note above about LP).
        // 1) Set market maker on the LP (deployer is LP's `factory`).
        liquidityPool.setMarketMaker(marketMakerAddress);
        // 2) Set market maker on the Factory — first-time setup is open (see
        //    OddsMakerFactory.setMarketMaker's `marketMaker == address(0)` path).
        factory.setMarketMaker(marketMakerAddress);
        // 3) Authorise the odds-maker + oracle wallets on OddsOracle.
        oracle.authorizeAgent(marketMakerAddress);
        oracle.authorizeAgent(oracleAddress);

        // Fund market maker with 10000 USDT for AMM trading.
        usdt.transfer(marketMakerAddress, 10000 * 10**18);

        // Deposit 50000 USDT into the LP as protocol-owned liquidity.
        usdt.approve(address(liquidityPool), 50000 * 10**18);
        liquidityPool.deposit(50000 * 10**18);

        vm.stopBroadcast();

        console.log("\n=== Deployment Complete ===");
        console.log("Fund your wallets with 0G testnet tokens from https://faucet.0g.ai");
    }
}
