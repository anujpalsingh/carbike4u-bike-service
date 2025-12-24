import express from "express";
const router = express.Router();

import {
  getSingleBike,
  getAllBikes,
  compareBikes,
  upcomingBikes,
  newlyLaunchedBikes,
} from "../../../controllers/bikeControllers/bikeController.js";

router.get("/get-bikes",getAllBikes);
router.get("/get-bike/:slugOrId",getSingleBike);
router.get("/compare-bikes/:bikeSlugs",compareBikes);
router.get("/upcoming-cars",upcomingBikes);
router.get("/newly-launched",newlyLaunchedBikes);
// router.get("/most-searched-cars");

export default router;
    