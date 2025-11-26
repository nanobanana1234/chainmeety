import { ethers } from "ethers";
import eventFactoryArtifact from "@shared/abis/EventFactory.json";
import eventTicketArtifact from "@shared/abis/EventTicket.json";
import attendanceArtifact from "@shared/abis/AttendanceSBT.json";

const RPC_URL =
  process.env.POLYGON_AMOY_RPC_URL ||
  process.env.POLYGON_MAINNET_RPC_URL ||
  "https://rpc-amoy.polygon.technology";

const EVENT_FACTORY_ADDRESS = process.env.EVENT_FACTORY_ADDRESS;
const EVENT_TICKET_ADDRESS = process.env.EVENT_TICKET_ADDRESS;
const ATTENDANCE_SBT_ADDRESS = process.env.ATTENDANCE_SBT_ADDRESS;

if (!EVENT_FACTORY_ADDRESS || EVENT_FACTORY_ADDRESS === "0x0000000000000000000000000000000000000000") {
  console.warn("⚠️ EVENT_FACTORY_ADDRESS is not set. On-chain reads will fail until populated.");
}

const provider = new ethers.JsonRpcProvider(RPC_URL);

export const blockchain = {
  provider,
  getFactoryContract(signer?: ethers.Signer) {
    if (!EVENT_FACTORY_ADDRESS) {
      throw new Error("EVENT_FACTORY_ADDRESS missing. Set it in your env file.");
    }
    return new ethers.Contract(
      EVENT_FACTORY_ADDRESS,
      eventFactoryArtifact.abi,
      signer ?? provider,
    );
  },
  getTicketContract(signer?: ethers.Signer) {
    if (!EVENT_TICKET_ADDRESS) {
      throw new Error("EVENT_TICKET_ADDRESS missing. Set it in your env file.");
    }
    return new ethers.Contract(
      EVENT_TICKET_ADDRESS,
      eventTicketArtifact.abi,
      signer ?? provider,
    );
  },
  getAttendanceContract(signer?: ethers.Signer) {
    if (!ATTENDANCE_SBT_ADDRESS) {
      throw new Error("ATTENDANCE_SBT_ADDRESS missing. Set it in your env file.");
    }
    return new ethers.Contract(
      ATTENDANCE_SBT_ADDRESS,
      attendanceArtifact.abi,
      signer ?? provider,
    );
  },
};

