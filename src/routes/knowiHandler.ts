import knowiDb from '../services/knowi/knowiDb.js'

/**
 * Route handler for Knowi API endpoint
 * Wraps the database function to work with the dynamic route loader
 */
export async function getKnowiRecords(req: any, res: any) {
  try {
    // Parse and sanitize pagination parameters
    const page = Math.max(1, parseInt(req.query.page) || 1)
    let limit = parseInt(req.query.limit) || 10

    // Calculate offset
    const offset = (page - 1) * limit

    // Get paginated records with metadata
    const result = await knowiDb.getPaginatedKnowiRecords(limit, offset)

    // Add pagination links
    const url = new URL(req.url)
    const baseUrl = `${url.protocol}//${url.host}${url.pathname}`
    const apiKey = req.query.key ? encodeURIComponent(req.query.key) : ''

    // Create pagination links object
    const paginationLinks = {
      first: `${baseUrl}?page=1${apiKey ? `&key=${apiKey}` : ''}`,
      last: `${baseUrl}?page=${result.pagination.totalPages}${apiKey ? `&key=${apiKey}` : ''}`,
      next: result.pagination.hasNextPage
        ? `${baseUrl}?page=${result.pagination.currentPage + 1}${apiKey ? `&key=${apiKey}` : ''}`
        : null,
      previous: result.pagination.hasPreviousPage
        ? `${baseUrl}?page=${result.pagination.currentPage - 1}${apiKey ? `&key=${apiKey}` : ''}`
        : null
    }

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
    }

    res.json(response)
  } catch (error: any) {
    console.error('Error fetching Knowi records:', error)
    res.status(500).json({
      error: 'Failed to fetch Knowi records',
      message: error.message
    })
  }
}
