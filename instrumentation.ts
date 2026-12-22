/**
 * Next.js server startup instrumentation hook.
 * Runs centralized environment validation once on Node runtime boot.
 * Logs only key names and status — NEVER secret values.
 */
export async function register() {
    if (process.env.NEXT_RUNTIME === 'nodejs') {
        const { validateServerEnvironment } = await import('./lib/env')
        const report = validateServerEnvironment()

        if (report.criticalErrors.length > 0) {
            console.error(
                `[Hirezium Startup Env Check] ${report.criticalErrors.length} critical issue(s) in ${report.environment}:`,
                report.criticalErrors
            )
        } else if (report.warnings.length > 0) {
            console.warn(
                `[Hirezium Startup Env Check] ${report.warnings.length} warning(s) in ${report.environment}:`,
                report.warnings
            )
        }
    }
}
