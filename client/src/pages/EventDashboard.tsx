import { useParams, useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { StatsCard } from '@/components/StatsCard';
import { useToast } from '@/hooks/use-toast';
import { Event, Ticket, Attendance } from '@shared/schema';
import { Ticket as TicketIcon, Users, DollarSign, CheckCircle2, Calendar, ArrowLeft, Link as LinkIcon, Copy } from 'lucide-react';
import { format } from 'date-fns';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useWeb3 } from '@/contexts/Web3Context';
import { getEventFactoryContract, extractAttendanceBadgeId } from '@/lib/contracts';

export default function EventDashboard() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { signer, isConnected } = useWeb3();

  const { data: event, isLoading } = useQuery<Event & {
    ticketTypes?: Array<{ id: string; name: string; sold: number; maxSupply: number; price: string; currency: 'MATIC' | 'USDC'; contractTicketTypeId?: number }>;
    tickets?: (Ticket & { owner?: { walletAddress: string }; ticketType?: { name: string } })[];
    attendance?: (Attendance & { user?: { walletAddress: string } })[];
  }>({
    queryKey: ['/api/events', id, 'dashboard'],
  });

  const { data: invite } = useQuery<{ inviteCode: string; inviteUrl: string; qrCode: string }>({
    queryKey: ['/api/events', id, 'invite'],
    enabled: Boolean(id),
  });

  const { data: insights } = useQuery<{
    sold: number;
    totalCapacity: number;
    attendanceRate: number;
    recommendations: string[];
  }>({
    queryKey: ['/api/events', id, 'insights'],
    enabled: Boolean(id),
  });

  const checkInMutation = useMutation({
    mutationFn: async (ticket: { id: string; owner?: { walletAddress: string } }) => {
      if (!signer || !isConnected || !event) {
        throw new Error('Connect as the organizer to check in attendees');
      }
      if (!ticket.owner?.walletAddress) {
        throw new Error('Missing attendee wallet address');
      }
      const factory = getEventFactoryContract(signer);
      const tx = await factory.markAttendance(event.contractEventId, ticket.owner.walletAddress);
      const receipt = await tx.wait();
      const badgeId = extractAttendanceBadgeId(receipt);
      if (badgeId === null) {
        throw new Error('Unable to read badge id from contract logs');
      }
      await apiRequest('POST', '/api/attendance/check-in', {
        ticketId: ticket.id,
        sbtTokenId: badgeId,
        txHash: receipt?.hash,
      });
    },
    onSuccess: () => {
      toast({
        title: "Check-in Successful",
        description: "Attendee has been checked in and SBT badge minted.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/events', id, 'dashboard'] });
    },
    onError: (error: any) => {
      toast({
        title: "Check-in Failed",
        description: error.message || "Failed to check-in attendee",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Skeleton className="h-8 w-48 mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-4xl font-bold mb-4">Event Not Found</h1>
        <Button onClick={() => setLocation('/my-events')}>Back to My Events</Button>
      </div>
    );
  }

  const totalSold = event.ticketTypes?.reduce((sum, t) => sum + (t.sold ?? 0), 0) || 0;
  const totalSupply = event.ticketTypes?.reduce((sum, t) => sum + t.maxSupply, 0) || 0;
  const revenueByCurrency = event.ticketTypes?.reduce<Record<string, number>>((acc, t) => {
    acc[t.currency] = (acc[t.currency] || 0) + (t.sold ?? 0) * parseFloat(t.price);
    return acc;
  }, {}) || {};
  const revenueDisplay = Object.keys(revenueByCurrency).length
    ? Object.entries(revenueByCurrency)
        .map(([currency, amount]) => `${amount.toFixed(2)} ${currency}`)
        .join(' • ')
    : '0';
  const checkInCount = event.attendance?.length || 0;
  const checkInRate = totalSold > 0 ? Math.round((checkInCount / totalSold) * 100) : 0;

  // Mock sales data for chart
  const salesData = Array.from({ length: 7 }, (_, i) => ({
    date: format(new Date(Date.now() - (6 - i) * 24 * 60 * 60 * 1000), 'MMM dd'),
    sales: Math.floor(Math.random() * (totalSold / 7)) + 1,
  }));

  const attendeeList = event.tickets?.map(ticket => ({
    id: ticket.id,
    walletAddress: ticket.owner?.walletAddress || '',
    ticketType: ticket.ticketType?.name || 'General',
    checkedIn: event.attendance?.some(a => a.ticketId === ticket.id) || false,
    purchasedAt: ticket.purchasedAt,
  })) || [];

  return (
    <div className="container mx-auto px-4 py-8">
      <Button 
        variant="ghost" 
        onClick={() => setLocation('/my-events')} 
        className="mb-4"
        data-testid="button-back-to-events"
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to My Events
      </Button>

      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2">{event.name}</h1>
        <div className="flex items-center gap-3 text-muted-foreground">
          <div className="flex items-center gap-1">
            <Calendar className="h-4 w-4" />
            <span>{format(new Date(event.startTime), 'MMM dd, yyyy')}</span>
          </div>
          <Badge variant={event.status === 'published' ? 'default' : 'secondary'}>
            {event.status}
          </Badge>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatsCard
          title="Tickets Sold"
          value={`${totalSold}/${totalSupply}`}
          subtitle={`${Math.round((totalSold / totalSupply) * 100)}% sold`}
          icon={TicketIcon}
        />
        <StatsCard
          title="Revenue"
          value={revenueDisplay}
          subtitle="Total earnings"
          icon={DollarSign}
        />
        <StatsCard
          title="Attendees"
          value={checkInCount}
          subtitle={`${checkInRate}% check-in rate`}
          icon={Users}
        />
        <StatsCard
          title="Badges Minted"
          value={checkInCount}
          subtitle="SBT attendance badges"
          icon={CheckCircle2}
        />
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="attendees" data-testid="tab-attendees">Attendees</TabsTrigger>
          <TabsTrigger value="check-in" data-testid="tab-checkin">Check-In</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Ticket Sales Trend</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={salesData}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="date" className="text-xs" />
                  <YAxis className="text-xs" />
                  <Tooltip />
                  <Area 
                    type="monotone" 
                    dataKey="sales" 
                    stroke="hsl(var(--primary))" 
                    fillOpacity={1} 
                    fill="url(#colorSales)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Ticket Types</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {event.ticketTypes?.map((tt) => (
                    <div key={tt.id} className="flex justify-between items-center p-3 rounded-md bg-muted/50">
                      <div>
                        <p className="font-medium">{tt.name}</p>
                        <p className="text-sm text-muted-foreground">
                          <span className="font-mono">{parseFloat(tt.price).toFixed(4)}</span> MATIC
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{tt.sold ?? 0}/{tt.maxSupply}</p>
                        <p className="text-xs text-muted-foreground">
                          {Math.round(((tt.sold ?? 0) / tt.maxSupply) * 100)}% sold
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            {invite && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <LinkIcon className="h-4 w-4" />
                    Shareable Invite
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <img src={invite.qrCode} alt="Invite QR" className="h-32 w-32" />
                  <div className="rounded-md border p-3">
                    <p className="text-sm font-mono break-all">{invite.inviteUrl}</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 gap-2"
                      onClick={() => {
                        navigator.clipboard.writeText(invite.inviteUrl);
                        toast({ title: 'Invite link copied' });
                      }}
                    >
                      <Copy className="h-4 w-4" />
                      Copy link
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
            {insights && (
              <Card>
                <CardHeader>
                  <CardTitle>AI Insights</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {insights.sold}/{insights.totalCapacity} tickets sold • {insights.attendanceRate}% check-in projection
                  </p>
                  <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground">
                    {insights.recommendations.map((rec, idx) => (
                      <li key={idx}>{rec}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="attendees">
          <Card>
            <CardHeader>
              <CardTitle>All Ticket Holders</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Wallet Address</TableHead>
                    <TableHead>Ticket Type</TableHead>
                    <TableHead>Purchased</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendeeList.length > 0 ? attendeeList.map((attendee) => (
                    <TableRow key={attendee.id}>
                      <TableCell className="font-mono text-sm">
                        {attendee.walletAddress.substring(0, 10)}...{attendee.walletAddress.substring(attendee.walletAddress.length - 8)}
                      </TableCell>
                      <TableCell>{attendee.ticketType}</TableCell>
                      <TableCell>{format(new Date(attendee.purchasedAt), 'MMM dd, yyyy')}</TableCell>
                      <TableCell>
                        {attendee.checkedIn ? (
                          <Badge variant="default" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Checked In
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Not Checked In</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  )) : (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                        No ticket holders yet
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="check-in">
          <Card>
            <CardHeader>
              <CardTitle>Check-In Attendees</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Wallet Address</TableHead>
                    <TableHead>Ticket Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendeeList.length > 0 ? attendeeList.map((attendee) => (
                    <TableRow key={attendee.id}>
                      <TableCell className="font-mono text-sm">
                        {attendee.walletAddress.substring(0, 10)}...{attendee.walletAddress.substring(attendee.walletAddress.length - 8)}
                      </TableCell>
                      <TableCell>{attendee.ticketType}</TableCell>
                      <TableCell>
                        {attendee.checkedIn ? (
                          <Badge variant="default" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Checked In
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Pending</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {!attendee.checkedIn && (
                          <Button
                            size="sm"
                            onClick={() => checkInMutation.mutate(attendee)}
                            disabled={checkInMutation.isPending}
                            data-testid={`button-checkin-${attendee.id}`}
                          >
                            {checkInMutation.isPending ? 'Processing...' : 'Check In'}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )) : (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                        No attendees to check in
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
