import express from "express";
import {
  addBrand,
  updateBrand,
  deleteBrand,
  getAllBrand,
  getBrandWithId,
} from "../../../controllers/brandControllers/brandController.js";
import { validateData } from "../../../utils/helper.js";
import {brandValidationSchema,updateBrandValidationSchema} from '../../../validations/brand/brandSchemas.js';

const router = express.Router();

router.post("/add-bike-brand",validateData(brandValidationSchema), addBrand);
router.get('/get-all-brands',getAllBrand);
router.put('/update-car-brand/:id',validateData(updateBrandValidationSchema),updateBrand);
router.delete('/delete-bike-brand/:id',deleteBrand);
router.get('/get-brand/:id',getBrandWithId);

export default router;
