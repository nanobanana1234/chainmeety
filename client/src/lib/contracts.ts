import { ethers } from 'ethers';
import eventFactoryArtifact from '@shared/abis/EventFactory.json';
import eventTicketArtifact from '@shared/abis/EventTicket.json';
import attendanceArtifact from '@shared/abis/AttendanceSBT.json';
import { CONTRACT_ADDRESSES, POLYGON_AMOY_RPC } from './web3';

const publicProvider = new ethers.JsonRpcProvider(POLYGON_AMOY_RPC);
const factoryInterface = new ethers.Interface(eventFactoryArtifact.abi);

export function getEventFactoryContract(signer?: ethers.Signer) {
  if (!CONTRACT_ADDRESSES.EventFactory || CONTRACT_ADDRESSES.EventFactory === ethers.ZeroAddress) {
    throw new Error('EventFactory address is not configured. Update your environment file.');
  }
  return new ethers.Contract(
    CONTRACT_ADDRESSES.EventFactory,
    eventFactoryArtifact.abi,
    signer ?? publicProvider
  );
}

export function getEventTicketContract(signer?: ethers.Signer) {
  if (!CONTRACT_ADDRESSES.EventTicket || CONTRACT_ADDRESSES.EventTicket === ethers.ZeroAddress) {
    throw new Error('EventTicket address is not configured. Update your environment file.');
  }
  return new ethers.Contract(
    CONTRACT_ADDRESSES.EventTicket,
    eventTicketArtifact.abi,
    signer ?? publicProvider
  );
}

export function getAttendanceContract(signer?: ethers.Signer) {
  if (!CONTRACT_ADDRESSES.AttendanceSBT || CONTRACT_ADDRESSES.AttendanceSBT === ethers.ZeroAddress) {
    throw new Error('AttendanceSBT address is not configured. Update your environment file.');
  }
  return new ethers.Contract(
    CONTRACT_ADDRESSES.AttendanceSBT,
    attendanceArtifact.abi,
    signer ?? publicProvider
  );
}

export function extractEventIdFromReceipt(receipt: ethers.ContractTransactionReceipt | null) {
  if (!receipt) return null;
  for (const log of receipt.logs) {
    try {
      const parsed = factoryInterface.parseLog(log);
      if (parsed?.name === 'EventCreated') {
        return Number(parsed.args.eventId);
      }
    } catch {
      // ignore non-matching logs
    }
  }
  return null;
}

export function extractTicketTokenIds(receipt: ethers.ContractTransactionReceipt | null) {
  if (!receipt) return [];
  const tokenIds: number[] = [];
  for (const log of receipt.logs) {
    try {
      const parsed = factoryInterface.parseLog(log);
      if (parsed?.name === 'TicketPurchased') {
        tokenIds.push(Number(parsed.args.tokenId));
      }
    } catch {
      // ignore
    }
  }
  return tokenIds;
}

export function extractAttendanceBadgeId(receipt: ethers.ContractTransactionReceipt | null) {
  if (!receipt) return null;
  for (const log of receipt.logs) {
    try {
      const parsed = factoryInterface.parseLog(log);
      if (parsed?.name === 'AttendanceRecorded') {
        return Number(parsed.args.badgeId);
      }
    } catch {
      // ignore
    }
  }
  return null;
}

