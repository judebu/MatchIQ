import { NextRequest, NextResponse } from "next/server";

function getUpstreamUrl(path: string[], search: string) {
  const configuredUrl = process.env.BACKEND_API_URL?.trim() || process.env.NEXT_PUBLIC_API_URL?.trim();
  const apiUrl = configuredUrl || (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : "");
  if (!apiUrl) {
    throw new Error("BACKEND_API_URL is missing");
  }

  const url = new URL(apiUrl);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("BACKEND_API_URL must be an HTTP(S) URL without credentials, a query, or a fragment");
  }

  const basePath = url.pathname.replace(/\/+$/, "").replace(/\/api$/, "");
  url.pathname = `${basePath}/api/${path.map(encodeURIComponent).join("/")}`;
  url.search = search;
  return url;
}

async function handler(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  let upstreamUrl: URL;
  try {
    upstreamUrl = getUpstreamUrl(path, request.nextUrl.search);
  } catch (error) {
    console.error("Invalid MatchIQ backend configuration", error instanceof TypeError ? "Invalid URL" : error);
    return NextResponse.json({ detail: "The MatchIQ API is not configured." }, { status: 503 });
  }

  try {
    const response = await fetch(upstreamUrl, {
      method: request.method,
      headers: {
        "Content-Type": request.headers.get("Content-Type") ?? "application/json",
      },
      body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.text(),
      cache: "no-store",
    });

    const contentType = response.headers.get("Content-Type");
    const isJson = contentType?.split(";")[0].trim().toLowerCase() === "application/json";
    const notFound = isJson && response.status === 404
      ? await response.clone().json().catch(() => null)
      : null;
    if (!isJson || (response.status === 404 && (!notFound?.detail || notFound.detail === "Not Found"))) {
      console.error("Unexpected MatchIQ API response", upstreamUrl.origin, upstreamUrl.pathname, response.status);
      return NextResponse.json(
        { detail: "The MatchIQ API is unavailable. Please try again later." },
        { status: 502 },
      );
    }

    return new NextResponse(response.body, {
      status: response.status,
      headers: { "Content-Type": contentType! },
    });
  } catch (error) {
    console.error("Could not reach the MatchIQ API", upstreamUrl.origin, error);
    return NextResponse.json(
      { detail: "The MatchIQ API is unavailable. Please try again later." },
      { status: 502 },
    );
  }
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
