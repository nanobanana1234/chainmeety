import { ethers } from 'ethers';

export const TOKEN_DECIMALS: Record<'MATIC' | 'USDC', number> = {
  MATIC: 18,
  USDC: 6,
};

export const PAYMENT_TOKENS: Record<'MATIC' | 'USDC', string> = {
  MATIC: ethers.ZeroAddress,
  USDC: import.meta.env.VITE_USDC_ADDRESS || ethers.ZeroAddress,
};

