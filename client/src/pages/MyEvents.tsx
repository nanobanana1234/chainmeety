import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useWeb3 } from '@/contexts/Web3Context';
import { Event } from '@shared/schema';
import { Calendar, MapPin, Ticket, Users, DollarSign, Plus } from 'lucide-react';
import { format } from 'date-fns';

export default function MyEvents() {
  const [, setLocation] = useLocation();
  const { isConnected, account } = useWeb3();

  const { data: events, isLoading } = useQuery<(Event & {
    ticketTypes?: Array<{ sold: number; maxSupply: number; price: string; currency: string }>;
    _count?: { tickets: number; attendance: number };
  })[]>({
    queryKey: ['my-events', account],
    enabled: isConnected && Boolean(account),
    queryFn: async () => {
      const res = await fetch(`/api/my-events?walletAddress=${account}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error('Failed to load events');
      }
      return await res.json();
    },
  });

  if (!isConnected) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <Calendar className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
        <h1 className="text-4xl font-bold mb-4">Connect Wallet Required</h1>
        <p className="text-lg text-muted-foreground mb-8">
          Please connect your wallet to view your events
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-bold mb-4">My Events</h1>
          <p className="text-lg text-muted-foreground">
            Manage your organized events and track performance
          </p>
        </div>
        <Button onClick={() => setLocation('/create-event')} data-testid="button-create-event">
          <Plus className="mr-2 h-4 w-4" />
          Create Event
        </Button>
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
      ) : events && events.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => {
            const totalSold = event.ticketTypes?.reduce((sum, t) => sum + (t.sold ?? 0), 0) || 0;
            const totalSupply = event.ticketTypes?.reduce((sum, t) => sum + t.maxSupply, 0) || 0;
            const revenue = event.ticketTypes?.reduce((sum, t) => sum + ((t.sold ?? 0) * parseFloat(t.price)), 0) || 0;

            return (
              <Card 
                key={event.id} 
                className="hover-elevate overflow-hidden cursor-pointer"
                onClick={() => setLocation(`/events/${event.id}/dashboard`)}
                data-testid={`card-my-event-${event.id}`}
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                  {event.bannerUrl ? (
                    <img 
                      src={event.bannerUrl} 
                      alt={event.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
                      <Calendar className="h-16 w-16 text-primary/40" />
                    </div>
                  )}
                  <div className="absolute top-4 right-4">
                    <Badge 
                      variant={event.status === 'published' ? 'default' : 'secondary'}
                      className="backdrop-blur-sm"
                    >
                      {event.status}
                    </Badge>
                  </div>
                </div>

                <CardHeader className="pb-3">
                  <CardTitle className="line-clamp-1">{event.name}</CardTitle>
                  <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span>{format(new Date(event.startTime), 'MMM dd, yyyy')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      <span className="line-clamp-1">{event.location}</span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-md bg-muted/50 p-2">
                      <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                        <Ticket className="h-3 w-3" />
                        <span>Sold</span>
                      </div>
                      <div className="font-semibold">{totalSold}/{totalSupply}</div>
                    </div>
                    <div className="rounded-md bg-muted/50 p-2">
                      <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                        <Users className="h-3 w-3" />
                        <span>Attended</span>
                      </div>
                      <div className="font-semibold">{event._count?.attendance || 0}</div>
                    </div>
                    <div className="rounded-md bg-muted/50 p-2">
                      <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mb-1">
                        <DollarSign className="h-3 w-3" />
                        <span>Revenue</span>
                      </div>
                      <div className="font-semibold font-mono text-xs">{revenue.toFixed(3)}</div>
                    </div>
                  </div>
                </CardContent>

                <CardFooter className="pt-3 border-t">
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLocation(`/events/${event.id}/dashboard`);
                    }}
                    data-testid={`button-view-dashboard-${event.id}`}
                  >
                    View Dashboard
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Calendar className="h-16 w-16 text-muted-foreground/50 mb-4" />
          <h3 className="text-2xl font-semibold mb-2">No Events Yet</h3>
          <p className="text-muted-foreground max-w-md mb-8">
            Create your first blockchain-verified event and start selling NFT tickets
          </p>
          <Button onClick={() => setLocation('/create-event')} data-testid="button-create-first-event">
            <Plus className="mr-2 h-4 w-4" />
            Create Your First Event
          </Button>
        </div>
      )}
    </div>
  );
}
