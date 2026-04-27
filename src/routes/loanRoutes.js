import express from 'express';
import { LoanController } from '../controllers/loanController.js';

const router = express.Router();

router.get('/', LoanController.getLoans);
router.post('/', LoanController.createLoan);

// === ENDPOINT BARU: Top 3 Peminjam ===
router.get('/top-borrowers', LoanController.getTopBorrowers);
export default router;
