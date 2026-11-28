process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "mysql://pp:localdev@127.0.0.1:3306/pp_test";
process.env.EMAIL_TRANSPORT = "log";
process.env.SITE_URL = "http://localhost:3000";
