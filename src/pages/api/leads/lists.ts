import type { APIRoute } from "astro";
import {
  addLeadsToList,
  createLeadList,
  deleteLeadList,
  listLeadLists,
  removeLeadFromList,
  renameLeadList,
} from "../../../lib/leadsDb";

export const prerender = false;

export const GET: APIRoute = async () => {
  try {
    const lists = await listLeadLists();
    return new Response(JSON.stringify({ ok: true, lists }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[api/leads/lists] GET failed:", err);
    return new Response(JSON.stringify({ ok: false, error: "Failed to load lists." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const action = String(body?.action || "create").trim();

    if (action === "create") {
      const name = String(body?.name || "").trim();
      if (!name) {
        return new Response(JSON.stringify({ ok: false, error: "List name is required." }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      const leadIds = Array.isArray(body?.leadIds) ? body.leadIds.map(String) : [];
      const list = await createLeadList(name, String(body?.description || ""), leadIds);
      const lists = await listLeadLists();
      return new Response(JSON.stringify({ ok: true, list, lists }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "add-leads") {
      const listId = String(body?.listId || "").trim();
      const leadIds = Array.isArray(body?.leadIds) ? body.leadIds.map(String) : [];
      if (!listId || !leadIds.length) {
        return new Response(
          JSON.stringify({ ok: false, error: "listId and leadIds are required." }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
      const list = await addLeadsToList(listId, leadIds);
      const lists = await listLeadLists();
      return new Response(JSON.stringify({ ok: true, list, lists }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "remove-lead") {
      const listId = String(body?.listId || "").trim();
      const leadId = String(body?.leadId || "").trim();
      if (!listId || !leadId) {
        return new Response(
          JSON.stringify({ ok: false, error: "listId and leadId are required." }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
      await removeLeadFromList(listId, leadId);
      const lists = await listLeadLists();
      return new Response(JSON.stringify({ ok: true, lists }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "rename") {
      const listId = String(body?.listId || "").trim();
      const name = String(body?.name || "").trim();
      if (!listId || !name) {
        return new Response(JSON.stringify({ ok: false, error: "listId and name are required." }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      await renameLeadList(listId, name);
      const lists = await listLeadLists();
      return new Response(JSON.stringify({ ok: true, lists }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (action === "delete") {
      const listId = String(body?.listId || "").trim();
      if (!listId) {
        return new Response(JSON.stringify({ ok: false, error: "listId is required." }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      await deleteLeadList(listId);
      const lists = await listLeadLists();
      return new Response(JSON.stringify({ ok: true, lists }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: false, error: "Unknown list action." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[api/leads/lists] POST failed:", err);
    return new Response(JSON.stringify({ ok: false, error: "Failed to update lead list." }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
