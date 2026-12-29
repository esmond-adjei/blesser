import type { APIRoute } from "astro"
import { api } from "../../../../lib/api"
import { weeklyResponse } from "../../../../lib/share/render"
import { imageError } from "../../../../lib/share/route"
import { isWeeklyShape } from "../../../../lib/share/weekly"

export const getStaticPaths = () => [] as { params: { token: string; shape: string } }[]

export const GET: APIRoute = async ({ params, request }) => {
  const { token = "", shape } = params
  if (!isWeeklyShape(shape)) return new Response("Not found", { status: 404 })
  try {
    const { title, items } = await api.weekly(token)
    const rows = items.map(({ name, who, date }) => {
      const day = new Date(date)
      return { name, who, day: String(day.getUTCDate()), month: day.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }) }
    })
    return await weeklyResponse(request, title, rows, items[0]!.date, shape)
  } catch (err) {
    return imageError(err)
  }
}
