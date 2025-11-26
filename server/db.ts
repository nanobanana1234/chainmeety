import { MongoClient, Db } from "mongodb";

const mongoUri = process.env.MONGODB_URI;
const dbName: string = process.env.MONGODB_DB_NAME || "chainmeet";

if (!mongoUri) {
  throw new Error("MONGODB_URI must be set. Please add it to your .env file.");
}

const uri = mongoUri;

let dbPromise: Promise<Db> | null = null;

export function getDb() {
  if (!dbPromise) {
    const client = new MongoClient(uri);
    dbPromise = client.connect().then(() => client.db(dbName));
  }
  return dbPromise;
}
