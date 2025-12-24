import express from "express";
import {
  addVariant,
  updateVariant,
  deleteVariant,
  getVariant,
  getVariantsByBikeId,
} from "../../../controllers/variantControllers/bikeVariantController.js";
import { validateData } from "../../../utils/helper.js";
import {addVariantValidationSchema,updateVariantValidationSchema} from '../../../validations/variant/variantSchemas.js';

const router = express.Router();

router.post("/add-variant",validateData(addVariantValidationSchema) ,addVariant);
router.get('/get-variant/:variantId',getVariant);
router.put('/update-variant/:variantId',validateData(updateVariantValidationSchema),updateVariant);
router.delete('/delete-variant/:variantId',deleteVariant);
router.get('/get-bike-variants/:bikeId',getVariantsByBikeId);

export default router;
