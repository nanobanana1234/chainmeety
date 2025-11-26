import { z } from "zod";

const roleEnum = z.enum(["organizer", "attendee"]);
const eventTypeEnum = z.enum(["IRL", "Online", "Metaverse"]);
const currencyEnum = z.enum(["MATIC", "USDC"]);
const ticketStatusEnum = z.enum(["valid", "used", "transferred"]);

export const insertUserSchema = z.object({
  walletAddress: z.string().min(1),
  role: roleEnum.default("attendee"),
  name: z.string().optional(),
  email: z.string().optional(),
  bio: z.string().optional(),
  eventType: z.string().optional(),
});

export const userSchema = insertUserSchema.extend({
  id: z.string(),
  createdAt: z.string(),
});

export const insertEventSchema = z.object({
  organizerId: z.string().min(1),
  contractAddress: z.string().optional(),
  contractEventId: z.number().optional(),
  name: z.string().min(1),
  description: z.string().min(1),
  location: z.string().min(1),
  eventType: eventTypeEnum,
  startTime: z.string(),
  endTime: z.string(),
  bannerUrl: z.string().optional(),
  metadataUri: z.string().optional(),
  inviteCode: z.string().optional(),
  status: z.enum(["draft", "published", "cancelled", "completed"]).default("draft"),
});

export const eventSchema = insertEventSchema.extend({
  id: z.string(),
  inviteCode: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const insertTicketTypeSchema = z.object({
  eventId: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.string().min(1),
  currency: currencyEnum.default("MATIC"),
  maxSupply: z.number().int().nonnegative(),
  sold: z.number().int().nonnegative().default(0),
  contractTicketTypeId: z.number().int().optional(),
});

export const ticketTypeSchema = insertTicketTypeSchema.extend({
  id: z.string(),
});

export const insertTicketSchema = z.object({
  eventId: z.string().min(1),
  ticketTypeId: z.string().min(1),
  ownerId: z.string().min(1),
  tokenId: z.number().int().optional(),
  transactionHash: z.string().optional(),
  qrCode: z.string().optional(),
  status: ticketStatusEnum.default("valid"),
  purchasedAt: z.string().optional(),
});

export const ticketSchema = insertTicketSchema.extend({
  id: z.string(),
  purchasedAt: z.string(),
});

export const insertAttendanceSchema = z.object({
  eventId: z.string().min(1),
  userId: z.string().min(1),
  ticketId: z.string().optional(),
  sbtTokenId: z.number().int().optional(),
  transactionHash: z.string().optional(),
  checkedInAt: z.string().optional(),
  checkedInBy: z.string().optional(),
});

export const attendanceSchema = insertAttendanceSchema.extend({
  id: z.string(),
  checkedInAt: z.string(),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = z.infer<typeof userSchema>;

export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Event = z.infer<typeof eventSchema>;

export type InsertTicketType = z.infer<typeof insertTicketTypeSchema>;
export type TicketType = z.infer<typeof ticketTypeSchema>;

export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type Ticket = z.infer<typeof ticketSchema>;

export type InsertAttendance = z.infer<typeof insertAttendanceSchema>;
export type Attendance = z.infer<typeof attendanceSchema>;
