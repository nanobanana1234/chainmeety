import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Web3State, connectWallet as connectWeb3Wallet, disconnectWallet, isMetaMaskInstalled, POLYGON_AMOY_CHAIN_ID } from '@/lib/web3';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { ethers } from 'ethers';

interface Web3ContextType extends Web3State {
  connectWallet: () => Promise<void>;
  disconnect: () => void;
  isLoading: boolean;
}

const Web3Context = createContext<Web3ContextType | undefined>(undefined);

export function Web3Provider({ children }: { children: ReactNode }) {
  const [web3State, setWeb3State] = useState<Web3State>({
    provider: null,
    signer: null,
    account: null,
    chainId: null,
    isConnected: false,
  });
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  // Initialize on mount - check if already connected
  useEffect(() => {
    const init = async () => {
      if (!isMetaMaskInstalled()) return;

      try {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const accounts = await provider.listAccounts();
        
        if (accounts.length > 0) {
          const network = await provider.getNetwork();
          const signer = await provider.getSigner();
          
          setWeb3State({
            provider,
            signer,
            account: accounts[0].address,
            chainId: Number(network.chainId),
            isConnected: true,
          });
        }
      } catch (error) {
        console.error('Failed to initialize Web3:', error);
      }
    };

    init();
  }, []);

  useEffect(() => {
    const syncUser = async () => {
      if (!web3State.account) return;
      try {
        await apiRequest('POST', '/api/users/connect', {
          walletAddress: web3State.account,
        });
      } catch (error) {
        console.error('Failed to sync wallet user', error);
      }
    };

    syncUser();
  }, [web3State.account]);

  // Listen for account and chain changes
  useEffect(() => {
    if (!isMetaMaskInstalled()) return;

    const handleAccountsChanged = (accounts: string[]) => {
      if (accounts.length === 0) {
        setWeb3State(disconnectWallet());
        toast({
          title: "Wallet Disconnected",
          description: "Your wallet has been disconnected.",
        });
      } else {
        setWeb3State(prev => ({
          ...prev,
          account: accounts[0],
        }));
      }
    };

    const handleChainChanged = () => {
      // Reload the page on chain change as recommended by MetaMask
      window.location.reload();
    };

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);

    return () => {
      window.ethereum?.removeListener('accountsChanged', handleAccountsChanged);
      window.ethereum?.removeListener('chainChanged', handleChainChanged);
    };
  }, [toast]);

  const connectWallet = async () => {
    if (!isMetaMaskInstalled()) {
      toast({
        title: "MetaMask Not Found",
        description: "Please install MetaMask to use this application.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const state = await connectWeb3Wallet();
      if (state) {
        setWeb3State(state);
        // Store account in localStorage for API requests
        localStorage.setItem('web3State', JSON.stringify({ account: state.account }));
        toast({
          title: "Wallet Connected",
          description: `Connected to ${state.account?.substring(0, 6)}...${state.account?.substring(state.account.length - 4)}`,
        });
      }
    } catch (error: any) {
      toast({
        title: "Connection Failed",
        description: error.message || "Failed to connect wallet",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const disconnect = () => {
    setWeb3State(disconnectWallet());
    localStorage.removeItem('web3State');
    toast({
      title: "Wallet Disconnected",
      description: "Your wallet has been disconnected.",
    });
  };

  return (
    <Web3Context.Provider value={{ ...web3State, connectWallet, disconnect, isLoading }}>
      {children}
    </Web3Context.Provider>
  );
}

export function useWeb3() {
  const context = useContext(Web3Context);
  if (context === undefined) {
    throw new Error('useWeb3 must be used within a Web3Provider');
  }
  return context;
}
