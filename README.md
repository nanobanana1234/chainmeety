# ChainMeet – Polygon Native Event & Ticketing Platform

ChainMeet is a full-stack event platform where organizers launch Polygon-verified events, sell NFT tickets, invite attendees with QR codes, and mint SBT attendance badges. The stack couples a Vite/React front-end, an Express orchestration backend, and a Hardhat-powered Solidity suite (EventFactory, EventTicket, AttendanceSBT).  

> Need a step-by-step walkthrough? See [`GUIDE.md`](GUIDE.md).

## Feature Highlights

- **Organizer experience**
  - Wallet-authenticated organizer mode with role toggles stored on the backend.
  - Guided create-flow that pins metadata to IPFS/Pinata, deploys on Polygon Amoy, then syncs the event to the analytics DB.
  - Invite links + QR generation per event dashboard plus live ticket/attendance stats.
  - Manual check-in UI that triggers on-chain SBT minting (`markAttendance`) then syncs the badge + ticket state to the database.
- **Attendee experience**
  - Discover events, view on-chain provenance, and purchase specific ticket tiers (MATIC or USDC) directly against the EventFactory contract.
  - Auto-generated QR passes (stored + rendered from the backend) for gate scanning.
  - `My Tickets` and `My Badges` pages show NFT token IDs, explorer links, and SBT history.
- **Analytics & AI layer**
  - Organizer dashboards show live supply, revenue per currency, invite metrics, and lightweight AI-style recommendations derived from sales data (`/api/events/:id/insights`).

## Architecture

```
client (Vite + React + Tailwind)
  ├─ contexts/Web3Context (ethers.js, wallet state, role sync)
  ├─ lib/contracts.ts (typed helpers for EventFactory/Ticket/SBT)
  └─ pages (Home, Events, EventDetail, CreateEvent, Dashboards, etc.)

server (Express orchestration layer)
  ├─ routes.ts (REST APIs, metadata pinning, invite links, analytics)
  ├─ storage.ts (database abstraction)
  └─ services/ipfs.ts (Pinata/NFT.Storage/local metadata fallback)

contracts (Hardhat + OpenZeppelin)
  ├─ EventFactory.sol  (event registry, ticket tiers, purchase + attendance auth)
  ├─ EventTicket.sol   (ERC721 w/ per-event balances)
  ├─ AttendanceSBT.sol (non-transferable POAP equivalent)
  └─ scripts/deploy.ts (writes deployments/<network>.json)
```

## Environment Setup (step-by-step)

1. **Copy the samples**

   ```bash
   cp env.example .env
   cp server/env.example server/.env           # optional, if you want a service-specific file
   cp client/env.example client/.env.local
   ```

2. **Fill the values**

   | File | Key | Where to grab it |
   | --- | --- | --- |
   | `.env` / `server/.env` | `SESSION_SECRET` | Any random 32+ char string (`openssl rand -hex 32`) |
   | | `MONGODB_URI`, `MONGODB_DB_NAME` | Create a MongoDB Atlas cluster (free tier) or supply your local connection string |
   | | `PRIVATE_KEY` | Export from your MetaMask deployer wallet (never commit) |
   | | `POLYGON_AMOY_RPC_URL` | Alchemy/QuickNode/Infura Polygon Amoy HTTPS endpoint |
   | | `POLYGONSCAN_API_KEY` | polygonscan.com API key |
   | | `PROTOCOL_TREASURY_ADDRESS` | Wallet that should collect platform fees |
   | | `PINATA_JWT`, `NFT_STORAGE_TOKEN` | Optional – from pinata.cloud or nft.storage |
   | `.env` & `client/.env.local` | `EVENT_FACTORY_ADDRESS`, `EVENT_TICKET_ADDRESS`, `ATTENDANCE_SBT_ADDRESS` | Leave as zero address until you deploy, then paste the real ones |
   | `client/.env.local` | `VITE_POLYGON_RPC_URL` | Same Amoy RPC (read-only) |
   | | `VITE_USDC_ADDRESS` | Optional Amoy USDC contract if you want ERC-20 ticket pricing |

3. **Install dependencies**

   ```bash
   npm install
   ```

4. **Provision services**
   - **MongoDB**: ensure the cluster you referenced in `MONGODB_URI` is reachable.
   - **Polygon wallet**: the `PRIVATE_KEY` wallet must hold Amoy test MATIC from https://faucet.polygon.technology/.

## Smart Contract Deployment (Polygon Amoy)

1. **Prepare the wallet/RPC**
   - Verify `PRIVATE_KEY` and `POLYGON_AMOY_RPC_URL` are set.
   - Fund the wallet with Amoy test MATIC.

2. **Compile**

   ```bash
   npm run contracts:compile
   ```

3. **Deploy**

   ```bash
   npm run contracts:deploy
   ```

   The script saves `contracts/deployments/amoy.json`. Copy those addresses into:
   - `.env` / `server/.env` → `EVENT_FACTORY_ADDRESS`, `EVENT_TICKET_ADDRESS`, `ATTENDANCE_SBT_ADDRESS`
   - `client/.env.local` → `VITE_EVENT_FACTORY_ADDRESS`, `VITE_EVENT_TICKET_ADDRESS`, `VITE_ATTENDANCE_SBT_ADDRESS`

4. **Restart your dev server** so both backend and frontend load the new addresses.

> 👉 Need an RPC endpoint? Create a free app on https://www.alchemy.com/ and select “Polygon Amoy”.  
> 👉 Need test MATIC? https://faucet.polygon.technology/ works once you connect MetaMask to Amoy.

## Running Locally

```bash
npm run dev           # starts Express API + Vite client via index-dev.ts
```

What happens:
- Express exposes `/api/*`, talks to MongoDB, optionally pins metadata via Pinata/NFT.storage, and can read on-chain state using the addresses you configured.
- The Vite client talks to the same contracts with ethers.js and syncs on-chain actions back to the API (e.g., after a ticket purchase we post to `/api/tickets/purchase` so Mongo knows about the new token ID).

To preview a production build locally:

```bash
npm run build
npm start
```

## Testing Checklist

- `npm run contracts:test` – Hardhat tests (add coverage as contracts evolve).
- `npm run check` – TypeScript project-wide type check.
- `npm run build` – ensures React + server compile and bundle assets cleanly.

## Deployment Notes & Tips

- **Before deploying contracts**: confirm `PRIVATE_KEY`, RPC URLs, and treasury addresses are set. Never expose private keys—use `.env` or secure secrets.
- **On adding ERC20 ticket tiers**: update `VITE_USDC_ADDRESS` to the token you plan to accept, otherwise purchases require MATIC.
- **Metadata/IPFS**: Setting `PINATA_JWT` or `NFT_STORAGE_TOKEN` moves metadata storage off of the local `/metadata` fallback.
- **Role management**: Organizer/attendee toggles persist via `/api/users/profile`. Ensure wallet is connected before switching roles.
- **Invites & QR**: Each published event has a unique `inviteCode`. Use `/api/events/:id/invite` (surfaced in the dashboard) for shareable links and printable QR codes.
- **Linking contracts → backend → frontend**:
  1. Deploy contracts, paste the addresses into all env files, restart the dev server.
  2. Connect your wallet in the UI; organizer mode will create events directly on Polygon, then the frontend calls `/api/events` so Mongo knows about the chain event ID/ticket tiers.
  3. Purchasing tickets signs Polygon transactions first, then the client POSTs the resulting token IDs to `/api/tickets/purchase`, which keeps the backend in sync automatically.

## Roadmap Ideas

- Expand analytics with real AI model calls (OpenAI, Vertex, etc.).
- Implement automated loyalty airdrops via RewardToken contract.
- Add mobile-friendly scanner mode for check-ins.
- Hook up The Graph or custom indexer to avoid manual sync endpoints.

