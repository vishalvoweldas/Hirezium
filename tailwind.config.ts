import type { Config } from "tailwindcss"
import tailwindcssAnimate from "tailwindcss-animate"

const config = {
    darkMode: ["class"],
    content: [
        './pages/**/*.{ts,tsx}',
        './components/**/*.{ts,tsx}',
        './app/**/*.{ts,tsx}',
        './src/**/*.{ts,tsx}',
    ],
    prefix: "",
    theme: {
        container: {
            center: true,
            padding: "2rem",
            screens: {
                "2xl": "1400px",
            },
        },
        extend: {
            colors: {
                border: "hsl(var(--border))",
                input: "hsl(var(--input))",
                ring: "hsl(var(--ring))",
                background: "hsl(var(--background))",
                foreground: "hsl(var(--foreground))",
                midnight: {
                    DEFAULT: "#0B3048",
                    50: "#F0F7FB",
                    100: "#E1EEF6",
                    200: "#B8D9EB",
                    700: "#0E3F5F",
                    800: "#092437",
                    900: "#0B3048",
                    950: "#061A27",
                },
                pearl: {
                    DEFAULT: "#F2F0E9",
                    50: "#FAF9F6",
                    100: "#F2F0E9",
                    200: "#E6E2D6",
                    300: "#D5CFBF",
                    800: "#4A463B",
                    900: "#2B2821",
                },
                lime: {
                    DEFAULT: "#B9F12F",
                    glow: "#CCFF33",
                    hover: "#A8DE24",
                    dark: "#7DA618",
                    muted: "rgba(185, 241, 47, 0.15)",
                },
                primary: {
                    DEFAULT: "#0B3048",
                    foreground: "#F2F0E9",
                    dark: "#082437",
                    darker: "#061A27",
                },
                secondary: {
                    DEFAULT: "#F2F0E9",
                    foreground: "#0B3048",
                },
                destructive: {
                    DEFAULT: "hsl(var(--destructive))",
                    foreground: "hsl(var(--destructive-foreground))",
                },
                muted: {
                    DEFAULT: "#E6E2D6",
                    foreground: "#64748B",
                },
                accent: {
                    DEFAULT: "#B9F12F",
                    foreground: "#0B3048",
                },
                popover: {
                    DEFAULT: "hsl(var(--popover))",
                    foreground: "hsl(var(--popover-foreground))",
                },
                card: {
                    DEFAULT: "hsl(var(--card))",
                    foreground: "hsl(var(--card-foreground))",
                },
            },
            borderRadius: {
                lg: "var(--radius)",
                md: "calc(var(--radius) - 2px)",
                sm: "calc(var(--radius) - 4px)",
            },
            keyframes: {
                "accordion-down": {
                    from: { height: "0" },
                    to: { height: "var(--radix-accordion-content-height)" },
                },
                "accordion-up": {
                    from: { height: "var(--radix-accordion-content-height)" },
                    to: { height: "0" },
                },
                "fade-up": {
                    "0%": { opacity: "0", transform: "translateY(10px)" },
                    "100%": { opacity: "1", transform: "translateY(0)" },
                },
                "fade-in": {
                    "0%": { opacity: "0" },
                    "100%": { opacity: "1" },
                },
                "pulse-subtle": {
                    "0%, 100%": { opacity: "1" },
                    "50%": { opacity: "0.5" },
                },
                "float-subtle": {
                    "0%, 100%": { transform: "translateY(0)" },
                    "50%": { transform: "translateY(-4px)" },
                },
            },
            animation: {
                "accordion-down": "accordion-down 0.2s ease-out",
                "accordion-up": "accordion-up 0.2s ease-out",
                "fade-up": "fade-up 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
                "fade-in": "fade-in 0.3s ease-out forwards",
                "pulse-subtle": "pulse-subtle 2.5s ease-in-out infinite",
                "float-subtle": "float-subtle 4s ease-in-out infinite",
            },
            fontFamily: {
                sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
                heading: ['var(--font-space-grotesk)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
            },
            backgroundImage: {
                'gradient-primary': 'linear-gradient(135deg, #124A59 0%, #08262C 100%)',
                'gradient-primary-hover': 'linear-gradient(135deg, #0f3d48 0%, #061a1f 100%)',
            },
        },
    },
    plugins: [tailwindcssAnimate, require('@tailwindcss/typography')],
} satisfies Config

export default config
