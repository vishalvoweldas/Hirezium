'use client'

import { useState, useEffect, useMemo } from 'react'
import { Label } from '@/components/ui/label'

interface CountryOption {
    isoCode: string
    name: string
}
interface StateOption {
    isoCode: string
    name: string
}
interface CityOption {
    name: string
    stateCode: string
}

interface CascadingLocationSelectProps {
    country: string
    state: string
    city: string
    onCountryChange: (val: string) => void
    onStateChange: (val: string) => void
    onCityChange: (val: string) => void
    errors?: { country?: string; state?: string; city?: string }
}

/**
 * Lightweight, cached server-backed cascading Country → State / Province → City dropdowns.
 * Fetches only the selected country's states and selected state's cities from cached API routes
 * instead of bundling the ~2.3 MB `country-state-city` dataset into client JS.
 */
export default function CascadingLocationSelect({
    country,
    state,
    city,
    onCountryChange,
    onStateChange,
    onCityChange,
    errors,
}: CascadingLocationSelectProps) {
    const [countries, setCountries] = useState<CountryOption[]>([])
    const [states, setStates] = useState<StateOption[]>([])
    const [cities, setCities] = useState<CityOption[]>([])
    const [loadingStates, setLoadingStates] = useState(false)
    const [loadingCities, setLoadingCities] = useState(false)

    // Load countries once
    useEffect(() => {
        let active = true
        fetch('/api/locations/countries')
            .then((r) => r.json())
            .then((d) => {
                if (active && Array.isArray(d.countries)) setCountries(d.countries)
            })
            .catch(() => {})
        return () => {
            active = false
        }
    }, [])

    const selectedCountryObj = useMemo(() => {
        if (!country) return undefined
        const lower = country.trim().toLowerCase()
        return countries.find((c) => c.name.toLowerCase() === lower || c.isoCode.toLowerCase() === lower)
    }, [countries, country])

    // Load states for selected country
    useEffect(() => {
        if (!selectedCountryObj) {
            setStates([])
            return
        }
        let active = true
        setLoadingStates(true)
        fetch(`/api/locations/states?countryCode=${encodeURIComponent(selectedCountryObj.isoCode)}`)
            .then((r) => r.json())
            .then((d) => {
                if (active && Array.isArray(d.states)) setStates(d.states)
            })
            .catch(() => {
                if (active) setStates([])
            })
            .finally(() => {
                if (active) setLoadingStates(false)
            })
        return () => {
            active = false
        }
    }, [selectedCountryObj])

    const selectedStateObj = useMemo(() => {
        if (!state) return undefined
        const lower = state.trim().toLowerCase()
        return states.find((s) => s.name.toLowerCase() === lower || s.isoCode.toLowerCase() === lower)
    }, [states, state])

    // Load cities for selected country + state
    useEffect(() => {
        if (!selectedCountryObj || !selectedStateObj) {
            setCities([])
            return
        }
        let active = true
        setLoadingCities(true)
        fetch(
            `/api/locations/cities?countryCode=${encodeURIComponent(selectedCountryObj.isoCode)}&stateCode=${encodeURIComponent(selectedStateObj.isoCode)}`
        )
            .then((r) => r.json())
            .then((d) => {
                if (active && Array.isArray(d.cities)) setCities(d.cities)
            })
            .catch(() => {
                if (active) setCities([])
            })
            .finally(() => {
                if (active) setLoadingCities(false)
            })
        return () => {
            active = false
        }
    }, [selectedCountryObj, selectedStateObj])

    return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Country */}
            <div>
                <Label htmlFor="country">Country *</Label>
                <select
                    id="country"
                    value={selectedCountryObj ? selectedCountryObj.name : country}
                    onChange={(e) => {
                        onCountryChange(e.target.value)
                        onStateChange('')
                        onCityChange('')
                    }}
                    className={`w-full h-11 px-3 rounded-lg border bg-white text-sm sm:text-base mt-1 ${
                        errors?.country ? 'border-rose-400' : 'border-slate-200'
                    }`}
                >
                    <option value="">Select country...</option>
                    {country && !selectedCountryObj && (
                        <option value={country}>{country}</option>
                    )}
                    {countries.map((c) => (
                        <option key={c.isoCode} value={c.name}>
                            {c.name}
                        </option>
                    ))}
                </select>
                {errors?.country && <p className="text-xs text-rose-600 mt-1">{errors.country}</p>}
            </div>

            {/* State / Province */}
            <div>
                <Label htmlFor="state">State / Province *</Label>
                <select
                    id="state"
                    value={selectedStateObj ? selectedStateObj.name : state}
                    disabled={!country || loadingStates}
                    onChange={(e) => {
                        onStateChange(e.target.value)
                        onCityChange('')
                    }}
                    className={`w-full h-11 px-3 rounded-lg border bg-white text-sm sm:text-base mt-1 disabled:bg-slate-50 disabled:text-slate-400 ${
                        errors?.state ? 'border-rose-400' : 'border-slate-200'
                    }`}
                >
                    <option value="">
                        {!country
                            ? 'Select country first'
                            : loadingStates
                            ? 'Loading states...'
                            : 'Select state / province...'}
                    </option>
                    {state && !selectedStateObj && (
                        <option value={state}>{state}</option>
                    )}
                    {states.map((s) => (
                        <option key={s.isoCode} value={s.name}>
                            {s.name}
                        </option>
                    ))}
                </select>
                {errors?.state && <p className="text-xs text-rose-600 mt-1">{errors.state}</p>}
            </div>

            {/* City */}
            <div>
                <Label htmlFor="city">City *</Label>
                <select
                    id="city"
                    value={city}
                    disabled={!state || loadingCities}
                    onChange={(e) => onCityChange(e.target.value)}
                    className={`w-full h-11 px-3 rounded-lg border bg-white text-sm sm:text-base mt-1 disabled:bg-slate-50 disabled:text-slate-400 ${
                        errors?.city ? 'border-rose-400' : 'border-slate-200'
                    }`}
                >
                    <option value="">
                        {!state
                            ? 'Select state first'
                            : loadingCities
                            ? 'Loading cities...'
                            : 'Select city...'}
                    </option>
                    {city && !cities.some((ct) => ct.name.toLowerCase() === city.trim().toLowerCase()) && (
                        <option value={city}>{city}</option>
                    )}
                    {cities.map((ct) => (
                        <option key={`${ct.stateCode}-${ct.name}`} value={ct.name}>
                            {ct.name}
                        </option>
                    ))}
                </select>
                {errors?.city && <p className="text-xs text-rose-600 mt-1">{errors.city}</p>}
            </div>
        </div>
    )
}
