import { startHttp } from "../http.js";
import { Database } from "../platform/db.js";
import { config } from "../platform/config.js";
if (!config.databaseUrl)
  throw Error("Set DATABASE_URL before starting the server");
await startHttp(new Database(config.databaseUrl));
