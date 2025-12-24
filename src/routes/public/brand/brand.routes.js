import express from "express";
const router = express.Router();
import {
  getAllBrand,
  getBrandWithId,
} from "../../../controllers/brandControllers/brandController.js";

router.get("/get-all-brands", getAllBrand);
router.get("/get-brand-cars/:brandSlug", getBrandWithId);

export default router;
