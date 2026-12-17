import { Router } from 'express';
import {
  renderAbout,
  renderDecompress,
  renderDocs,
  renderHome,
} from '../controllers/homeController.js';

const router = Router();

router.get('/', renderHome);
router.get('/decompress', renderDecompress);
router.get('/docs', renderDocs);
router.get('/about', renderAbout);

export default router;
