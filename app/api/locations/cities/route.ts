import { NextRequest, NextResponse } from 'next/server'
import { City } from 'country-state-city'

const CACHE_HEADERS = {
    'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
}

const citiesCache = new Map<string, Array<{ name: string; stateCode: string }>>()

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const countryCode = (searchParams.get('countryCode') || '').trim().toUpperCase()
    const stateCode = (searchParams.get('stateCode') || '').trim().toUpperCase()
    if (!countryCode || !stateCode) {
        return NextResponse.json({ cities: [] }, { headers: CACHE_HEADERS })
    }

    const key = `${countryCode}:${stateCode}`
    let cities = citiesCache.get(key)
    if (!cities) {
        const seen = new Set<string>()
        cities = City.getCitiesOfState(countryCode, stateCode)
            .filter((ct) => {
                const k = ct.name.toLowerCase()
                if (seen.has(k)) return false
                seen.add(k)
                return true
            })
            .map((ct) => ({ name: ct.name, stateCode: ct.stateCode }))
            .sort((a, b) => a.name.localeCompare(b.name))
        citiesCache.set(key, cities)
    }

    return NextResponse.json({ cities }, { headers: CACHE_HEADERS })
}
