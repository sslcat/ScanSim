import {archiveRequest} from "../../../../lib/slices.ts";
import {open} from "../../../../lib/store.ts";

export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(request:Request){return archiveRequest(request,open)}
export async function PUT(request:Request){return archiveRequest(request,open)}
