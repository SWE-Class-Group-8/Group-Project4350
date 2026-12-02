'use strict';
const express = require('express');

function createProfileRouter({ pool, requireAuth }) {
  const router = express.Router();
  router.use(requireAuth);

  router.get('/profile', async (req, res, next) => {
    try {
      const playerId = req.player.id;
      
      const result = await pool.query(
        `SELECT COUNT(*) as count FROM memory WHERE player_id = $1`,
        [playerId]
      );
      
      const totalInteractions = parseInt(result.rows[0].count, 10);
      const level = 1 + Math.floor(totalInteractions / 10);

      res.json({
        username: req.player.username,
        totalInteractions,
        level
      });
    } catch (err) { next(err); }
  });

  return router;
}

module.exports = { createProfileRouter };
