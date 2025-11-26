import express, { type Express, type Request } from "express";
import { createServer, type Server } from "http";
import path from "node:path";
import QRCode from "qrcode";
import { nanoid } from "nanoid";

import {
  insertAttendanceSchema,
  insertEventSchema,
  insertTicketSchema,
  insertTicketTypeSchema,
} from "@shared/schema";
import { storage } from "./storage";
import { pinJSONToIPFS } from "./services/ipfs";
import { blockchain } from "./blockchain";

const EVENT_FACTORY_ADDRESS = process.env.EVENT_FACTORY_ADDRESS;

async function getOrCreateUser(walletAddress: string, role: "organizer" | "attendee" = "attendee") {
  let user = await storage.getUserByWallet(walletAddress);
  if (!user) {
    user = await storage.createUser({ walletAddress, role });
  }
  return user;
}

function buildInviteUrl(req: Request, eventId: string, inviteCode: string) {
  const protocol = req.protocol;
  const host = req.get("host");
  return `${protocol}://${host}/events/${eventId}?invite=${inviteCode}`;
}

export async function registerRoutes(app: Express): Promise<Server> {
  const metadataDir = path.join(process.cwd(), "storage", "metadata");
  app.use("/metadata", express.static(metadataDir, { extensions: ["json"] }));

  app.post("/api/ipfs/pin", async (req, res) => {
    try {
      const result = await pinJSONToIPFS(req.body ?? {}, { filename: `chainmeet-${Date.now()}` });
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/users/connect", async (req, res) => {
    try {
      const { walletAddress, role } = req.body;
      if (!walletAddress) {
        return res.status(400).json({ error: "Wallet address is required" });
      }
      const user = await getOrCreateUser(walletAddress, role ?? "attendee");
      res.json(user);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/users/profile", async (req, res) => {
    try {
      const { walletAddress, ...updateData } = req.body;
      if (!walletAddress) {
        return res.status(400).json({ error: "Wallet address is required" });
      }
      const user = await storage.updateUser(walletAddress, updateData);
      res.json(user);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/events", async (_req, res) => {
    try {
      const allEvents = await storage.getAllEvents();
      const response = await Promise.all(
        allEvents.map(async (event) => {
          const ticketTypes = await storage.getTicketTypesByEvent(event.id);
          return { ...event, ticketTypes };
        }),
      );
      res.json(response);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/events/:id", async (req, res) => {
    try {
      const event = await storage.getEvent(req.params.id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      const ticketTypes = await storage.getTicketTypesByEvent(event.id);
      const organizer = await storage.getUserById(event.organizerId);
      res.json({ ...event, ticketTypes, organizer });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/events/:id/invite", async (req, res) => {
    try {
      const event = await storage.getEvent(req.params.id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      const inviteUrl = buildInviteUrl(req, event.id, event.inviteCode);
      const qrCode = await QRCode.toDataURL(inviteUrl);
      res.json({
        inviteCode: event.inviteCode,
        inviteUrl,
        qrCode,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/my-events", async (req, res) => {
    try {
      const { walletAddress } = req.query;
      if (!walletAddress || typeof walletAddress !== "string") {
        return res.status(400).json({ error: "Wallet address is required" });
      }

      const user = await storage.getUserByWallet(walletAddress);
      if (!user) {
        return res.json([]);
      }

      const events = await storage.getEventsByOrganizer(user.id);
      const response = await Promise.all(
        events.map(async (event) => {
          const ticketTypes = await storage.getTicketTypesByEvent(event.id);
          const tickets = await storage.getTicketsByEvent(event.id);
          const attendanceRecords = await storage.getAttendanceByEvent(event.id);

          return {
            ...event,
            ticketTypes,
            _count: {
              tickets: tickets.length,
              attendance: attendanceRecords.length,
            },
          };
        }),
      );

      res.json(response);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/events/:id/dashboard", async (req, res) => {
    try {
      const event = await storage.getEvent(req.params.id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      const ticketTypes = await storage.getTicketTypesByEvent(event.id);
      const allTickets = await storage.getTicketsByEvent(event.id);
      const attendanceRecords = await storage.getAttendanceByEvent(event.id);

      const ticketsWithDetails = await Promise.all(
        allTickets.map(async (ticket) => {
          const owner = await storage.getUserById(ticket.ownerId);
          const ticketType = ticketTypes.find((tt) => tt.id === ticket.ticketTypeId);
          return { ...ticket, owner, ticketType };
        }),
      );

      const attendanceWithUsers = await Promise.all(
        attendanceRecords.map(async (record) => {
          const user = await storage.getUserById(record.userId);
          return { ...record, user };
        }),
      );

      const inviteUrl = buildInviteUrl(req, event.id, event.inviteCode);

      res.json({
        ...event,
        ticketTypes,
        tickets: ticketsWithDetails,
        attendance: attendanceWithUsers,
        inviteUrl,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/events", async (req, res) => {
    try {
      const {
        walletAddress,
        chainEventId,
        metadataUri,
        txHash,
        ticketTypes: ticketTypesData,
        ...eventData
      } = req.body;

      if (!walletAddress || chainEventId === undefined) {
        return res.status(400).json({ error: "Wallet address and chainEventId are required" });
      }

      if (!metadataUri) {
        return res.status(400).json({ error: "metadataUri is required" });
      }

      const existing = await storage.getEventByContractId(Number(chainEventId));
      if (existing) {
        return res.json(existing);
      }

      const organizer = await getOrCreateUser(walletAddress, "organizer");

      const validatedEvent = insertEventSchema.parse({
        ...eventData,
        organizerId: organizer.id,
        metadataUri,
        contractEventId: Number(chainEventId),
        contractAddress: EVENT_FACTORY_ADDRESS,
        startTime: new Date(eventData.startTime),
        endTime: new Date(eventData.endTime),
        status: "published",
      });

      const event = await storage.createEvent(validatedEvent);

      if (Array.isArray(ticketTypesData)) {
        for (let index = 0; index < ticketTypesData.length; index++) {
          const tt = ticketTypesData[index];
          const validatedTicketType = insertTicketTypeSchema.parse({
            eventId: event.id,
            name: tt.name,
            description: tt.description,
            price: tt.price.toString(),
            currency: tt.currency,
            maxSupply: tt.maxSupply,
            contractTicketTypeId: tt.contractTicketTypeId ?? index,
          });
          await storage.createTicketType(validatedTicketType);
        }
      }

      res.json({ ...event, txHash });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/tickets/purchase", async (req, res) => {
    try {
      const { walletAddress, eventId, ticketTypeId, tokenIds, txHash } = req.body;
      if (!walletAddress || !eventId || !ticketTypeId || !Array.isArray(tokenIds) || tokenIds.length === 0) {
        return res.status(400).json({ error: "Missing required purchase metadata" });
      }

      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      const user = await getOrCreateUser(walletAddress, "attendee");
      const ticketTypeList = await storage.getTicketTypesByEvent(eventId);
      const ticketType = ticketTypeList.find((tt) => tt.id === ticketTypeId);

      if (!ticketType) {
        return res.status(404).json({ error: "Ticket tier missing" });
      }

      const createdTickets = [];

      for (const tokenId of tokenIds) {
        const qrPayload = {
          eventContractId: event.contractEventId,
          ticketTokenId: tokenId,
          walletAddress,
          nonce: nanoid(),
          issuedAt: Date.now(),
        };
        const qrCode = await QRCode.toDataURL(JSON.stringify(qrPayload));

        const ticketRecord = insertTicketSchema.parse({
          eventId,
          ticketTypeId,
          ownerId: user.id,
          tokenId,
          transactionHash: txHash,
          qrCode,
          status: "valid",
        });

        const ticket = await storage.createTicket(ticketRecord);
        createdTickets.push(ticket);
      }

      await storage.updateTicketTypeSold(ticketTypeId, tokenIds.length);

      res.json(createdTickets);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/my-tickets", async (req, res) => {
    try {
      const { walletAddress } = req.query;
      if (!walletAddress || typeof walletAddress !== "string") {
        return res.status(400).json({ error: "Wallet address is required" });
      }

      const user = await storage.getUserByWallet(walletAddress);
      if (!user) {
        return res.json([]);
      }

      const userTickets = await storage.getTicketsByUser(user.id);
      const payload = await Promise.all(
        userTickets.map(async (ticket) => {
          const event = await storage.getEvent(ticket.eventId);
          const ticketTypes = await storage.getTicketTypesByEvent(ticket.eventId);
          const ticketType = ticketTypes.find((tt) => tt.id === ticket.ticketTypeId);
          return { ...ticket, event, ticketType };
        }),
      );

      res.json(payload);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/attendance/check-in", async (req, res) => {
    try {
      const { ticketId, sbtTokenId, txHash } = req.body;
      if (!ticketId || sbtTokenId === undefined) {
        return res.status(400).json({ error: "ticketId and sbtTokenId are required" });
      }

      const ticket = await storage.getTicketById(ticketId);
      if (!ticket) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const alreadyChecked = await storage.checkIfAttended(ticket.ownerId, ticket.eventId);
      if (alreadyChecked) {
        return res.status(400).json({ error: "Already checked in" });
      }

      const attendanceRecord = insertAttendanceSchema.parse({
        eventId: ticket.eventId,
        userId: ticket.ownerId,
        ticketId: ticket.id,
        sbtTokenId,
        transactionHash: txHash,
      });

      const storedAttendance = await storage.createAttendance(attendanceRecord);
      await storage.updateTicketStatus(ticket.id, "used");

      res.json(storedAttendance);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/my-badges", async (req, res) => {
    try {
      const { walletAddress } = req.query;
      if (!walletAddress || typeof walletAddress !== "string") {
        return res.status(400).json({ error: "Wallet address is required" });
      }

      const user = await storage.getUserByWallet(walletAddress);
      if (!user) {
        return res.json([]);
      }

      const userAttendance = await storage.getAttendanceByUser(user.id);
      const response = await Promise.all(
        userAttendance.map(async (record) => {
          const event = await storage.getEvent(record.eventId);
          return { ...record, event };
        }),
      );

      res.json(response);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/events/:id/insights", async (req, res) => {
    try {
      const event = await storage.getEvent(req.params.id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      const tickets = await storage.getTicketsByEvent(event.id);
      const attendanceRecords = await storage.getAttendanceByEvent(event.id);
      const ticketTypes = await storage.getTicketTypesByEvent(event.id);

      const sold = tickets.length;
      const totalCapacity = ticketTypes.reduce((acc, type) => acc + type.maxSupply, 0);
      const attendanceRate = sold === 0 ? 0 : Math.round((attendanceRecords.length / sold) * 100);

      res.json({
        sold,
        totalCapacity,
        attendanceRate,
        recommendations: [
          attendanceRate < 60
            ? "Consider offering loyalty rewards or reminders 24 hours before the event."
            : "Great engagement! Highlight badge holders for exclusive perks.",
          totalCapacity - sold < totalCapacity * 0.2
            ? "VIP tiers are almost sold out—promote scarcity on socials."
            : "Experiment with flash discounts to accelerate final ticket sales.",
        ],
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/onchain/events/:eventId", async (req, res) => {
    try {
      const eventId = Number(req.params.eventId);
      if (Number.isNaN(eventId)) {
        return res.status(400).json({ error: "Invalid event id" });
      }
      const factory = blockchain.getFactoryContract();
      const [core, tiers] = await (factory as any)['getEvent'](eventId);
      const payload = {
        id: Number(core.id),
        organizer: core.organizer,
        metadataURI: core.metadataURI,
        startTime: Number(core.startTime),
        endTime: Number(core.endTime),
        active: core.active,
        ticketTiers: tiers.map((tier: any) => ({
          name: tier.name,
          price: tier.price.toString(),
          maxSupply: Number(tier.maxSupply),
          sold: Number(tier.sold),
          paymentToken: tier.paymentToken,
        })),
      };
      res.json(payload);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
