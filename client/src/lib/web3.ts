import { ethers } from 'ethers';

export interface Web3State {
  provider: ethers.BrowserProvider | null;
  signer: ethers.Signer | null;
  account: string | null;
  chainId: number | null;
  isConnected: boolean;
}

// Polygon Amoy Testnet configuration
export const POLYGON_AMOY_CHAIN_ID = 80002;
export const POLYGON_AMOY_RPC = import.meta.env.VITE_POLYGON_RPC_URL || 'https://rpc-amoy.polygon.technology';

export const POLYGON_AMOY_CONFIG = {
  chainId: `0x${POLYGON_AMOY_CHAIN_ID.toString(16)}`,
  chainName: 'Polygon Amoy Testnet',
  nativeCurrency: {
    name: 'MATIC',
    symbol: 'MATIC',
    decimals: 18,
  },
  rpcUrls: [POLYGON_AMOY_RPC],
  blockExplorerUrls: ['https://amoy.polygonscan.com/'],
};

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

// Smart contract addresses (configure via .env)
export const CONTRACT_ADDRESSES = {
  EventFactory: import.meta.env.VITE_EVENT_FACTORY_ADDRESS || ZERO_ADDRESS,
  EventTicket: import.meta.env.VITE_EVENT_TICKET_ADDRESS || ZERO_ADDRESS,
  AttendanceSBT: import.meta.env.VITE_ATTENDANCE_SBT_ADDRESS || ZERO_ADDRESS,
} as const;

// Helper to check if MetaMask is installed
export function isMetaMaskInstalled(): boolean {
  return typeof window !== 'undefined' && typeof window.ethereum !== 'undefined';
}

// Helper to switch to Polygon Amoy network
export async function switchToPolygonAmoy(): Promise<boolean> {
  if (!isMetaMaskInstalled()) {
    return false;
  }

  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: POLYGON_AMOY_CONFIG.chainId }],
    });
    return true;
  } catch (switchError: any) {
    // Chain not added, try to add it
    if (switchError.code === 4902) {
      try {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [POLYGON_AMOY_CONFIG],
        });
        return true;
      } catch (addError) {
        console.error('Failed to add Polygon Amoy network:', addError);
        return false;
      }
    }
    console.error('Failed to switch to Polygon Amoy:', switchError);
    return false;
  }
}

// Helper to connect wallet
export async function connectWallet(): Promise<Web3State | null> {
  if (!isMetaMaskInstalled()) {
    throw new Error('MetaMask is not installed');
  }

  try {
    const provider = new ethers.BrowserProvider(window.ethereum);
    const accounts = await window.ethereum.request({ 
      method: 'eth_requestAccounts' 
    }) as string[];
    
    if (!accounts || accounts.length === 0) {
      throw new Error('No accounts found');
    }

    const network = await provider.getNetwork();
    
    // Switch to Polygon Amoy if not already on it
    if (Number(network.chainId) !== POLYGON_AMOY_CHAIN_ID) {
      const switched = await switchToPolygonAmoy();
      if (!switched) {
        throw new Error('Please switch to Polygon Amoy network');
      }
      // Re-get network after switch
      const newNetwork = await provider.getNetwork();
      return {
        provider,
        signer: await provider.getSigner(),
        account: accounts[0],
        chainId: Number(newNetwork.chainId),
        isConnected: true,
      };
    }

    return {
      provider,
      signer: await provider.getSigner(),
      account: accounts[0],
      chainId: Number(network.chainId),
      isConnected: true,
    };
  } catch (error) {
    console.error('Error connecting wallet:', error);
    return null;
  }
}

// Helper to disconnect wallet
export function disconnectWallet(): Web3State {
  return {
    provider: null,
    signer: null,
    account: null,
    chainId: null,
    isConnected: false,
  };
}

// Helper to format wallet address
export function formatAddress(address: string): string {
  if (!address) return '';
  return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
}

// Helper to format MATIC amount
export function formatMatic(amount: string | number): string {
  const value = typeof amount === 'string' ? parseFloat(amount) : amount;
  return value.toFixed(4);
}

// Type augmentation for window.ethereum
declare global {
  interface Window {
    ethereum?: any;
  }
}
