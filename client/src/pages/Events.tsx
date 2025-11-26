import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EventCard } from '@/components/EventCard';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, SlidersHorizontal, Calendar } from 'lucide-react';
import { Event } from '@shared/schema';

export default function Events() {
  const [searchQuery, setSearchQuery] = useState('');
  const [eventType, setEventType] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('date');

  const { data: events, isLoading } = useQuery<(Event & { ticketTypes?: any[] })[]>({
    queryKey: ['/api/events'],
  });

  const filteredEvents = events?.filter((event) => {
    const matchesSearch = event.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = eventType === 'all' || event.eventType === eventType;
    const isPublished = event.status === 'published';
    return matchesSearch && matchesType && isPublished;
  }) || [];

  const sortedEvents = [...filteredEvents].sort((a, b) => {
    if (sortBy === 'date') {
      return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
    } else if (sortBy === 'name') {
      return a.name.localeCompare(b.name);
    }
    return 0;
  });

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-4">Discover Events</h1>
        <p className="text-lg text-muted-foreground">
          Find blockchain-verified events and purchase NFT tickets
        </p>
      </div>

      {/* Filters */}
      <div className="mb-8 flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search events..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-events"
          />
        </div>

        <Select value={eventType} onValueChange={setEventType}>
          <SelectTrigger className="w-full md:w-48" data-testid="select-event-type">
            <SlidersHorizontal className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Event Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="IRL">In-Person (IRL)</SelectItem>
            <SelectItem value="Online">Online</SelectItem>
            <SelectItem value="Metaverse">Metaverse</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-full md:w-48" data-testid="select-sort-by">
            <Calendar className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Sort By" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Date</SelectItem>
            <SelectItem value="name">Name</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Events Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="space-y-4">
              <Skeleton className="aspect-[16/9] w-full" />
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : sortedEvents.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedEvents.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Calendar className="h-16 w-16 text-muted-foreground/50 mb-4" />
          <h3 className="text-2xl font-semibold mb-2">No Events Found</h3>
          <p className="text-muted-foreground max-w-md">
            {searchQuery || eventType !== 'all'
              ? "Try adjusting your search or filters to find more events."
              : "No events are currently available. Check back soon!"}
          </p>
        </div>
      )}
    </div>
  );
}
