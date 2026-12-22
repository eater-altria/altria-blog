import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/guards";
import { generateBlogCover } from "@/lib/blog-images";

export async function POST(req: Request) {
  const staff = await requireStaff();
  if (!staff) {
    return NextResponse.json({ error: "无权限访问" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as { markdown?: string } | null;
  const markdown = body?.markdown;
  if (typeof markdown !== "string" || !markdown.trim()) {
    return NextResponse.json({ error: "缺少文章内容" }, { status: 400 });
  }

  const result = await generateBlogCover(markdown);
  return result.ok
    ? NextResponse.json(result)
    : NextResponse.json({ error: result.message }, { status: result.status });
}
