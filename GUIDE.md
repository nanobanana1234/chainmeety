# ChainMeet Setup & Deployment Guide

Use this checklist when you want to run the full Polygon + MongoDB stack from scratch.

---

## 1. Prerequisites

| Tool | Why you need it | Where to get it |
| --- | --- | --- |
| **Node.js 18+ / npm** | Run the backend, frontend, and Hardhat scripts | https://nodejs.org |
| **MetaMask (or any EVM wallet)** | Holds the deployer account & signs app transactions | https://metamask.io |
| **MongoDB Atlas account** | Hosted database for all events/tickets/badges | https://www.mongodb.com/cloud/atlas |
| **Polygon Amoy RPC provider** | Hardhat + app need a public RPC URL | Free tier at https://www.alchemy.com or https://www.quicknode.com |
| **Polygonscan API key** | Optional but required for contract verification & better tooling | https://polygonscan.com/register |
| **Pinata/NFT.storage (optional)** | Real IPFS pinning for event metadata | https://pinata.cloud / https://nft.storage |

> 💡 Keep a note of your MetaMask **private key** and never commit it. It only lives inside `.env`.

---

## 2. Environment files

There are **three** template files you should copy before doing anything else:

```bash
cp env.example .env
cp server/env.example server/.env           # optional but nice for service-specific configs
cp client/env.example client/.env.local
```

### 2.1 Root `.env` (backend + Hardhat)

| Key | Purpose | How to obtain |
| --- | --- | --- |
| `SESSION_SECRET` | Any random string used to sign cookies | `openssl rand -hex 32` |
| `MONGODB_URI` | Connection string to your Atlas cluster (copy from Atlas “Connect > Drivers”) | Atlas UI or local Mongo |
| `MONGODB_DB_NAME` | Database name inside the cluster (e.g., `chainmeet`) | Choose any name |
| `PRIVATE_KEY` | MetaMask private key of the deployer account | MetaMask → Account Details → Export |
| `POLYGON_AMOY_RPC_URL` | HTTPS RPC endpoint for Polygon Amoy | Alchemy/QuickNode dashboard |
| `POLYGON_MAINNET_RPC_URL` | (Optional) if you later deploy to mainnet | Same providers |
| `POLYGONSCAN_API_KEY` | API key for contract verification | polygonscan.com |
| `PROTOCOL_TREASURY_ADDRESS` | Wallet that should receive protocol fees | Could be same as deployer or a DAO wallet |
| `PINATA_JWT`, `NFT_STORAGE_TOKEN` | (Optional) credentials for IPFS pinning | Pinata > API Keys / nft.storage dashboard |
| `EVENT_FACTORY_ADDRESS`, `EVENT_TICKET_ADDRESS`, `ATTENDANCE_SBT_ADDRESS` | **Leave as zero** until you deploy contracts, then paste the deployed addresses | Hardhat deploy output |

### 2.2 `client/.env.local`

| Key | Purpose |
| --- | --- |
| `VITE_EVENT_FACTORY_ADDRESS`, `VITE_EVENT_TICKET_ADDRESS`, `VITE_ATTENDANCE_SBT_ADDRESS` | Same contract addresses as the backend |
| `VITE_POLYGON_RPC_URL` | Read-only RPC (can be the same as above) |
| `VITE_USDC_ADDRESS` | Optional ERC-20 token address on Amoy if you want tickets priced in USDC |

### 2.3 `server/.env` (optional)

Contains the same keys as the root `.env`, useful if you deploy backend separately.

---

## 3. Install & run locally

1. Install packages once:

   ```bash
   npm install
   ```

2. Start everything in dev mode (Express API + Vite client + WebSocket):

   ```bash
   npm run dev
   ```

   - Server runs on `http://localhost:5000`.
   - Vite dev client proxies API calls through the same port.
   - Logs show when API endpoints are hit.

3. (Optional) Build production bundle:

   ```bash
   npm run build
   npm start
   ```

---

## 4. Deploying the smart contracts (Polygon Amoy)

1. **Fund the deployer wallet** with Amoy test MATIC from https://faucet.polygon.technology/.
2. **Compile contracts**:

   ```bash
   npm run contracts:compile
   ```

3. **Deploy** (uses `contracts/scripts/deploy.ts`):

   ```bash
   npm run contracts:deploy
   ```

   - Hardhat will connect to the RPC specified in `.env`.
   - Deployment info is saved to `contracts/deployments/amoy.json`.

4. **Copy addresses**:
   - Update `.env`, `server/.env`, and `client/.env.local` with the new `EVENT_FACTORY_ADDRESS`, `EVENT_TICKET_ADDRESS`, and `ATTENDANCE_SBT_ADDRESS`.
   - Restart `npm run dev` so both backend and frontend reload the values.

5. **(Optional) Verify contracts**:

   ```bash
   npx hardhat verify --network amoy <CONTRACT_ADDRESS> <constructor args>
   ```

---

## 5. Using the app end-to-end

1. **Connect wallet** via the frontend header.
2. **Switch to organizer mode** (Role toggle) → fill out the “Create Event” wizard.
   - Metadata is pinned to IPFS (Pinata/NFT.storage or local fallback).
   - Contract call `createEvent` returns an event ID; the frontend immediately posts to `/api/events` so MongoDB knows about it.
3. **Share invite link** from the Event Dashboard (`/events/:id/dashboard`) – includes QR + deep link.
4. **Attendees buy tickets**:
   - They sign `purchaseTicket` in their wallets.
   - After the receipt returns, the frontend calls `/api/tickets/purchase` so Mongo stores token IDs + QR codes.
5. **Check-in**:
   - Organizer dashboard has “Check-In” tab. Clicking “Check In” signs `markAttendance` and syncs back through `/api/attendance/check-in`.

---

## 6. Common questions

| Question | Answer |
| --- | --- |
| *Where do I get the RPC URL?* | Create a free app on Alchemy, choose “Polygon Amoy” as the network, copy the HTTPS endpoint. |
| *How do I rotate Mongo credentials?* | In Atlas, create a database user, regenerate the connection string, and replace `MONGODB_URI`. Restart the dev server. |
| *Do I need IPFS credentials?* | No; if `PINATA_JWT` and `NFT_STORAGE_TOKEN` are empty, metadata falls back to local storage at `/metadata`. |
| *How do frontend and backend stay in sync?* | Every contract interaction triggers a REST call that records the chain data (event IDs, ticket token IDs, SBT badge IDs) in MongoDB. As long as both `.env` files share the same contract addresses, everything stays linked. |

---

You’re ready to build! If something feels unclear, open an issue or send me the step where you’re stuck and I’ll extend this guide. 🙌

