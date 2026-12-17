import { Router } from 'express';
import multer from 'multer';
import { getHealth, postCompress } from '../controllers/apiController.js';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 26,214,400 bytes

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
  },
});

const router = Router();

router.get('/health', getHealth);
router.post('/compress', upload.single('file'), postCompress);

export default router;
