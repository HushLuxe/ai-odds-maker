export const MARKET_ABI = [
  {
    "inputs": [],
    "name": "market",
    "outputs": [
      {
        "internalType": "string",
        "name": "question",
        "type": "string"
      },
      {
        "internalType": "uint256",
        "name": "deadline",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "createdAt",
        "type": "uint256"
      },
      {
        "internalType": "address",
        "name": "creator",
        "type": "address"
      },
      {
        "internalType": "enum MarketContract.MarketState",
        "name": "state",
        "type": "uint8"
      },
      {
        "internalType": "bool",
        "name": "outcome",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "lastOdds",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "odds",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "confidence",
        "type": "uint256"
      },
      {
        "internalType": "string",
        "name": "reasoning",
        "type": "string"
      },
      {
        "internalType": "uint256",
        "name": "timestamp",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "trader",
        "type": "address"
      }
    ],
    "name": "getAmmState",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "yesReserve",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "noReserve",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "userYesShares",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "userNoShares",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "yesPrice",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "noPrice",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bool",
        "name": "isYes",
        "type": "bool"
      },
      {
        "internalType": "uint256",
        "name": "collateralAmount",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "minSharesOut",
        "type": "uint256"
      }
    ],
    "name": "buyShares",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bool",
        "name": "isYes",
        "type": "bool"
      },
      {
        "internalType": "uint256",
        "name": "sharesIn",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "minCollateralOut",
        "type": "uint256"
      }
    ],
    "name": "sellShares",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "redeemWinningShares",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
];

export const FACTORY_ABI = [
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "question",
        "type": "string"
      },
      {
        "internalType": "uint256",
        "name": "deadline",
        "type": "uint256"
      }
    ],
    "name": "createMarket",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getActiveMarkets",
    "outputs": [
      {
        "components": [
          {
            "internalType": "address",
            "name": "market",
            "type": "address"
          },
          {
            "internalType": "string",
            "name": "question",
            "type": "string"
          },
          {
            "internalType": "uint256",
            "name": "deadline",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "createdAt",
            "type": "uint256"
          },
          {
            "internalType": "address",
            "name": "creator",
            "type": "address"
          }
        ],
        "internalType": "struct OddsMakerFactory.MarketInfo[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getMarketCount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
];

// OddsOracle — read odds history + resolution evidence per market.
// Mirrors OddsOracle.sol: getLatestOdds, getOddsHistory, getResolution.
export const ORACLE_ABI = [
  {
    "inputs": [{ "internalType": "address", "name": "market", "type": "address" }],
    "name": "getLatestOdds",
    "outputs": [
      {
        "components": [
          { "internalType": "uint256", "name": "odds", "type": "uint256" },
          { "internalType": "uint256", "name": "confidence", "type": "uint256" },
          { "internalType": "string", "name": "reasoning", "type": "string" },
          { "internalType": "uint256", "name": "timestamp", "type": "uint256" },
          { "internalType": "bool", "name": "verified", "type": "bool" }
        ],
        "internalType": "struct OddsOracle.OracleRecord",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "market", "type": "address" }],
    "name": "getOddsHistory",
    "outputs": [
      {
        "components": [
          { "internalType": "uint256", "name": "odds", "type": "uint256" },
          { "internalType": "uint256", "name": "confidence", "type": "uint256" },
          { "internalType": "string", "name": "reasoning", "type": "string" },
          { "internalType": "uint256", "name": "timestamp", "type": "uint256" },
          { "internalType": "bool", "name": "verified", "type": "bool" }
        ],
        "internalType": "struct OddsOracle.OracleRecord[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "market", "type": "address" }],
    "name": "getResolution",
    "outputs": [
      {
        "components": [
          { "internalType": "bool", "name": "outcome", "type": "bool" },
          { "internalType": "string", "name": "evidence", "type": "string" },
          { "internalType": "uint256", "name": "timestamp", "type": "uint256" },
          { "internalType": "address", "name": "resolver", "type": "address" }
        ],
        "internalType": "struct OddsOracle.ResolutionRecord",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
];
