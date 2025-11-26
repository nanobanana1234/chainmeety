import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Ticket, 
  Shield, 
  Award, 
  TrendingUp, 
  Zap,
  Calendar,
  Users,
  CheckCircle2,
  Link2,
  Brain
} from 'lucide-react';
import { useWeb3 } from '@/contexts/Web3Context';
import { SiPolygon } from 'react-icons/si';

export default function Home() {
  const [, setLocation] = useLocation();
  const { isConnected, connectWallet } = useWeb3();

  const features = [
    {
      icon: Ticket,
      title: 'NFT Tickets',
      description: 'Mint unique, verifiable NFT tickets on Polygon blockchain for each event attendee.',
    },
    {
      icon: Shield,
      title: 'Blockchain Verified',
      description: 'Every ticket and attendance badge is cryptographically secured and tamper-proof.',
    },
    {
      icon: Award,
      title: 'SBT Badges',
      description: 'Earn non-transferable Soul Bound Token badges for attending events.',
    },
    {
      icon: TrendingUp,
      title: 'Analytics Dashboard',
      description: 'Get AI-powered insights on ticket sales, attendance rates, and revenue trends.',
    },
    {
      icon: Link2,
      title: 'Invite Links & QR',
      description: 'Auto-generate deep links and QR codes organizers can share instantly.',
    },
    {
      icon: Brain,
      title: 'Predictive Insights',
      description: 'AI recommendations help optimize pricing, rewards, and loyalty drops.',
    },
  ];

  const steps = [
    {
      icon: Users,
      title: 'Connect Wallet',
      description: 'Link your MetaMask wallet to get started with ChainMeet',
    },
    {
      icon: Calendar,
      title: 'Create or Discover',
      description: 'Organizers create events, attendees discover and buy tickets',
    },
    {
      icon: CheckCircle2,
      title: 'Verify Attendance',
      description: 'Check-in at events to receive attendance SBT badges',
    },
  ];

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-primary/5 py-24 md:py-32">
        <div className="container mx-auto px-4">
          <div className="flex flex-col items-center text-center gap-8 max-w-4xl mx-auto">
            <Badge variant="secondary" className="gap-2 px-4 py-2">
              <SiPolygon className="h-4 w-4" />
              Powered by Polygon
            </Badge>
            
            <h1 className="text-5xl md:text-6xl font-bold tracking-tight">
              Blockchain-Verified
              <span className="block text-primary mt-2">Event Tickets</span>
            </h1>
            
            <p className="text-xl text-muted-foreground max-w-2xl">
              Create events, sell NFT tickets, and verify attendance with blockchain technology.
              The decentralized future of event management.
            </p>

            <div className="flex flex-wrap gap-4 justify-center">
              {isConnected ? (
                <>
                  <Button 
                    size="lg" 
                    onClick={() => setLocation('/create-event')}
                    className="gap-2"
                    data-testid="button-create-event-hero"
                  >
                    <Zap className="h-5 w-5" />
                    Create Event
                  </Button>
                  <Button 
                    size="lg" 
                    variant="outline"
                    onClick={() => setLocation('/events')}
                    data-testid="button-discover-events-hero"
                  >
                    Discover Events
                  </Button>
                </>
              ) : (
                <>
                  <Button 
                    size="lg" 
                    onClick={connectWallet}
                    className="gap-2"
                    data-testid="button-connect-hero"
                  >
                    Connect Wallet
                  </Button>
                  <Button 
                    size="lg" 
                    variant="outline"
                    onClick={() => setLocation('/events')}
                    data-testid="button-browse-events-hero"
                  >
                    Browse Events
                  </Button>
                </>
              )}
            </div>

            <div className="flex flex-wrap gap-8 justify-center mt-8 text-center">
              <div>
                <div className="text-4xl font-bold text-primary">1,000+</div>
                <div className="text-sm text-muted-foreground mt-1">Events Created</div>
              </div>
              <div>
                <div className="text-4xl font-bold text-primary">50K+</div>
                <div className="text-sm text-muted-foreground mt-1">Tickets Sold</div>
              </div>
              <div>
                <div className="text-4xl font-bold text-primary">25K+</div>
                <div className="text-sm text-muted-foreground mt-1">Badges Minted</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">Why ChainMeet?</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Built on Polygon for fast, low-cost transactions with enterprise-grade security
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <Card key={index} className="hover-elevate">
                <CardContent className="pt-6">
                  <div className="flex flex-col gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary/10">
                      <feature.icon className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                      <p className="text-sm text-muted-foreground">{feature.description}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-24 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">How It Works</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Get started with ChainMeet in three simple steps
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {steps.map((step, index) => (
              <div key={index} className="flex flex-col items-center text-center gap-4">
                <div className="relative">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-white text-2xl font-bold">
                    {index + 1}
                  </div>
                  <div className="absolute -top-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary/20">
                    <step.icon className="h-4 w-4 text-primary" />
                  </div>
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2">{step.title}</h3>
                  <p className="text-sm text-muted-foreground">{step.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="text-center mt-16">
            <Button 
              size="lg"
              onClick={() => isConnected ? setLocation('/events') : connectWallet()}
              data-testid="button-get-started"
            >
              {isConnected ? 'Explore Events' : 'Get Started'}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
