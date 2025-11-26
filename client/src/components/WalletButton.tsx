import { Wallet, ChevronDown, LogOut, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { useWeb3 } from '@/contexts/Web3Context';
import { formatAddress, POLYGON_AMOY_CHAIN_ID } from '@/lib/web3';
import { useLocation } from 'wouter';

export function WalletButton() {
  const { account, chainId, isConnected, connectWallet, disconnect, isLoading } = useWeb3();
  const [, setLocation] = useLocation();

  if (!isConnected) {
    return (
      <Button
        onClick={connectWallet}
        disabled={isLoading}
        data-testid="button-connect-wallet"
      >
        <Wallet className="mr-2 h-4 w-4" />
        {isLoading ? 'Connecting...' : 'Connect Wallet'}
      </Button>
    );
  }

  const isCorrectChain = chainId === POLYGON_AMOY_CHAIN_ID;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="button-wallet-menu">
          <Wallet className="h-4 w-4" />
          <span className="font-mono text-sm">{formatAddress(account!)}</span>
          {isCorrectChain && (
            <Badge variant="secondary" className="ml-1 px-2 py-0 text-xs">
              Polygon
            </Badge>
          )}
          <ChevronDown className="h-4 w-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="flex flex-col gap-2 p-2">
          <div className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">Connected Address</span>
            <span className="font-mono text-sm">{formatAddress(account!)}</span>
          </div>
          {!isCorrectChain && (
            <Badge variant="destructive" className="text-xs">
              Wrong Network - Switch to Polygon Amoy
            </Badge>
          )}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setLocation('/profile')} data-testid="button-profile">
          <User className="mr-2 h-4 w-4" />
          My Profile
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={disconnect} data-testid="button-disconnect">
          <LogOut className="mr-2 h-4 w-4" />
          Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
