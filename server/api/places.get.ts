import { searchPlaces } from "../../domain/trip";
export default defineEventHandler((event) => {
  const query = getQuery(event).q;
  if (typeof query !== "string" || query.length > 50)
    throw createError({ statusCode: 400, statusMessage: "Invalid query" });
  return searchPlaces(query);
});
