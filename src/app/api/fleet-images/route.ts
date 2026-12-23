import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { jsonError } from "@/shared/http/json-error";

export async function GET() {
  try {
    const fleetDir = path.join(process.cwd(), "public", "fleet");
    const hasFleetDir = fs.statSync(fleetDir, { throwIfNoEntry: false })?.isDirectory();
    const files = hasFleetDir
      ? fs.readdirSync(path.join(process.cwd(), "public", "fleet"))
      : fs.readdirSync(path.join(process.cwd(), "public"));
    const prefix = hasFleetDir ? "/fleet/" : "/";

    const images = files
      .filter((file) => /\.(png|jpe?g|webp|gif)$/i.test(file))
      .map((file) => prefix + file);

    return NextResponse.json({ success: true, data: images });
  } catch (error) {
    console.error("Error reading public folder for fleet images", error);
    return jsonError("internal_error", 500);
  }
}
