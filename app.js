import express from "express";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import cors from "cors";
import { getChannel } from "./src/config/rabbitmq/rabbitmq.js";

// import publicRoutes from "./src/routes/public/public.routes.js";
import adminRoutes from './src/routes/admin/admin.routes.js';
import publicRoutes from './src/routes/public/public.routes.js';

dotenv.config();
const app = express();

const CorsOptions = {
  origin: "*",
  credentials: true,
};

app.use(cors(CorsOptions));

app.use(
  bodyParser.urlencoded({
    parameterLimit: 100000,
    limit: "500mb",
    extended: true,
  })
);

app.use(bodyParser.json({ limit: "500mb", type: "application/json" }));

app.use('/api',publicRoutes);
app.use("/admin", adminRoutes);

export default app;
