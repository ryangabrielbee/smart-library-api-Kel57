import { pool } from '../config/db.js';

export const LoanModel = {
  async createLoan(book_id, member_id, due_date) {
    const client = await pool.connect(); // Menggunakan client untuk transaksi
    try {
      await client.query('BEGIN'); // Mulai transaksi database

      // 1. Cek ketersediaan buku
      const bookCheck = await client.query('SELECT available_copies FROM books WHERE id = $1', [book_id]);
      if (bookCheck.rows[0].available_copies <= 0) {
        throw new Error('Buku sedang tidak tersedia (stok habis).');
      }

      // 2. Kurangi stok buku
      await client.query('UPDATE books SET available_copies = available_copies - 1 WHERE id = $1', [book_id]);

      // 3. Catat transaksi peminjaman
      const loanQuery = `
        INSERT INTO loans (book_id, member_id, due_date) 
        VALUES ($1, $2, $3) RETURNING *
      `;
      const result = await client.query(loanQuery, [book_id, member_id, due_date]);

      await client.query('COMMIT'); // Simpan semua perubahan
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK'); // Batalkan jika ada error
      throw error;
    } finally {
      client.release();
    }
  },

  async getAllLoans() {
    const query = `
      SELECT l.*, b.title as book_title, m.full_name as member_name 
      FROM loans l
      JOIN books b ON l.book_id = b.id
      JOIN members m ON l.member_id = m.id
    `;
    const result = await pool.query(query);
    return result.rows;
  },

  // === ENDPOINT BARU: Top 3 Peminjam ===
  async getTopBorrowers() {
    const query = `
      SELECT 
        m.id AS member_id,
        m.full_name,
        m.email,
        m.member_type,
        m.joined_at,
        COUNT(l.id) AS total_loans,
        MAX(l.loan_date) AS last_loan_date,
        (
          SELECT b.title 
          FROM loans l2 
          JOIN books b ON l2.book_id = b.id 
          WHERE l2.member_id = m.id 
          GROUP BY b.title 
          ORDER BY COUNT(l2.id) DESC 
          LIMIT 1
        ) AS favorite_book
      FROM members m
      LEFT JOIN loans l ON m.id = l.member_id
      GROUP BY m.id, m.full_name, m.email, m.member_type, m.joined_at
      HAVING COUNT(l.id) > 0
      ORDER BY total_loans DESC
      LIMIT 3;
    `;
    const result = await pool.query(query);
    return result.rows;
  }
};
