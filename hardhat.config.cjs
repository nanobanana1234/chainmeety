require("dotenv/config");
require("ts-node").register({
  transpileOnly: true,
  compilerOptions: { module: "CommonJS" },
});
require("@nomicfoundation/hardhat-toolbox");
require("@typechain/hardhat");

const {
  PRIVATE_KEY,
  POLYGON_AMOY_RPC_URL,
  POLYGON_MAINNET_RPC_URL,
  POLYGONSCAN_API_KEY,
} = process.env;

const accounts = PRIVATE_KEY ? [PRIVATE_KEY] : [];

/** @type {import('hardhat/config').HardhatUserConfig} */
const config = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  defaultNetwork: "hardhat",
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: "http://127.0.0.1:8545",
    },
    amoy: {
      url: POLYGON_AMOY_RPC_URL || "https://rpc-amoy.polygon.technology",
      accounts,
      chainId: 80002,
    },
    polygon: {
      url: POLYGON_MAINNET_RPC_URL || "https://polygon-rpc.com",
      accounts,
      chainId: 137,
    },
  },
  etherscan: {
    apiKey: {
      polygonAmoy: POLYGONSCAN_API_KEY || "",
      polygon: POLYGONSCAN_API_KEY || "",
    },
  },
  typechain: {
    outDir: "types/generated",
    target: "ethers-v6",
  },
  paths: {
    sources: "contracts",
    tests: "contracts/test",
    cache: "contracts/cache",
    artifacts: "contracts/artifacts",
  },
};

module.exports = config;

