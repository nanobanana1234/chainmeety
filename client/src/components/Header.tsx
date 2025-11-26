import { Link, useLocation } from 'wouter';
import { WalletButton } from './WalletButton';
import { ThemeToggle } from './ThemeToggle';
import { RoleToggle } from './RoleToggle';
import { Zap } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useWeb3 } from '@/contexts/Web3Context';

export function Header() {
  const [location] = useLocation();
  const { isConnected } = useWeb3();
  const [userRole, setUserRole] = useState<'organizer' | 'attendee'>('attendee');

  // Update user role in localStorage
  useEffect(() => {
    const stored = localStorage.getItem('userRole') as 'organizer' | 'attendee' | null;
    if (stored) {
      setUserRole(stored);
    }
  }, []);

  const handleRoleChange = (role: 'organizer' | 'attendee') => {
    setUserRole(role);
    localStorage.setItem('userRole', role);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 hover-elevate rounded-md px-3 py-2 -ml-3" data-testid="link-home">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
            <Zap className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold">ChainMeet</span>
        </Link>

        <nav className="hidden md:flex items-center gap-6 flex-1 justify-center">
          <Link
            href="/events"
            className={`text-sm font-medium transition-colors hover:text-primary ${
              location === '/events' ? 'text-primary' : 'text-muted-foreground'
            }`}
            data-testid="link-events"
          >
            Discover Events
          </Link>
          {isConnected && userRole === 'organizer' && (
            <>
              <Link
                href="/create-event"
                className={`text-sm font-medium transition-colors hover:text-primary ${
                  location === '/create-event' ? 'text-primary' : 'text-muted-foreground'
                }`}
                data-testid="link-create-event"
              >
                Create Event
              </Link>
              <Link
                href="/my-events"
                className={`text-sm font-medium transition-colors hover:text-primary ${
                  location === '/my-events' ? 'text-primary' : 'text-muted-foreground'
                }`}
                data-testid="link-my-events"
              >
                My Events
              </Link>
            </>
          )}
          {isConnected && userRole === 'attendee' && (
            <>
              <Link
                href="/my-tickets"
                className={`text-sm font-medium transition-colors hover:text-primary ${
                  location === '/my-tickets' ? 'text-primary' : 'text-muted-foreground'
                }`}
                data-testid="link-my-tickets"
              >
                My Tickets
              </Link>
              <Link
                href="/my-badges"
                className={`text-sm font-medium transition-colors hover:text-primary ${
                  location === '/my-badges' ? 'text-primary' : 'text-muted-foreground'
                }`}
                data-testid="link-my-badges"
              >
                My Badges
              </Link>
            </>
          )}
        </nav>

        <div className="flex items-center gap-3">
          {isConnected && (
            <RoleToggle role={userRole} onRoleChange={handleRoleChange} />
          )}
          <ThemeToggle />
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
