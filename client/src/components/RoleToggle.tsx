import { useState } from 'react';
import { Users, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useWeb3 } from '@/contexts/Web3Context';
import { apiRequest } from '@/lib/queryClient';

interface RoleToggleProps {
  role: 'organizer' | 'attendee';
  onRoleChange: (role: 'organizer' | 'attendee') => void;
}

export function RoleToggle({ role, onRoleChange }: RoleToggleProps) {
  const { account } = useWeb3();
  const { toast } = useToast();
  const [pendingRole, setPendingRole] = useState<'organizer' | 'attendee' | null>(null);

  const handleRoleUpdate = async (nextRole: 'organizer' | 'attendee') => {
    if (nextRole === role) return;
    onRoleChange(nextRole);

    if (!account) return;
    setPendingRole(nextRole);
    try {
      await apiRequest('PATCH', '/api/users/profile', {
        walletAddress: account,
        role: nextRole,
      });
    } catch (error: any) {
      onRoleChange(role);
      toast({
        title: 'Unable to update role',
        description: error.message || 'Please try again',
        variant: 'destructive',
      });
    } finally {
      setPendingRole(null);
    }
  };

  const isUpdating = Boolean(pendingRole);

  return (
    <div className="flex items-center gap-2 rounded-md border p-1">
      <Button
        variant={role === 'attendee' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => handleRoleUpdate('attendee')}
        className="gap-2"
        disabled={isUpdating}
        data-testid="button-role-attendee"
      >
        <Users className="h-4 w-4" />
        {pendingRole === 'attendee' ? 'Switching...' : 'Attendee'}
      </Button>
      <Button
        variant={role === 'organizer' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => handleRoleUpdate('organizer')}
        className="gap-2"
        disabled={isUpdating}
        data-testid="button-role-organizer"
      >
        <Calendar className="h-4 w-4" />
        {pendingRole === 'organizer' ? 'Switching...' : 'Organizer'}
      </Button>
    </div>
  );
}
