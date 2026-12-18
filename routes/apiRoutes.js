import { Router } from 'express';
import multer from 'multer';
import {
  apiErrorHandler,
  getHealth,
  postCompress,
  postDecompress,
} from '../controllers/apiController.js';
import { MAX_FILE_BYTES } from '../models/textpressOperations.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_BYTES,
  },
});

const router = Router();

router.get('/health', getHealth);
router.post('/compress', upload.single('file'), postCompress);
router.post('/decompress', upload.single('file'), postDecompress);
router.use(apiErrorHandler);

export default router;
