import { QrCode, ExternalLink, Ticket as TicketIcon } from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Ticket } from '@shared/schema';
import { format } from 'date-fns';
import { useState } from 'react';
import QRCode from 'qrcode';

interface TicketCardProps {
  ticket: Ticket & {
    event?: {
      name: string;
      startTime: string;
      location: string;
      bannerUrl?: string;
    };
    ticketType?: {
      name: string;
    };
  };
}

export function TicketCard({ ticket }: TicketCardProps) {
  const [showQR, setShowQR] = useState(false);
  const [qrUrl, setQrUrl] = useState<string>('');

  const generateQR = async () => {
    if (!showQR && ticket.qrCode) {
      const url = await QRCode.toDataURL(ticket.qrCode);
      setQrUrl(url);
    }
    setShowQR(!showQR);
  };

  const viewOnExplorer = () => {
    if (ticket.transactionHash) {
      window.open(`https://amoy.polygonscan.com/tx/${ticket.transactionHash}`, '_blank');
    }
  };

  return (
    <Card className="overflow-hidden" data-testid={`card-ticket-${ticket.id}`}>
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
        {ticket.event?.bannerUrl ? (
          <img 
            src={ticket.event.bannerUrl} 
            alt={ticket.event.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
            <TicketIcon className="h-16 w-16 text-primary/40" />
          </div>
        )}
        <div className="absolute top-4 right-4">
          <Badge className="bg-black/60 backdrop-blur-sm text-white border-0">
            NFT #{ticket.tokenId || 'Pending'}
          </Badge>
        </div>
      </div>

      <CardHeader>
        <CardTitle className="line-clamp-1">{ticket.event?.name || 'Event'}</CardTitle>
        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
          <span>{ticket.event?.startTime && format(new Date(ticket.event.startTime), 'MMM dd, yyyy • h:mm a')}</span>
          <span className="line-clamp-1">{ticket.event?.location}</span>
        </div>
      </CardHeader>

      <CardContent>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Ticket Type</p>
            <p className="font-medium">{ticket.ticketType?.name || 'General'}</p>
          </div>
          <Badge variant={ticket.status === 'valid' ? 'default' : 'secondary'}>
            {ticket.status}
          </Badge>
        </div>

        {showQR && qrUrl && (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-md border p-4 bg-white">
            <img src={qrUrl} alt="QR Code" className="h-48 w-48" />
            <p className="text-xs text-center text-muted-foreground">
              Scan this code at the event entrance
            </p>
          </div>
        )}
      </CardContent>

      <CardFooter className="flex gap-2">
        <Button 
          variant="outline" 
          className="flex-1"
          onClick={generateQR}
          data-testid={`button-qr-${ticket.id}`}
        >
          <QrCode className="mr-2 h-4 w-4" />
          {showQR ? 'Hide QR' : 'Show QR'}
        </Button>
        {ticket.transactionHash && (
          <Button 
            variant="ghost" 
            size="icon"
            onClick={viewOnExplorer}
            data-testid={`button-explorer-${ticket.id}`}
          >
            <ExternalLink className="h-4 w-4" />
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
