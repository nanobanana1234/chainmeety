import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui/skeleton';
import { TicketCard } from '@/components/TicketCard';
import { useWeb3 } from '@/contexts/Web3Context';
import { Ticket } from '@shared/schema';
import { Ticket as TicketIcon } from 'lucide-react';

export default function MyTickets() {
  const { isConnected, account } = useWeb3();

  const { data: tickets, isLoading } = useQuery<(Ticket & {
    event?: any;
    ticketType?: any;
  })[]>({
    queryKey: ['my-tickets', account],
    enabled: isConnected && Boolean(account),
    queryFn: async () => {
      const res = await fetch(`/api/my-tickets?walletAddress=${account}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error('Failed to load tickets');
      }
      return await res.json();
    },
  });

  if (!isConnected) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <TicketIcon className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
        <h1 className="text-4xl font-bold mb-4">Connect Wallet Required</h1>
        <p className="text-lg text-muted-foreground mb-8">
          Please connect your wallet to view your tickets
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-4">My Tickets</h1>
        <p className="text-lg text-muted-foreground">
          Your blockchain-verified NFT event tickets
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="space-y-4">
              <Skeleton className="aspect-[16/9] w-full" />
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : tickets && tickets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tickets.map((ticket) => (
            <TicketCard key={ticket.id} ticket={ticket} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <TicketIcon className="h-16 w-16 text-muted-foreground/50 mb-4" />
          <h3 className="text-2xl font-semibold mb-2">No Tickets Yet</h3>
          <p className="text-muted-foreground max-w-md">
            Browse events and purchase NFT tickets to get started
          </p>
        </div>
      )}
    </div>
  );
}
