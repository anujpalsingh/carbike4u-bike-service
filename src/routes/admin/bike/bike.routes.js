import express from "express";
import {
  createNewBike,
  getSingleBike,
  getAllBikes,
  updateBike,
  deleteBikeById,
} from "../../../controllers/bikeControllers/bikeController.js";
import { validateData } from "../../../utils/helper.js";
import {addBikeValidationSchema,updateCarValidationSchema} from '../../../validations/bike/bikeSchemas.js';

const router = express.Router();

router.post("/add-bike",validateData(addBikeValidationSchema),createNewBike);
router.get("get-bike-list", getAllBikes);
router.get("/get-car/:slugOrId", getSingleBike);
router.put("/update-cars/:id",validateData(updateCarValidationSchema),updateBike);
router.delete("/delete-bike/:id", deleteBikeById);

export default router;
