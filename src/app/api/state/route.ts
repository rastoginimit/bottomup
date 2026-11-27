import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getDatabaseSnapshot } from "@/lib/db/repository";

export async function GET() {
  await connection();
  const snapshot = await getDatabaseSnapshot();
  return NextResponse.json(snapshot);
}
