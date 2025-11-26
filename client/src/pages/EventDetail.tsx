import { useParams, useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useWeb3 } from '@/contexts/Web3Context';
import { Event, TicketType } from '@shared/schema';
import { Calendar, MapPin, User, Ticket, ExternalLink, Check } from 'lucide-react';
import { format } from 'date-fns';
import { useState } from 'react';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { ethers } from 'ethers';
import { getEventFactoryContract, extractTicketTokenIds } from '@/lib/contracts';
import { TOKEN_DECIMALS, PAYMENT_TOKENS } from '@/config/tokens';
import { CONTRACT_ADDRESSES } from '@/lib/web3';

export default function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { isConnected, account, signer } = useWeb3();
  const [selectedTicketType, setSelectedTicketType] = useState<string>('');

  const { data: event, isLoading } = useQuery<Event & { 
    ticketTypes?: TicketType[];
    organizer?: { name?: string; walletAddress: string };
  }>({
    queryKey: ['/api/events', id],
  });

  const purchaseMutation = useMutation({
    mutationFn: async () => {
      if (!signer || !account || !event || event.contractEventId === null || event.contractEventId === undefined) {
        throw new Error('Connect your wallet first');
      }
      const ticketType = event.ticketTypes?.find((tt) => tt.id === selectedTicketType);
      if (!ticketType || ticketType.contractTicketTypeId === null || ticketType.contractTicketTypeId === undefined) {
        throw new Error('Invalid ticket selection');
      }
      const decimals = TOKEN_DECIMALS[ticketType.currency as 'MATIC' | 'USDC'];
      const paymentToken = PAYMENT_TOKENS[ticketType.currency as 'MATIC' | 'USDC'];

      if (ticketType.currency === 'USDC' && (!paymentToken || paymentToken === ethers.ZeroAddress)) {
        throw new Error('Set VITE_USDC_ADDRESS to enable USDC payments');
      }

      const price = ethers.parseUnits(ticketType.price, decimals);
      const factory = getEventFactoryContract(signer);

      if (ticketType.currency === 'USDC') {
        const erc20 = new ethers.Contract(
          paymentToken,
          ['function approve(address spender, uint256 amount) public returns (bool)'],
          signer
        );
        const approvalTx = await erc20.approve(CONTRACT_ADDRESSES.EventFactory, price);
        await approvalTx.wait();
      }

      const tx = await factory.purchaseTicket(
        event.contractEventId,
        ticketType.contractTicketTypeId,
        1,
        ticketType.currency === 'MATIC' ? { value: price } : {}
      );
      const receipt = await tx.wait();
      const tokenIds = extractTicketTokenIds(receipt);
      if (!tokenIds.length) {
        throw new Error('Ticket purchase succeeded but no tokenId was returned.');
      }

      await apiRequest('POST', '/api/tickets/purchase', {
        walletAddress: account,
        eventId: event.id,
        ticketTypeId: ticketType.id,
        tokenIds,
        txHash: receipt?.hash,
      });
    },
    onSuccess: () => {
      toast({
        title: "Ticket Purchased!",
        description: "Your NFT ticket has been minted successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/events', id] });
      setLocation('/my-tickets');
    },
    onError: (error: any) => {
      toast({
        title: "Purchase Failed",
        description: error.message || "Failed to purchase ticket",
        variant: "destructive",
      });
    },
  });

  const handlePurchase = () => {
    if (!isConnected) {
      toast({
        title: "Wallet Not Connected",
        description: "Please connect your wallet to purchase tickets",
        variant: "destructive",
      });
      return;
    }

    if (!selectedTicketType) {
      toast({
        title: "No Ticket Selected",
        description: "Please select a ticket type",
        variant: "destructive",
      });
      return;
    }

    purchaseMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Skeleton className="h-96 w-full mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-12 w-3/4" />
            <Skeleton className="h-40 w-full" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-4xl font-bold mb-4">Event Not Found</h1>
        <Button onClick={() => setLocation('/events')}>Back to Events</Button>
      </div>
    );
  }

  const availableTickets = event.ticketTypes?.filter(
    (tt) => (tt.sold ?? 0) < tt.maxSupply
  ) || [];

  return (
    <div className="flex flex-col">
      {/* Hero Banner */}
      <div className="relative h-96 w-full overflow-hidden bg-muted">
        {event.bannerUrl ? (
          <img 
            src={event.bannerUrl} 
            alt={event.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
            <Calendar className="h-32 w-32 text-primary/40" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-8">
          <div className="container mx-auto">
            <div className="flex items-center gap-3 mb-4">
              <Badge className="bg-primary/90 backdrop-blur-sm text-white border-0">
                <Check className="mr-1 h-3 w-3" />
                Blockchain Verified
              </Badge>
              <Badge variant="secondary" className="backdrop-blur-sm">
                {event.eventType}
              </Badge>
            </div>
            <h1 className="text-5xl font-bold text-white mb-4">{event.name}</h1>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>About This Event</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground whitespace-pre-wrap">{event.description}</p>
                
                <div className="flex flex-col gap-3 pt-4 border-t">
                  <div className="flex items-center gap-3">
                    <Calendar className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="font-medium">
                        {format(new Date(event.startTime), 'EEEE, MMMM dd, yyyy')}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(event.startTime), 'h:mm a')} - {format(new Date(event.endTime), 'h:mm a')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <MapPin className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="font-medium">{event.location}</p>
                      <p className="text-sm text-muted-foreground">{event.eventType}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <User className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="font-medium">
                        {event.organizer?.name || 'Event Organizer'}
                      </p>
                      <p className="text-xs font-mono text-muted-foreground">
                        {event.organizer?.walletAddress.substring(0, 10)}...{event.organizer?.walletAddress.substring(event.organizer.walletAddress.length - 8)}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar - Tickets */}
          <div className="space-y-6">
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Ticket className="h-5 w-5" />
                  Get Tickets
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {availableTickets.length > 0 ? (
                  <RadioGroup value={selectedTicketType} onValueChange={setSelectedTicketType}>
                    {availableTickets.map((ticketType) => (
                      <div key={ticketType.id} className="flex items-start space-x-3 rounded-md border p-4 hover-elevate">
                        <RadioGroupItem value={ticketType.id} id={ticketType.id} />
                        <div className="flex-1">
                          <Label htmlFor={ticketType.id} className="font-medium cursor-pointer">
                            {ticketType.name}
                          </Label>
                          {ticketType.description && (
                            <p className="text-sm text-muted-foreground mt-1">
                              {ticketType.description}
                            </p>
                          )}
                          <div className="flex items-center justify-between mt-2">
                            <span className="font-semibold">
                              <span className="font-mono">{parseFloat(ticketType.price).toFixed(4)}</span> {ticketType.currency}
                            </span>
                            <span className="text-sm text-muted-foreground">
                              {ticketType.maxSupply - (ticketType.sold ?? 0)} left
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </RadioGroup>
                ) : (
                  <p className="text-center text-muted-foreground py-4">
                    No tickets available
                  </p>
                )}
              </CardContent>
              <CardFooter className="flex-col gap-2">
                <Button 
                  className="w-full"
                  disabled={!selectedTicketType || purchaseMutation.isPending || availableTickets.length === 0}
                  onClick={handlePurchase}
                  data-testid="button-buy-ticket"
                >
                  {purchaseMutation.isPending ? 'Processing...' : 'Buy Ticket'}
                </Button>
                {event.contractAddress && (
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => window.open(`https://amoy.polygonscan.com/address/${event.contractAddress}`, '_blank')}
                  >
                    <ExternalLink className="mr-1 h-3 w-3" />
                    View Contract
                  </Button>
                )}
                {event.contractEventId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => window.open(`https://amoy.polygonscan.com/address/${CONTRACT_ADDRESSES.EventFactory}?a=${event.contractEventId}`, '_blank')}
                  >
                    <ExternalLink className="mr-1 h-3 w-3" />
                    View Event #{event.contractEventId}
                  </Button>
                )}
              </CardFooter>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Share This Event</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Copy a deep link and onboard friends to your on-chain guest list.
                </p>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    const inviteLink = `${window.location.origin}/events/${event.id}`;
                    navigator.clipboard.writeText(inviteLink);
                    toast({
                      title: 'Invite link copied',
                      description: inviteLink,
                    });
                  }}
                >
                  Copy Invite Link
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
