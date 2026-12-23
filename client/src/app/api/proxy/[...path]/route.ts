import { NextRequest, NextResponse } from 'next/server';

const BOUND_SERVER_API_URL = process.env.SERVER_URL
  ? `${process.env.SERVER_URL.replace(/\/+$/, '')}/api/v1`
  : undefined;

const BACKEND_URL =
  process.env.INTERNAL_API_URL ||
  BOUND_SERVER_API_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  'https://prism-gateway-one.vercel.app/api/v1';

async function handler(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const targetPath = path.join('/');
  const searchParams = request.nextUrl.search;
  const targetUrl = `${BACKEND_URL}/${targetPath}${searchParams}`;

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    // Exclude hop-by-hop headers; preserve browser session Cookie and explicit Authorization
    if (!['host', 'connection', 'content-length'].includes(key.toLowerCase())) {
      headers.set(key, value);
    }
  });

  let body: BodyInit | undefined = undefined;
  if (!['GET', 'HEAD'].includes(request.method)) {
    body = await request.text();
  }

  try {
    const backendRes = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
    });

    const responseBody = await backendRes.text();
    const contentType = backendRes.headers.get('content-type') || 'application/json';

    const resHeaders = new Headers();
    resHeaders.set('Content-Type', contentType);
    resHeaders.set('Cache-Control', 'no-store, max-age=0');

    // Forward all Set-Cookie headers for session authentication
    const setCookies =
      typeof backendRes.headers.getSetCookie === 'function'
        ? backendRes.headers.getSetCookie()
        : [];
    if (setCookies.length > 0) {
      for (const cookie of setCookies) {
        resHeaders.append('Set-Cookie', cookie);
      }
    } else {
      const setCookie = backendRes.headers.get('set-cookie');
      if (setCookie) {
        resHeaders.set('Set-Cookie', setCookie);
      }
    }

    return new NextResponse(responseBody, {
      status: backendRes.status,
      headers: resHeaders,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      {
        statusCode: 502,
        message: `Failed to connect to backend gateway at ${BACKEND_URL}: ${errorMsg}`,
      },
      { status: 502 },
    );
  }
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
