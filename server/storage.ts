import {
  users,
  dreams,
  feedbackEntries,
  type User,
  type InsertUser,
  type CreateDream,
  type Dream,
  type DreamStatus,
  type UpdateDream,
  type CreateFeedback,
  type FeedbackEntry,
} from "@shared/schema";
import { asc, desc, eq } from "drizzle-orm";
import { db, isDatabaseConfigured, type AppDatabase } from "./db";
import { seedDreams } from "@shared/dreamSeeds";

// modify the interface with any CRUD methods
// you might need

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getDream(id: number): Promise<Dream | undefined>;
  listDreams(status?: DreamStatus): Promise<Dream[]>;
  createDream(dream: CreateDream): Promise<Dream>;
  updateDream(id: number, updates: UpdateDream): Promise<Dream | undefined>;
  setDreamStatus(id: number, status: DreamStatus): Promise<Dream | undefined>;
  listFeedbackEntries(): Promise<FeedbackEntry[]>;
  createFeedback(feedback: CreateFeedback): Promise<FeedbackEntry>;
}

export class DatabaseStorage implements IStorage {
  constructor(private readonly database: AppDatabase) {}

  async initialize() {
    const existingSeedTitles = await this.database
      .select({ title: dreams.title })
      .from(dreams)
      .where(eq(dreams.status, "published"));
    const publishedTitles = new Set(existingSeedTitles.map((dream) => dream.title));
    const missingSeedDreams = seedDreams.filter(
      (dream) => !publishedTitles.has(dream.title),
    );

    if (missingSeedDreams.length === 0) {
      return;
    }

    await this.database.insert(dreams).values(
      missingSeedDreams.map((dream) => ({
        title: dream.title,
        category: dream.category,
        content: dream.content,
        collaborators: dream.collaborators,
        submitterName: dream.submitterName ?? null,
        submitterEmail: dream.submitterEmail ?? null,
        status: "published" as const,
      })),
    );
  }

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await this.database
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await this.database
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await this.database.insert(users).values(insertUser).returning();
    return user;
  }

  async getDream(id: number): Promise<Dream | undefined> {
    const [dream] = await this.database
      .select()
      .from(dreams)
      .where(eq(dreams.id, id))
      .limit(1);

    return dream;
  }

  async listDreams(status?: DreamStatus): Promise<Dream[]> {
    const dreamQuery = this.database
      .select()
      .from(dreams)
      .orderBy(asc(dreams.id));

    if (!status) {
      return dreamQuery;
    }

    return this.database
      .select()
      .from(dreams)
      .where(eq(dreams.status, status))
      .orderBy(asc(dreams.id));
  }

  async createDream(insertDream: CreateDream): Promise<Dream> {
    const [dream] = await this.database
      .insert(dreams)
      .values({
        title: insertDream.title,
        category: insertDream.category,
        content: insertDream.content,
        collaborators: insertDream.collaborators,
        submitterName: insertDream.submitterName ?? null,
        submitterEmail: insertDream.submitterEmail ?? null,
        status: "submitted",
      })
      .returning();

    return dream;
  }

  async updateDream(
    id: number,
    updates: UpdateDream,
  ): Promise<Dream | undefined> {
    const dreamUpdates: Partial<typeof dreams.$inferInsert> = {};

    if (updates.title !== undefined) {
      dreamUpdates.title = updates.title;
    }

    if (updates.category !== undefined) {
      dreamUpdates.category = updates.category;
    }

    if (updates.content !== undefined) {
      dreamUpdates.content = updates.content;
    }

    if (updates.collaborators !== undefined) {
      dreamUpdates.collaborators = updates.collaborators;
    }

    if ("submitterName" in updates) {
      dreamUpdates.submitterName = updates.submitterName ?? null;
    }

    if ("submitterEmail" in updates) {
      dreamUpdates.submitterEmail = updates.submitterEmail ?? null;
    }

    const [dream] = await this.database
      .update(dreams)
      .set(dreamUpdates)
      .where(eq(dreams.id, id))
      .returning();

    return dream;
  }

  async setDreamStatus(
    id: number,
    status: DreamStatus,
  ): Promise<Dream | undefined> {
    const [dream] = await this.database
      .update(dreams)
      .set({ status })
      .where(eq(dreams.id, id))
      .returning();

    return dream;
  }

  async createFeedback(insertFeedback: CreateFeedback): Promise<FeedbackEntry> {
    const [feedbackEntry] = await this.database
      .insert(feedbackEntries)
      .values({
        kind: insertFeedback.kind,
        message: insertFeedback.message,
        email: insertFeedback.email ?? null,
      })
      .returning();

    return feedbackEntry;
  }

  async listFeedbackEntries(): Promise<FeedbackEntry[]> {
    return this.database
      .select()
      .from(feedbackEntries)
      .orderBy(desc(feedbackEntries.createdAt), desc(feedbackEntries.id));
  }
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private dreams: Map<number, Dream>;
  private feedbackEntries: Map<number, FeedbackEntry>;
  private currentUserId: number;
  private currentDreamId: number;
  private currentFeedbackId: number;

  constructor() {
    this.users = new Map();
    this.dreams = new Map();
    this.feedbackEntries = new Map();
    this.currentUserId = 1;
    this.currentDreamId = 1;
    this.currentFeedbackId = 1;

    this.seedInitialDreams();
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getDream(id: number): Promise<Dream | undefined> {
    return this.dreams.get(id);
  }

  async listDreams(status?: DreamStatus): Promise<Dream[]> {
    return Array.from(this.dreams.values())
      .filter((dream) => !status || dream.status === status)
      .sort((a, b) => a.id - b.id);
  }

  async createDream(insertDream: CreateDream): Promise<Dream> {
    return this.insertDreamRecord(insertDream);
  }

  async updateDream(
    id: number,
    updates: UpdateDream,
  ): Promise<Dream | undefined> {
    const existingDream = this.dreams.get(id);

    if (!existingDream) {
      return undefined;
    }

    const updatedDream: Dream = {
      ...existingDream,
      ...updates,
      collaborators: updates.collaborators ?? existingDream.collaborators,
      submitterName:
        "submitterName" in updates
          ? updates.submitterName ?? null
          : existingDream.submitterName,
      submitterEmail:
        "submitterEmail" in updates
          ? updates.submitterEmail ?? null
          : existingDream.submitterEmail,
    };

    this.dreams.set(id, updatedDream);
    return updatedDream;
  }

  async setDreamStatus(
    id: number,
    status: DreamStatus,
  ): Promise<Dream | undefined> {
    const existingDream = this.dreams.get(id);

    if (!existingDream) {
      return undefined;
    }

    const updatedDream: Dream = {
      ...existingDream,
      status,
    };

    this.dreams.set(id, updatedDream);
    return updatedDream;
  }

  async createFeedback(insertFeedback: CreateFeedback): Promise<FeedbackEntry> {
    const id = this.currentFeedbackId++;
    const feedbackEntry: FeedbackEntry = {
      id,
      kind: insertFeedback.kind,
      message: insertFeedback.message,
      email: insertFeedback.email ?? null,
      createdAt: new Date(),
    };

    this.feedbackEntries.set(id, feedbackEntry);
    return feedbackEntry;
  }

  async listFeedbackEntries(): Promise<FeedbackEntry[]> {
    return Array.from(this.feedbackEntries.values()).sort((a, b) => b.id - a.id);
  }

  private seedInitialDreams() {
    for (const dream of seedDreams) {
      this.insertDreamRecord(dream, "published");
    }
  }

  private insertDreamRecord(
    insertDream: CreateDream,
    status: DreamStatus = "submitted",
  ): Dream {
    const id = this.currentDreamId++;
    const dream: Dream = {
      id,
      title: insertDream.title,
      category: insertDream.category,
      content: insertDream.content,
      collaborators: insertDream.collaborators,
      submitterName: insertDream.submitterName ?? null,
      submitterEmail: insertDream.submitterEmail ?? null,
      status,
      createdAt: new Date(),
    };

    this.dreams.set(id, dream);
    return dream;
  }
}

const memoryStorage = new MemStorage();
const databaseStorage = db ? new DatabaseStorage(db) : null;

export const storage: IStorage = databaseStorage ?? memoryStorage;
export const storageMode = isDatabaseConfigured ? "database" : "memory";

export async function initializeStorage() {
  if (!databaseStorage) {
    return;
  }

  try {
    await databaseStorage.initialize();
  } catch (error) {
    const postgresError = error as { code?: string; message?: string };

    if (postgresError.code === "42P01") {
      throw new Error(
        "Database schema is missing. Run `npm run db:push` before starting the app against Postgres.",
      );
    }

    throw error;
  }
}
