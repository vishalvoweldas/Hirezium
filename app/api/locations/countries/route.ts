import { NextResponse } from 'next/server'
import { Country } from 'country-state-city'

const CACHE_HEADERS = {
    'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
}

let cachedCountries: Array<{ isoCode: string; name: string }> | null = null

export async function GET() {
    if (!cachedCountries) {
        cachedCountries = Country.getAllCountries()
            .map((c) => ({ isoCode: c.isoCode, name: c.name }))
            .sort((a, b) => a.name.localeCompare(b.name))
    }
    return NextResponse.json({ countries: cachedCountries }, { headers: CACHE_HEADERS })
}
