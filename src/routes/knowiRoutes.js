import knowiDb from '../services/knowi/knowiDb.js';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Get records from the MLI_ILI_Knowi table with pagination
 * 
 * Query parameters:
 * - page: Page number (default: 1)
 * - limit: Number of records per page (default: 10)
 */
async function getKnowiRecords(req, res) {
  try {
    // Parse and sanitize pagination parameters
    const page = Math.max(1, parseInt(req.query.page) || 1);
    let limit = parseInt(req.query.limit) || null; // Allow null for no limit
    
    // Calculate offset
    const offset = (page - 1) * (limit || 1);
    
    // Get paginated records with metadata
    const result = await knowiDb.getPaginatedKnowiRecords(limit, offset);
    
    // Add pagination links
    const baseUrl = `${req.protocol}://${req.get('host')}${req.path}`;
    const apiKey = req.query.key ? encodeURIComponent(req.query.key) : '';
    
    // Create pagination links object
    const paginationLinks = {
      first: `${baseUrl}?page=1&key=${apiKey}`,
      last: `${baseUrl}?page=${result.pagination.totalPages}&key=${apiKey}`,
      next: result.pagination.hasNextPage ? `${baseUrl}?page=${result.pagination.currentPage + 1}&key=${apiKey}` : null,
      previous: result.pagination.hasPreviousPage ? `${baseUrl}?page=${result.pagination.currentPage - 1}&key=${apiKey}` : null
    };
    
    // Create response object
    const response = {
      data: result.records,
      meta: {
        totalCount: result.pagination.totalCount,
        totalPages: result.pagination.totalPages,
        currentPage: result.pagination.currentPage,
        limit: result.pagination.limit,
        offset: result.pagination.offset,
        hasNextPage: result.pagination.hasNextPage,
        hasPreviousPage: result.pagination.hasPreviousPage,
        links: paginationLinks
      }
    };
    
    res.json(response);
  } catch (error) {
    console.error('Error fetching Knowi records:', error);
    res.status(500).json({ 
      error: 'Failed to fetch Knowi records',
      message: error.message
    });
  }
}

export default {
  getKnowiRecords
};
