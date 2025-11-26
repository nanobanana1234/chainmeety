import { useState } from 'react';
import { useLocation } from 'wouter';
import { useMutation } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useWeb3 } from '@/contexts/Web3Context';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Plus, Trash2, Calendar } from 'lucide-react';
import { ethers } from 'ethers';
import { getEventFactoryContract, extractEventIdFromReceipt } from '@/lib/contracts';
import { TOKEN_DECIMALS, PAYMENT_TOKENS } from '@/config/tokens';

const eventSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  location: z.string().min(3, 'Location is required'),
  eventType: z.enum(['IRL', 'Online', 'Metaverse']),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().min(1, 'End time is required'),
  bannerUrl: z.string().url().optional().or(z.literal('')),
  ticketTypes: z.array(z.object({
    name: z.string().min(1, 'Ticket name is required'),
    description: z.string().optional(),
    price: z.string().min(1, 'Price is required'),
    currency: z.enum(['MATIC', 'USDC']),
    maxSupply: z.string().min(1, 'Max supply is required'),
  })).min(1, 'At least one ticket type is required'),
});

type EventFormData = z.infer<typeof eventSchema>;

export default function CreateEvent() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { isConnected, account, signer } = useWeb3();
  const [step, setStep] = useState(1);
  const [publishStep, setPublishStep] = useState<'idle' | 'pinning' | 'deploying' | 'syncing'>('idle');

  const defaultStart = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);
  const defaultEnd = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString().slice(0, 16);

  const form = useForm<EventFormData>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      name: '',
      description: '',
      location: '',
      eventType: 'IRL',
      startTime: defaultStart,
      endTime: defaultEnd,
      bannerUrl: '',
      ticketTypes: [
        { name: 'General', description: '', price: '0.001', currency: 'MATIC', maxSupply: '100' },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'ticketTypes',
  });

  const createEventMutation = useMutation({
    mutationFn: async (data: EventFormData) => {
      if (!signer || !account) {
        throw new Error('Connect your wallet to publish');
      }

      const nowSec = Math.floor(Date.now() / 1000);
      const startSec = Math.floor(new Date(data.startTime).getTime() / 1000);
      const endSec = Math.floor(new Date(data.endTime).getTime() / 1000);
      if (startSec < nowSec + 60) {
        throw new Error('Start time must be at least 1 minute in the future');
      }
      if (endSec <= startSec) {
        throw new Error('End time must be after start time');
      }

      setPublishStep('pinning');
      const metadataRes = await apiRequest('POST', '/api/ipfs/pin', {
        name: data.name,
        description: data.description,
        location: data.location,
        eventType: data.eventType,
        startTime: data.startTime,
        endTime: data.endTime,
        bannerUrl: data.bannerUrl,
        ticketTypes: data.ticketTypes,
      });
      const metadataJson = await metadataRes.json();
      const metadataUri = metadataJson.uri;

      setPublishStep('deploying');
      const factory = getEventFactoryContract(signer);
      const tierInputs = data.ticketTypes.map((tt) => {
        const tokenAddress = PAYMENT_TOKENS[tt.currency];
        if (tt.currency === 'USDC' && (!tokenAddress || tokenAddress === ethers.ZeroAddress)) {
          throw new Error('Set VITE_USDC_ADDRESS in your env file before using USDC pricing.');
        }
        const decimals = TOKEN_DECIMALS[tt.currency];
        return {
          name: tt.name,
          price: ethers.parseUnits(tt.price, decimals),
          maxSupply: BigInt(parseInt(tt.maxSupply, 10)),
          paymentToken: tokenAddress,
        };
      });

      const tx = await factory.createEvent(
        {
          metadataURI: metadataUri,
          startTime: BigInt(startSec),
          endTime: BigInt(endSec),
        },
        tierInputs,
      );
      const receipt = await tx.wait();
      const chainEventId = extractEventIdFromReceipt(receipt);
      if (chainEventId === null) {
        throw new Error('Unable to read event id from transaction receipt');
      }

      setPublishStep('syncing');
      const response = await apiRequest('POST', '/api/events', {
        walletAddress: account,
        chainEventId,
        metadataUri,
        txHash: receipt?.hash,
        name: data.name,
        description: data.description,
        location: data.location,
        eventType: data.eventType,
        startTime: data.startTime,
        endTime: data.endTime,
        bannerUrl: data.bannerUrl,
        ticketTypes: data.ticketTypes.map((tt, index) => ({
          ...tt,
          price: tt.price,
          maxSupply: parseInt(tt.maxSupply, 10),
          contractTicketTypeId: index,
        })),
      });

      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: "Event Created!",
        description: "Your event is live on Polygon.",
      });
      setPublishStep('idle');
      queryClient.invalidateQueries({ queryKey: ['/api/events'] });
      setLocation('/my-events');
    },
    onError: (error: any) => {
      setPublishStep('idle');
      toast({
        title: "Creation Failed",
        description:
          (typeof error?.message === 'string' && error.message.includes('Start time in past'))
            ? 'Start time must be in the future'
            : (error.message || 'Failed to create event'),
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: EventFormData) => {
    if (!isConnected || !signer) {
      toast({
        title: "Wallet Not Connected",
        description: "Please connect your wallet to create an event",
        variant: "destructive",
      });
      return;
    }
    createEventMutation.mutate(data);
  };

  if (!isConnected) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <Calendar className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
        <h1 className="text-4xl font-bold mb-4">Connect Wallet Required</h1>
        <p className="text-lg text-muted-foreground mb-8">
          Please connect your wallet to create an event
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-4">Create New Event</h1>
        <p className="text-lg text-muted-foreground">
          Launch your blockchain-verified event on Polygon
        </p>
      </div>

      <div className="mb-8">
        <div className="flex items-center gap-2">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`flex h-8 w-8 items-center justify-center rounded-full ${
                step >= s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}>
                {s}
              </div>
              {s < 3 && <div className={`h-px w-12 ${step > s ? 'bg-primary' : 'bg-muted'}`} />}
            </div>
          ))}
        </div>
        <div className="mt-2 text-sm text-muted-foreground">
          {step === 1 && 'Basic Information'}
          {step === 2 && 'Ticket Configuration'}
          {step === 3 && 'Review & Publish'}
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {step === 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Event Details</CardTitle>
                <CardDescription>
                  Provide basic information about your event
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Event Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="Summer Music Festival 2024" {...field} data-testid="input-event-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description *</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Describe your event, what attendees can expect, schedule, etc."
                          className="min-h-32"
                          {...field}
                          data-testid="input-event-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="eventType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Event Type *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-event-type">
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="IRL">In-Person (IRL)</SelectItem>
                            <SelectItem value="Online">Online</SelectItem>
                            <SelectItem value="Metaverse">Metaverse</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Location/URL *</FormLabel>
                        <FormControl>
                          <Input placeholder="123 Main St or https://..." {...field} data-testid="input-location" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="startTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Time *</FormLabel>
                        <FormControl>
                          <Input type="datetime-local" {...field} data-testid="input-start-time" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="endTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>End Time *</FormLabel>
                        <FormControl>
                          <Input type="datetime-local" {...field} data-testid="input-end-time" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="bannerUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Banner Image URL (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="https://..." {...field} data-testid="input-banner-url" />
                      </FormControl>
                      <FormDescription>
                        16:9 aspect ratio recommended
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
              <CardFooter>
                <Button type="button" onClick={() => setStep(2)} className="ml-auto" data-testid="button-next-step-1">
                  Next Step
                </Button>
              </CardFooter>
            </Card>
          )}

          {step === 2 && (
            <Card>
              <CardHeader>
                <CardTitle>Ticket Types</CardTitle>
                <CardDescription>
                  Configure different ticket tiers with pricing and supply
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {fields.map((field, index) => (
                  <div key={field.id} className="rounded-lg border p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold">Ticket Type {index + 1}</h4>
                      {fields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => remove(index)}
                          data-testid={`button-remove-ticket-${index}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name={`ticketTypes.${index}.name`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Name *</FormLabel>
                            <FormControl>
                              <Input placeholder="General, VIP, etc." {...field} data-testid={`input-ticket-name-${index}`} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name={`ticketTypes.${index}.maxSupply`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Max Supply *</FormLabel>
                            <FormControl>
                              <Input type="number" placeholder="100" {...field} data-testid={`input-max-supply-${index}`} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name={`ticketTypes.${index}.description`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Description</FormLabel>
                          <FormControl>
                            <Input placeholder="Optional description" {...field} data-testid={`input-ticket-desc-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name={`ticketTypes.${index}.price`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Price *</FormLabel>
                            <FormControl>
                              <Input placeholder="0.001" {...field} data-testid={`input-ticket-price-${index}`} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name={`ticketTypes.${index}.currency`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Currency *</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid={`select-currency-${index}`}>
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="MATIC">MATIC</SelectItem>
                                <SelectItem value="USDC">USDC</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                ))}

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => append({ name: '', description: '', price: '0.001', currency: 'MATIC', maxSupply: '50' })}
                  className="w-full"
                  data-testid="button-add-ticket-type"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Ticket Type
                </Button>
              </CardContent>
              <CardFooter className="flex justify-between">
                <Button type="button" variant="outline" onClick={() => setStep(1)} data-testid="button-back-step-2">
                  Back
                </Button>
                <Button type="button" onClick={() => setStep(3)} data-testid="button-next-step-2">
                  Next Step
                </Button>
              </CardFooter>
            </Card>
          )}

          {step === 3 && (
            <Card>
              <CardHeader>
                <CardTitle>Review & Publish</CardTitle>
                <CardDescription>
                  Review your event details before publishing on the blockchain
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="font-semibold mb-2">Event Information</h4>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Name:</dt>
                      <dd className="font-medium">{form.watch('name')}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Type:</dt>
                      <dd className="font-medium">{form.watch('eventType')}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Location:</dt>
                      <dd className="font-medium">{form.watch('location')}</dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Ticket Types</h4>
                  <div className="space-y-2">
                    {form.watch('ticketTypes').map((tt, index) => (
                      <div key={index} className="flex justify-between items-center p-3 rounded-md bg-muted/50">
                        <span className="font-medium">{tt.name}</span>
                        <span className="text-sm">
                          <span className="font-mono">{tt.price}</span> {tt.currency} • {tt.maxSupply} available
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-primary/10 p-4 border border-primary/20">
                  <p className="text-sm text-muted-foreground">
                    By publishing, you agree to deploy this event on the Polygon blockchain.
                    This will create NFT tickets that attendees can purchase.
                  </p>
                </div>
              </CardContent>
              <CardFooter className="flex justify-between">
                <Button type="button" variant="outline" onClick={() => setStep(2)} data-testid="button-back-step-3">
                  Back
                </Button>
                <Button 
                  type="submit" 
                  disabled={createEventMutation.isPending}
                  data-testid="button-publish-event"
                >
                  {createEventMutation.isPending
                    ? publishStep === 'pinning'
                      ? 'Uploading metadata...'
                      : publishStep === 'deploying'
                        ? 'Signing transaction...'
                        : 'Syncing dashboard...'
                    : 'Publish Event'}
                </Button>
              </CardFooter>
            </Card>
          )}
        </form>
      </Form>
    </div>
  );
}
