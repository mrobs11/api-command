import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'

export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  const { slug } = params

  if (!slug) {
    return new NextResponse('Not Found', { status: 404 })
  }

  try {
    const payload = await getPayload({ config: configPromise })

    const pagesQuery = await payload.find({
      collection: 'pages',
      where: {
        slug: {
          equals: slug,
        },
      },
      limit: 1,
    })

    if (pagesQuery.docs.length > 0) {
      const page = pagesQuery.docs[0]
      if (page.html && typeof page.html === 'string') {
        return new NextResponse(page.html, {
          headers: {
            'Content-Type': 'text/html',
          },
        })
      }
    }

    return new NextResponse('Not Found', { status: 404 })
  } catch (error) {
    console.error('Error fetching page:', error)
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}
