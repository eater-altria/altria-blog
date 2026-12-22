import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/guards";
import { uploadBlogImage } from "@/lib/blog-images";

export async function POST(req: Request) {
  const staff = await requireStaff();
  if (!staff) {
    return NextResponse.json({ error: "无权限访问" }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  const image = form?.get("image");
  if (!(image instanceof File)) {
    return NextResponse.json({ error: "请上传图片文件" }, { status: 400 });
  }

  const result = await uploadBlogImage(image);
  return result.ok
    ? NextResponse.json(result)
    : NextResponse.json({ error: result.message }, { status: result.status });
}
