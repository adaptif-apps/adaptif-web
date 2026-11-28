import type { APIRoute } from "astro";
import { put } from "@vercel/blob";
import { getAppSessionUser } from "../../../../../lib/app/auth";
import { verifyChatRoomAccess } from "../../../../../lib/app/chatAccess";
import { optimizeUploadedFile } from "../../../../../lib/app/imageOptimize";

export const prerender = false;

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const user = await getAppSessionUser(cookies);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const roomId = Number(params.roomId);
  if (!roomId) {
    return new Response(JSON.stringify({ error: "Invalid room ID" }), { status: 400 });
  }

  const room = await verifyChatRoomAccess(user, roomId);
  if (!room) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN || import.meta.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return new Response(
      JSON.stringify({ error: "Missing BLOB_READ_WRITE_TOKEN for file uploads." }),
      { status: 500 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: "No file received" }), { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return new Response(JSON.stringify({ error: "File exceeds 15 MB limit" }), { status: 400 });
    }

    const opt = await optimizeUploadedFile(file);
    const safeName = opt.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const blob = await put(`app-chat/${roomId}/${Date.now()}-${safeName}`, opt.body, {
      access: "public",
      contentType: opt.type,
      token,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        attachment: {
          name: opt.name,
          url: blob.url,
          type: opt.type,
          size: opt.size,
          kind: "file",
        },
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to upload file" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
