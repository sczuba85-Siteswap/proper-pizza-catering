import { pool } from "../src/db";
import { seedBaseData } from "../src/db/seed";
seedBaseData().then(() => pool.end()).catch((e) => { console.error(e); pool.end(); process.exit(1); });
