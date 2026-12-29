import { searchPlaces } from "@/lib/open-meteo";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim() ?? "";

  if (query.length < 2 || query.length > 80) {
    return Response.json(
      { error: "Enter a city or postal code with 2 to 80 characters." },
      { status: 400 },
    );
  }

  try {
    const places = await searchPlaces(query);
    return Response.json({ places });
  } catch {
    return Response.json(
      { error: "Could not search locations right now." },
      { status: 502 },
    );
  }
}
