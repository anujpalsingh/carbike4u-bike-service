import express from "express";
import imageUploadRoutes from "./uploadImage/imageUpload.routes.js";
const router = express.Router();
import bikeRoutes from "./bike/bike.routes.js";
import brandRoutes from "./brand/brand.routes.js";
import variantRoutes from "./variant/variant.routes.js";
import { verifyAdmin } from "../../middleware/verifyAdmin.js";

router.use("/uploads", verifyAdmin, imageUploadRoutes);
router.use("/bike", verifyAdmin, bikeRoutes);
router.use("/brand", verifyAdmin, brandRoutes);
router.use("/variant", verifyAdmin, variantRoutes);

export default router;
