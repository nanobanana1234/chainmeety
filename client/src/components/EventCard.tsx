import { Calendar, MapPin, Ticket, Check } from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Event } from '@shared/schema';
import { format } from 'date-fns';
import { useLocation } from 'wouter';

interface EventCardProps {
  event: Event & {
    ticketTypes?: Array<{
      id: string;
      price: string;
      currency: string;
      sold: number;
      maxSupply: number;
    }>;
  };
}

export function EventCard({ event }: EventCardProps) {
  const [, setLocation] = useLocation();
  
  const lowestPrice = event.ticketTypes && event.ticketTypes.length > 0
    ? Math.min(...event.ticketTypes.map(t => parseFloat(t.price)))
    : null;

  const totalSold = event.ticketTypes?.reduce((sum, t) => sum + t.sold, 0) || 0;
  const totalSupply = event.ticketTypes?.reduce((sum, t) => sum + t.maxSupply, 0) || 0;
  const availabilityPercent = totalSupply > 0 ? (totalSold / totalSupply) * 100 : 0;

  return (
    <Card 
      className="hover-elevate overflow-hidden cursor-pointer transition-transform hover:scale-[1.02]"
      onClick={() => setLocation(`/events/${event.id}`)}
      data-testid={`card-event-${event.id}`}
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
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-2">
          <h3 className="text-xl font-semibold text-white line-clamp-2">{event.name}</h3>
          {event.status === 'published' && (
            <Badge className="bg-primary/90 backdrop-blur-sm text-white border-0">
              <Check className="mr-1 h-3 w-3" />
              Verified
            </Badge>
          )}
        </div>
      </div>

      <CardHeader className="space-y-2 pb-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="h-4 w-4" />
          <span>{format(new Date(event.startTime), 'MMM dd, yyyy • h:mm a')}</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4" />
          <span className="line-clamp-1">{event.location}</span>
        </div>
      </CardHeader>

      <CardContent className="pb-4">
        <p className="text-sm text-muted-foreground line-clamp-2">{event.description}</p>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
        <div className="flex items-center gap-2">
          <Ticket className="h-4 w-4 text-primary" />
          {lowestPrice !== null ? (
            <span className="font-semibold">
              <span className="font-mono">{lowestPrice.toFixed(4)}</span> MATIC
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">Free</span>
          )}
        </div>
        
        {availabilityPercent > 75 ? (
          <Badge variant="destructive" className="text-xs">
            {Math.round(100 - availabilityPercent)}% Left
          </Badge>
        ) : availabilityPercent > 50 ? (
          <Badge variant="secondary" className="text-xs">
            {totalSupply - totalSold} / {totalSupply} Available
          </Badge>
        ) : (
          <Badge variant="secondary" className="text-xs">
            {totalSupply - totalSold} Available
          </Badge>
        )}
      </CardFooter>
    </Card>
  );
}
