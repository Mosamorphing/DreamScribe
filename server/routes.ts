import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { dreamStatuses } from "@shared/dreamConfig";
import {
  createDreamSchema,
  createFeedbackSchema,
  updateDreamSchema,
} from "@shared/schema";
import {
  registerAdminAuthRoutes,
  requireAdminSession,
} from "./adminAuth";
import { storage } from "./storage";

export async function registerRoutes(app: Express): Promise<Server> {
  const parseDreamId = (req: Request, res: Response) => {
    const dreamId = Number(req.params.id);

    if (!Number.isInteger(dreamId) || dreamId <= 0) {
      res.status(400).json({ message: "Invalid dream id." });
      return null;
    }

    return dreamId;
  };

  app.get("/api/health", (_req, res) => {
    res.json({ status: "Dreamville API - Running" });
  });

  registerAdminAuthRoutes(app);

  app.get("/api/dreams", async (_req, res) => {
    const dreams = await storage.listDreams("published");
    res.json(dreams);
  });

  app.post("/api/dreams", async (req, res) => {
    const parsedDream = createDreamSchema.safeParse(req.body);

    if (!parsedDream.success) {
      return res.status(400).json({
        message: "Invalid dream payload",
        errors: parsedDream.error.flatten().fieldErrors,
      });
    }

    const createdDream = await storage.createDream(parsedDream.data);
    return res.status(201).json(createdDream);
  });

  app.post("/api/feedback", async (req, res) => {
    const parsedFeedback = createFeedbackSchema.safeParse(req.body);

    if (!parsedFeedback.success) {
      return res.status(400).json({
        message: "Invalid feedback payload",
        errors: parsedFeedback.error.flatten().fieldErrors,
      });
    }

    const createdFeedback = await storage.createFeedback(parsedFeedback.data);
    return res.status(201).json(createdFeedback);
  });

  app.get("/api/review/dreams", requireAdminSession, async (req, res) => {
    const requestedStatus = req.query.status;

    if (typeof requestedStatus === "string") {
      if (!dreamStatuses.includes(requestedStatus as (typeof dreamStatuses)[number])) {
        return res.status(400).json({ message: "Invalid dream status." });
      }

      const dreams = await storage.listDreams(requestedStatus as (typeof dreamStatuses)[number]);
      return res.json(dreams);
    }

    const dreams = await storage.listDreams("submitted");
    return res.json(dreams);
  });

  app.get("/api/review/feedback", requireAdminSession, async (_req, res) => {
    const feedback = await storage.listFeedbackEntries();
    return res.json(feedback);
  });

  app.patch("/api/review/dreams/:id", requireAdminSession, async (req, res) => {
    const dreamId = parseDreamId(req, res);

    if (!dreamId) {
      return;
    }

    const parsedUpdate = updateDreamSchema.safeParse(req.body);

    if (!parsedUpdate.success) {
      return res.status(400).json({
        message: "Invalid dream update payload",
        errors: parsedUpdate.error.flatten().fieldErrors,
      });
    }

    const updatedDream = await storage.updateDream(dreamId, parsedUpdate.data);

    if (!updatedDream) {
      return res.status(404).json({ message: "Dream not found." });
    }

    return res.json(updatedDream);
  });

  app.post(
    "/api/review/dreams/:id/publish",
    requireAdminSession,
    async (req, res) => {
    const dreamId = parseDreamId(req, res);

    if (!dreamId) {
      return;
    }

    const publishedDream = await storage.setDreamStatus(dreamId, "published");

    if (!publishedDream) {
      return res.status(404).json({ message: "Dream not found." });
    }

      return res.json(publishedDream);
    },
  );

  const httpServer = createServer(app);

  return httpServer;
}
