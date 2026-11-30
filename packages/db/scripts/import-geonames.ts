/**
 * Imports world cities (population ≥ 15,000) from GeoNames into public.geo_cities.
 * Source: https://download.geonames.org/export/dump/cities15000.zip — CC BY 4.0 (credit GeoNames).
 *
 *   pnpm --filter @flexa/db import:cities
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (service role) in the repo-root .env.local.
 * Idempotent: rows are upserted by GeoNames id.
 */
import { createClient } from "@supabase/supabase-js"
import { unzipSync, strFromU8 } from "fflate"
import type { Database } from "../src/types"

const SOURCE = "https://download.geonames.org/export/dump/cities15000.zip"
const BATCH = 1000
const MAX_SEARCH_TEXT = 4000

type CityInsert = Database["public"]["Tables"]["geo_cities"]["Insert"]

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing env ${name}`)
  return value
}

function parseLine(line: string): CityInsert | null {
  const f = line.split("\t")
  if (f.length < 19) return null
  const [
    id,
    name,
    ascii,
    alternates,
    lat,
    lon,
    ,
    ,
    country,
    ,
    admin1,
    ,
    ,
    ,
    population,
    ,
    ,
    timezone,
  ] = f
  if (!id || !name || !country) return null
  const terms = new Set<string>([name.toLowerCase(), (ascii || name).toLowerCase()])
  for (const alt of (alternates ?? "").split(",")) {
    const term = alt.trim().toLowerCase()
    if (term && term.length <= 60) terms.add(term)
  }
  return {
    id: Number(id),
    country_code: country,
    admin1_code: admin1 || null,
    name,
    ascii_name: ascii || name,
    search_text: [...terms].join(" ").slice(0, MAX_SEARCH_TEXT),
    latitude: Number(lat),
    longitude: Number(lon),
    population: Number(population) || 0,
    timezone: timezone || null,
  }
}

async function main() {
  const supabase = createClient<Database>(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("SUPABASE_SECRET_KEY"),
    { auth: { persistSession: false } },
  )

  console.log(`Downloading ${SOURCE} …`)
  const response = await fetch(SOURCE)
  if (!response.ok) throw new Error(`Download failed: ${response.status}`)
  const files = unzipSync(new Uint8Array(await response.arrayBuffer()))
  const text = files["cities15000.txt"]
  if (!text) throw new Error("cities15000.txt not found in archive")

  const rows = strFromU8(text)
    .split("\n")
    .map(parseLine)
    .filter((row): row is CityInsert => row !== null)
  console.log(`Parsed ${rows.length} cities. Upserting in batches of ${BATCH} …`)

  for (let i = 0; i < rows.length; i += BATCH) {
    const { error } = await supabase.from("geo_cities").upsert(rows.slice(i, i + BATCH))
    if (error) throw new Error(`Batch ${i / BATCH}: ${error.message}`)
    process.stdout.write(`\r${Math.min(i + BATCH, rows.length)}/${rows.length}`)
  }
  console.log("\nDone.")
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
