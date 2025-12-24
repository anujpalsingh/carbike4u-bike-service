import express from 'express';
const router = express.Router();
import bikeRoutes from './bike/bike.routes.js';
import brandRoutes from './brand/brand.routes.js';
import usedBikeRoutes from './usedBike/usedBike.routes.js';

router.use('/bike',bikeRoutes);
router.use('/brand',brandRoutes);
// router.use('/usedBike',usedBikeRoutes);

export default router;