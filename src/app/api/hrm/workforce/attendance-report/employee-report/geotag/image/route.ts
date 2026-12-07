// src/app/api/hrm/workforce/attendance-report/employee-report/geotag/image/route.ts

import { directusFileResponse } from '@/lib/directus-file';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  return directusFileResponse(searchParams.get('id'));
}
