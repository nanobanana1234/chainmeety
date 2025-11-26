import { Award, Calendar, MapPin, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Attendance } from '@shared/schema';
import { format } from 'date-fns';

interface BadgeCardProps {
  attendance: Attendance & {
    event?: {
      name: string;
      location: string;
      startTime: string;
      bannerUrl?: string;
    };
  };
}

export function BadgeCard({ attendance }: BadgeCardProps) {
  const viewOnExplorer = () => {
    if (attendance.transactionHash) {
      window.open(`https://amoy.polygonscan.com/tx/${attendance.transactionHash}`, '_blank');
    }
  };

  return (
    <Card className="overflow-hidden" data-testid={`card-badge-${attendance.id}`}>
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-primary/20 via-primary/10 to-primary/5">
        <div className="flex h-full w-full items-center justify-center">
          <Award className="h-24 w-24 text-primary/60" />
        </div>
        <div className="absolute top-4 right-4">
          <Badge className="bg-primary/90 backdrop-blur-sm text-white border-0">
            SBT #{attendance.sbtTokenId || 'Minted'}
          </Badge>
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-4">
          <div className="flex items-center gap-2 text-white">
            <Award className="h-5 w-5" />
            <span className="font-semibold">Attendance Verified</span>
          </div>
        </div>
      </div>

      <CardHeader>
        <CardTitle className="line-clamp-1">{attendance.event?.name || 'Event'}</CardTitle>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="flex items-start gap-2 text-sm">
          <Calendar className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground">Event Date</span>
            <span className="font-medium">
              {attendance.event?.startTime && format(new Date(attendance.event.startTime), 'MMM dd, yyyy')}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2 text-sm">
          <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground">Location</span>
            <span className="font-medium line-clamp-1">{attendance.event?.location}</span>
          </div>
        </div>

        <div className="flex items-start gap-2 text-sm">
          <Award className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground">Checked In</span>
            <span className="font-medium">
              {format(new Date(attendance.checkedInAt), 'MMM dd, yyyy • h:mm a')}
            </span>
          </div>
        </div>
      </CardContent>

      {attendance.transactionHash && (
        <CardFooter>
          <Button 
            variant="outline" 
            className="w-full"
            onClick={viewOnExplorer}
            data-testid={`button-badge-explorer-${attendance.id}`}
          >
            <ExternalLink className="mr-2 h-4 w-4" />
            View on Polygon Scan
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
