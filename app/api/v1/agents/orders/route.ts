import type { NextRequest } from 'next/server'

import {
  GET as ordersGET,
  POST as ordersPOST,
} from '@/app/api/agents/orders/route'

/**
 * Versioned alias: `GET`/`POST /api/v1/agents/orders`. Canonical implementation
 * lives at `/api/agents/orders`.
 */
export function GET(request: NextRequest) {
  return ordersGET(request)
}

export function POST(request: NextRequest) {
  return ordersPOST(request)
}
