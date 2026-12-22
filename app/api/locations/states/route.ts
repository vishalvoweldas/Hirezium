import { NextRequest, NextResponse } from 'next/server'
import { State } from 'country-state-city'

const CACHE_HEADERS = {
    'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
}

const statesCache = new Map<string, Array<{ isoCode: string; name: string }>>()

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const countryCode = (searchParams.get('countryCode') || '').trim().toUpperCase()
    if (!countryCode || countryCode.length > 5) {
        return NextResponse.json({ states: [] }, { headers: CACHE_HEADERS })
    }

    let states = statesCache.get(countryCode)
    if (!states) {
        states = State.getStatesOfCountry(countryCode)
            .map((s) => ({ isoCode: s.isoCode, name: s.name }))
            .sort((a, b) => a.name.localeCompare(b.name))
        statesCache.set(countryCode, states)
    }

    return NextResponse.json({ states }, { headers: CACHE_HEADERS })
}
