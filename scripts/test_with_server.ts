import { spawn } from 'child_process'
import http from 'http'
import path from 'path'

const PORT = 3005

function waitForServer(port: number, timeoutMs = 30000): Promise<void> {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(`http://localhost:${port}/api/jobs`, (res) => {
        resolve()
      })
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Server failed to start on port ${port} within ${timeoutMs}ms`))
        } else {
          setTimeout(check, 500)
        }
      })
      req.end()
    }
    check()
  })
}

async function main() {
  console.log(`Starting Next.js production server on port ${PORT}...`)
  const isWindows = process.platform === 'win32'
  const nextBin = path.resolve('node_modules', '.bin', isWindows ? 'next.cmd' : 'next')

  const serverProcess = spawn('npx', ['next', 'start', '-p', String(PORT)], {
    stdio: 'inherit',
    shell: true,
    env: {
      ...process.env,
      PORT: String(PORT),
    },
  })

  let testExitCode = 0

  try {
    console.log(`Waiting for production server to be ready on port ${PORT}...`)
    await waitForServer(PORT, 30000)
    console.log(`Production server is LIVE on port ${PORT}! Running full test suite...\n`)

    const testRunner = spawn('npx', ['tsx', 'scripts/run_production_test_suite.ts'], {
      stdio: 'inherit',
      shell: true,
      env: {
        ...process.env,
        TEST_BASE_URL: `http://localhost:${PORT}`,
      },
    })

    testExitCode = await new Promise<number>((resolve) => {
      testRunner.on('close', (code) => resolve(code || 0))
    })
  } catch (err) {
    console.error('Error during test execution:', err)
    testExitCode = 1
  } finally {
    console.log('\nShutting down production server...')
    if (isWindows) {
      spawn('taskkill', ['/pid', String(serverProcess.pid), '/f', '/t'])
    } else {
      serverProcess.kill('SIGTERM')
    }
    process.exit(testExitCode)
  }
}

main().catch(console.error)
