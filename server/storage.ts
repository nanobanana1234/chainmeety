import crypto from "node:crypto";
import {
  type User,
  type InsertUser,
  type Event,
  type InsertEvent,
  type TicketType,
  type InsertTicketType,
  type Ticket,
  type InsertTicket,
  type Attendance,
  type InsertAttendance,
  insertEventSchema,
  insertTicketTypeSchema,
  insertTicketSchema,
  insertAttendanceSchema,
  insertUserSchema,
} from "@shared/schema";
import { getDb } from "./db";

export interface IStorage {
  // Users
  getUserByWallet(walletAddress: string): Promise<User | undefined>;
  getUserById(id: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(walletAddress: string, user: Partial<InsertUser>): Promise<User>;

  // Events
  getAllEvents(): Promise<Event[]>;
  getEvent(id: string): Promise<Event | undefined>;
  getEventByContractId(contractEventId: number): Promise<Event | undefined>;
  getEventsByOrganizer(organizerId: string): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  updateEvent(id: string, event: Partial<InsertEvent>): Promise<Event>;

  // Ticket Types
  getTicketTypesByEvent(eventId: string): Promise<TicketType[]>;
  createTicketType(ticketType: InsertTicketType): Promise<TicketType>;
  updateTicketTypeSold(id: string, increment: number): Promise<void>;

  // Tickets
  getTicketsByUser(userId: string): Promise<Ticket[]>;
  getTicketsByEvent(eventId: string): Promise<Ticket[]>;
  getTicketById(id: string): Promise<Ticket | undefined>;
  createTicket(ticket: InsertTicket): Promise<Ticket>;
  updateTicketStatus(id: string, status: Ticket["status"]): Promise<Ticket>;
  
  // Attendance
  getAttendanceByUser(userId: string): Promise<Attendance[]>;
  getAttendanceByEvent(eventId: string): Promise<Attendance[]>;
  createAttendance(attendance: InsertAttendance): Promise<Attendance>;
  checkIfAttended(userId: string, eventId: string): Promise<boolean>;
}

type UserDoc = InsertUser & { _id: string; createdAt: string };
type EventDoc = InsertEvent & {
  _id: string;
  inviteCode: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};
type TicketTypeDoc = InsertTicketType & { _id: string; sold: number };
type TicketDoc = InsertTicket & { _id: string; purchasedAt: string };
type AttendanceDoc = InsertAttendance & { _id: string; checkedInAt: string };

const nowIso = () => new Date().toISOString();

function mapUser(doc: UserDoc): User {
  return {
    id: doc._id,
    walletAddress: doc.walletAddress,
    role: doc.role,
    name: doc.name,
    email: doc.email,
    bio: doc.bio,
    eventType: doc.eventType,
    createdAt: doc.createdAt,
  };
}

function mapEvent(doc: EventDoc): Event {
  return {
    id: doc._id,
    organizerId: doc.organizerId,
    contractAddress: doc.contractAddress,
    contractEventId: doc.contractEventId,
    name: doc.name,
    description: doc.description,
    location: doc.location,
    eventType: doc.eventType,
    startTime: doc.startTime,
    endTime: doc.endTime,
    bannerUrl: doc.bannerUrl,
    metadataUri: doc.metadataUri,
    inviteCode: doc.inviteCode,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapTicketType(doc: TicketTypeDoc): TicketType {
  return {
    id: doc._id,
    eventId: doc.eventId,
    name: doc.name,
    description: doc.description,
    price: doc.price,
    currency: doc.currency,
    maxSupply: doc.maxSupply,
    sold: doc.sold,
    contractTicketTypeId: doc.contractTicketTypeId,
  };
}

function mapTicket(doc: TicketDoc): Ticket {
  return {
    id: doc._id,
    eventId: doc.eventId,
    ticketTypeId: doc.ticketTypeId,
    ownerId: doc.ownerId,
    tokenId: doc.tokenId,
    transactionHash: doc.transactionHash,
    qrCode: doc.qrCode,
    status: doc.status ?? "valid",
    purchasedAt: doc.purchasedAt,
  };
}

function mapAttendance(doc: AttendanceDoc): Attendance {
  return {
    id: doc._id,
    eventId: doc.eventId,
    userId: doc.userId,
    ticketId: doc.ticketId,
    sbtTokenId: doc.sbtTokenId,
    transactionHash: doc.transactionHash,
    checkedInAt: doc.checkedInAt,
    checkedInBy: doc.checkedInBy,
  };
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUserByWallet(walletAddress: string): Promise<User | undefined> {
    const collection = (await getDb()).collection<UserDoc>("users");
    const doc = await collection.findOne({ walletAddress });
    return doc ? mapUser(doc) : undefined;
  }

  async getUserById(id: string): Promise<User | undefined> {
    const collection = (await getDb()).collection<UserDoc>("users");
    const doc = await collection.findOne({ _id: id });
    return doc ? mapUser(doc) : undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const parsed = insertUserSchema.parse(insertUser);
    const collection = (await getDb()).collection<UserDoc>("users");
    const doc: UserDoc = {
      _id: crypto.randomUUID(),
      createdAt: nowIso(),
      ...parsed,
    };
    await collection.insertOne(doc);
    return mapUser(doc);
  }

  async updateUser(walletAddress: string, updateData: Partial<InsertUser>): Promise<User> {
    const collection = (await getDb()).collection<UserDoc>("users");
    const result = await collection.findOneAndUpdate(
      { walletAddress },
      { $set: updateData },
      { returnDocument: "after" },
    );
    if (!result) throw new Error("User not found");
    return mapUser(result);
  }

  // Events
  async getAllEvents(): Promise<Event[]> {
    const collection = (await getDb()).collection<EventDoc>("events");
    const docs = await collection.find({ status: "published" }).sort({ createdAt: -1 }).toArray();
    return docs.map(mapEvent);
  }

  async getEvent(id: string): Promise<Event | undefined> {
    const collection = (await getDb()).collection<EventDoc>("events");
    const doc = await collection.findOne({ _id: id });
    return doc ? mapEvent(doc) : undefined;
  }

  async getEventByContractId(contractEventId: number): Promise<Event | undefined> {
    const collection = (await getDb()).collection<EventDoc>("events");
    const doc = await collection.findOne({ contractEventId });
    return doc ? mapEvent(doc) : undefined;
  }

  async getEventsByOrganizer(organizerId: string): Promise<Event[]> {
    const collection = (await getDb()).collection<EventDoc>("events");
    const docs = await collection.find({ organizerId }).sort({ createdAt: -1 }).toArray();
    return docs.map(mapEvent);
  }

  async createEvent(insertEvent: InsertEvent): Promise<Event> {
    const parsed = insertEventSchema.parse(insertEvent);
    const collection = (await getDb()).collection<EventDoc>("events");
    const timestamp = nowIso();
    const doc: EventDoc = {
      _id: crypto.randomUUID(),
      ...parsed,
      inviteCode: parsed.inviteCode ?? crypto.randomBytes(16).toString("hex"),
      status: parsed.status ?? "published",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await collection.insertOne(doc);
    return mapEvent(doc);
  }

  async updateEvent(id: string, updateData: Partial<InsertEvent>): Promise<Event> {
    const collection = (await getDb()).collection<EventDoc>("events");
    const result = await collection.findOneAndUpdate(
      { _id: id },
      { $set: { ...updateData, updatedAt: nowIso() } },
      { returnDocument: "after" },
    );
    if (!result) throw new Error("Event not found");
    return mapEvent(result);
  }

  // Ticket Types
  async getTicketTypesByEvent(eventId: string): Promise<TicketType[]> {
    const collection = (await getDb()).collection<TicketTypeDoc>("ticketTypes");
    const docs = await collection.find({ eventId }).toArray();
    return docs.map(mapTicketType);
  }

  async createTicketType(insertTicketType: InsertTicketType): Promise<TicketType> {
    const parsed = insertTicketTypeSchema.parse(insertTicketType);
    const collection = (await getDb()).collection<TicketTypeDoc>("ticketTypes");
    const doc: TicketTypeDoc = {
      _id: crypto.randomUUID(),
      ...parsed,
    };
    await collection.insertOne(doc);
    return mapTicketType(doc);
  }

  async updateTicketTypeSold(id: string, increment: number): Promise<void> {
    const collection = (await getDb()).collection<TicketTypeDoc>("ticketTypes");
    await collection.updateOne({ _id: id }, { $inc: { sold: increment } });
  }

  // Tickets
  async getTicketsByUser(userId: string): Promise<Ticket[]> {
    const collection = (await getDb()).collection<TicketDoc>("tickets");
    const docs = await collection.find({ ownerId: userId }).sort({ purchasedAt: -1 }).toArray();
    return docs.map(mapTicket);
  }

  async getTicketsByEvent(eventId: string): Promise<Ticket[]> {
    const collection = (await getDb()).collection<TicketDoc>("tickets");
    const docs = await collection.find({ eventId }).sort({ purchasedAt: -1 }).toArray();
    return docs.map(mapTicket);
  }

  async getTicketById(id: string): Promise<Ticket | undefined> {
    const collection = (await getDb()).collection<TicketDoc>("tickets");
    const doc = await collection.findOne({ _id: id });
    return doc ? mapTicket(doc) : undefined;
  }

  async createTicket(insertTicket: InsertTicket): Promise<Ticket> {
    const parsed = insertTicketSchema.parse(insertTicket);
    const collection = (await getDb()).collection<TicketDoc>("tickets");
    const doc: TicketDoc = {
      _id: crypto.randomUUID(),
      purchasedAt: parsed.purchasedAt ?? nowIso(),
      ...parsed,
    };
    await collection.insertOne(doc);
    return mapTicket(doc);
  }

  async updateTicketStatus(id: string, status: Ticket["status"]): Promise<Ticket> {
    const collection = (await getDb()).collection<TicketDoc>("tickets");
    const result = await collection.findOneAndUpdate(
      { _id: id },
      { $set: { status } },
      { returnDocument: "after" },
    );
    if (!result) throw new Error("Ticket not found");
    return mapTicket(result);
  }

  // Attendance
  async getAttendanceByUser(userId: string): Promise<Attendance[]> {
    const collection = (await getDb()).collection<AttendanceDoc>("attendance");
    const docs = await collection.find({ userId }).sort({ checkedInAt: -1 }).toArray();
    return docs.map(mapAttendance);
  }

  async getAttendanceByEvent(eventId: string): Promise<Attendance[]> {
    const collection = (await getDb()).collection<AttendanceDoc>("attendance");
    const docs = await collection.find({ eventId }).sort({ checkedInAt: -1 }).toArray();
    return docs.map(mapAttendance);
  }

  async createAttendance(insertAttendance: InsertAttendance): Promise<Attendance> {
    const parsed = insertAttendanceSchema.parse(insertAttendance);
    const collection = (await getDb()).collection<AttendanceDoc>("attendance");
    const doc: AttendanceDoc = {
      _id: crypto.randomUUID(),
      checkedInAt: parsed.checkedInAt ?? nowIso(),
      ...parsed,
    };
    await collection.insertOne(doc);
    return mapAttendance(doc);
  }

  async checkIfAttended(userId: string, eventId: string): Promise<boolean> {
    const collection = (await getDb()).collection<AttendanceDoc>("attendance");
    const count = await collection.countDocuments({ userId, eventId });
    return count > 0;
  }
}

export const storage = new DatabaseStorage();
