import { NextRequest, NextResponse } from "next/server";
import { createApiApp } from "@tracekit/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const expressApp = createApiApp();

async function dispatchToExpress(req: NextRequest): Promise<NextResponse> {
  const url = new URL(req.url);
  const pathAndQuery = url.pathname + url.search;
  const method = req.method;

  let bodyObj: unknown = undefined;
  if (method !== "GET" && method !== "HEAD") {
    try {
      bodyObj = await req.json();
    } catch {
      bodyObj = {};
    }
  }

  return await new Promise<NextResponse>((resolve) => {
    let statusCode = 200;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    const mockReq = {
      method,
      url: pathAndQuery,
      originalUrl: pathAndQuery,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams.entries()),
      headers: Object.fromEntries(req.headers.entries()),
      body: bodyObj,
      get(name: string) {
        return req.headers.get(name) || undefined;
      },
    };

    const mockRes = {
      statusCode: 200,
      setHeader(key: string, val: string) {
        headers[key] = String(val);
        return this;
      },
      getHeader(key: string) {
        return headers[key];
      },
      removeHeader(key: string) {
        delete headers[key];
      },
      status(code: number) {
        statusCode = code;
        this.statusCode = code;
        return this;
      },
      json(payload: unknown) {
        resolve(NextResponse.json(payload, { status: statusCode, headers }));
        return this;
      },
      send(payload: unknown) {
        if (typeof payload === "object") {
          resolve(NextResponse.json(payload, { status: statusCode, headers }));
        } else {
          resolve(
            new NextResponse(String(payload), { status: statusCode, headers })
          );
        }
        return this;
      },
      end(payload?: unknown) {
        resolve(
          new NextResponse(payload ? String(payload) : null, {
            status: statusCode,
            headers,
          })
        );
        return this;
      },
    };

    (expressApp as unknown as (req: unknown, res: unknown, next: (err?: unknown) => void) => void)(
      mockReq,
      mockRes,
      (err?: unknown) => {
        if (err) {
          resolve(
            NextResponse.json(
              { error: (err as Error).message || "Internal Gateway Error" },
              { status: 500 }
            )
          );
        } else {
          resolve(NextResponse.json({ error: "Not Found" }, { status: 404 }));
        }
      }
    );
  });
}

export async function GET(req: NextRequest) {
  return await dispatchToExpress(req);
}

export async function POST(req: NextRequest) {
  return await dispatchToExpress(req);
}
