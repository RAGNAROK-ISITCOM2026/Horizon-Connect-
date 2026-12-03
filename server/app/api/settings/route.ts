// GET /api/settings -> Settings; PUT /api/settings (SettingsUpdate) -> the new Settings.
// 400 with a French message on invalid input; 500 when the settings could not be saved (unchanged).

import { connection } from "next/server";

import { getServerState } from "@/lib/server/state";
import { SettingsSaveError } from "@/lib/server/settings";
import { validateSettingsUpdate } from "@/lib/server/settings-validation";

const NO_STORE = { "Cache-Control": "no-store" };

function errorResponse(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: NO_STORE });
}

export async function GET(): Promise<Response> {
  await connection();
  return Response.json(getServerState().settings.get(), { headers: NO_STORE });
}

export async function PUT(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    // Fails CLOSED: nothing is changed without a readable body.
    return errorResponse(400, "Le corps de la requête doit être du JSON valide.");
  }
  const { settings } = getServerState();
  const validated = validateSettingsUpdate(body, settings.get());
  if (!validated.ok) return errorResponse(400, validated.error);
  try {
    return Response.json(await settings.update(validated.value, Date.now()), { headers: NO_STORE });
  } catch (error) {
    if (error instanceof SettingsSaveError) return errorResponse(500, error.message);
    throw error;
  }
}
