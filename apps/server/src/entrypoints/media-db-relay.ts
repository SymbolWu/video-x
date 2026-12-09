import { createConnection, createServer } from "node:net";

// Published on host loopback only. PostgreSQL still authenticates every connection.
createServer((client) => {
  const database = createConnection({ host: "db", port: 5432 });
  client.on("error", () => database.destroy());
  database.on("error", () => client.destroy());
  client.on("close", () => database.destroy());
  database.on("close", () => client.destroy());
  client.pipe(database).pipe(client);
}).listen(5432, "0.0.0.0");
