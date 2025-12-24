import express from 'express';
import {generateUrl} from '../../../controllers/imageUploadControllers/imageUploadController.js';
const router = express.Router();

console.log("we are here in upload");
router.post('/get-upload-url',generateUrl);

export default router;